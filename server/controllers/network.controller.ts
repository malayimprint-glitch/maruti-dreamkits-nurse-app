import type { Response } from 'express';
import { z } from 'zod';
import {
  ANNOUNCEMENT_TYPES,
  AVAILABILITY_STATUSES,
  CRM_NOTE_TYPES,
  LEARNING_CATEGORIES,
  REWARD_CATEGORIES,
  REWARD_CYCLE_STATUSES,
  WORKING_DAYS,
} from '../config/constants';
import { db, runInTransaction } from '../db/connection';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { addAuditLog, addNotification } from '../services/audit.service';
import { computeProfileCompletion } from '../services/status.service';
import { AppError, asyncHandler } from '../utils/errors';
import { formatProfileRow, safeJsonParse } from '../utils/helpers';
import { parseOrThrow } from '../validation/schemas';

function computeUserProfileCompletionPercent(userId: number): number {
  const profileRow = db.prepare('SELECT * FROM nurse_profiles WHERE user_id = ?').get(userId);
  const profile = formatProfileRow(profileRow);
  const refsCount = (db.prepare('SELECT COUNT(*) as c FROM nurse_references WHERE user_id = ?').get(userId) as { c: number })?.c || 0;
  const docs = db.prepare('SELECT doc_type, status FROM nurse_documents WHERE user_id = ?').all(userId) as any[];
  const police = db.prepare('SELECT * FROM police_verifications WHERE user_id = ?').get(userId);
  const screening = db.prepare('SELECT * FROM ai_screenings WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(userId);
  const skillsCount = (db.prepare('SELECT COUNT(*) as c FROM nurse_skills WHERE user_id = ?').get(userId) as { c: number })?.c || 0;
  return computeProfileCompletion(profile, refsCount, docs, police, screening, skillsCount).percent;
}

// =============================================================================
// HELPERS & VALIDATION SCHEMAS
// =============================================================================

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Prevent CSV formula injection in spreadsheet apps
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function ensureNurseReferralCode(userId: number): string | null {
  const row = db
    .prepare(
      `SELECT p.application_status, p.referral_code, u.full_name
       FROM nurse_profiles p
       JOIN users u ON u.id = p.user_id
       WHERE p.user_id = ?`
    )
    .get(userId) as { application_status: string; referral_code: string | null; full_name: string } | undefined;

  if (!row || row.application_status !== 'Approved') return null;
  if (row.referral_code) return row.referral_code;

  const prefix =
    String(row.full_name || 'RN')
      .split(/\s+/)[0]
      .replace(/[^A-Za-z]/g, '')
      .toUpperCase()
      .slice(0, 6) || 'NURSE';
  const code = `MDK-${prefix}${userId}`;
  db.prepare('UPDATE nurse_profiles SET referral_code = ? WHERE user_id = ?').run(code, userId);
  return code;
}

export function getNursePhase7Summary(userId: number) {
  const profile = db
    .prepare(
      `SELECT application_status, availability_status, availability_updated_at,
              preferred_localities_json, preferred_travel_area, shift_timing_pref,
              duty_hours_pref, work_arrangement_pref, engagement_term_pref,
              preferred_working_days_json, earliest_joining_date, referral_code, recruitment_source
       FROM nurse_profiles WHERE user_id = ?`
    )
    .get(userId) as any;

  const refCode = profile?.application_status === 'Approved' ? ensureNurseReferralCode(userId) : null;

  const rewardStats = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN approval_status IN ('Approved', 'Fulfilled') THEN points ELSE 0 END), 0) as approved_points,
         COALESCE(SUM(CASE WHEN approval_status = 'Pending Review' THEN points ELSE 0 END), 0) as pending_points,
         COUNT(*) as total_entries
       FROM reward_ledger
       WHERE nurse_user_id = ?`
    )
    .get(userId) as { approved_points: number; pending_points: number; total_entries: number };

  const activeCycle = db
    .prepare("SELECT id, cycle_code, title, start_date, end_date, status FROM reward_cycles WHERE status IN ('Active', 'Published') ORDER BY id DESC LIMIT 1")
    .get() as any;

  const referralCounts = db
    .prepare(
      `SELECT
         COUNT(*) as total_referred,
         SUM(CASE WHEN eligibility_status = 'Eligible' THEN 1 ELSE 0 END) as eligible_count
       FROM nurse_referrals
       WHERE referrer_user_id = ?`
    )
    .get(userId) as { total_referred: number; eligible_count: number };

  const learningStats = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM learning_modules WHERE is_published = 1) as total_modules,
         (SELECT COUNT(*) FROM learning_completions WHERE nurse_user_id = ? AND passed = 1) as completed_modules`
    )
    .get(userId) as { total_modules: number; completed_modules: number };

  const recentAchievements = db
    .prepare(
      `SELECT 'reward' as kind, title, category as subtitle, points, approval_status as status, COALESCE(reviewed_at, created_at) as achieved_at
       FROM reward_ledger
       WHERE nurse_user_id = ? AND approval_status IN ('Approved', 'Fulfilled')
       UNION ALL
       SELECT 'learning' as kind, m.title, m.category as subtitle, m.points_eligible as points, 'Completed' as status, c.completed_at as achieved_at
       FROM learning_completions c
       JOIN learning_modules m ON m.id = c.module_id
       WHERE c.nurse_user_id = ? AND c.passed = 1
       ORDER BY achieved_at DESC
       LIMIT 5`
    )
    .all(userId, userId);

  return {
    availability: profile
      ? {
          status: profile.availability_status || 'Temporarily Unavailable',
          updated_at: profile.availability_updated_at,
          preferred_localities: safeJsonParse<string[]>(profile.preferred_localities_json, []),
          preferred_travel_area: profile.preferred_travel_area || '',
          shift_timing_pref: profile.shift_timing_pref || 'Day',
          duty_hours_pref: profile.duty_hours_pref || '12-Hour',
          work_arrangement_pref: profile.work_arrangement_pref || 'Both',
          engagement_term_pref: profile.engagement_term_pref || 'Both',
          preferred_days: safeJsonParse<string[]>(profile.preferred_working_days_json, []),
          earliest_joining_date: profile.earliest_joining_date || '',
        }
      : null,
    rewards: {
      approvedPoints: rewardStats.approved_points,
      pendingPoints: rewardStats.pending_points,
      totalEntries: rewardStats.total_entries,
      activeCycle: activeCycle || null,
    },
    referrals: {
      referralCode: refCode,
      totalReferred: referralCounts.total_referred || 0,
      eligibleCount: referralCounts.eligible_count || 0,
    },
    learning: {
      totalModules: learningStats.total_modules || 0,
      completedModules: learningStats.completed_modules || 0,
    },
    recentAchievements,
  };
}

const availabilityUpdateSchema = z.object({
  availability_status: z.enum(AVAILABILITY_STATUSES),
  preferred_localities: z.array(z.string().trim().min(1).max(80)).max(12).optional().default([]),
  preferred_travel_area: z.string().trim().max(160).optional().default(''),
  shift_timing_pref: z.enum(['Day', 'Night', 'Both'] as const).default('Day'),
  duty_hours_pref: z.enum(['12-Hour', '24-Hour', 'Both'] as const).default('12-Hour'),
  work_arrangement_pref: z.enum(['Visiting', 'Live-In', 'Both'] as const).default('Both'),
  engagement_term_pref: z.enum(['Short-Term', 'Long-Term', 'Both'] as const).default('Both'),
  preferred_days: z.array(z.enum(WORKING_DAYS)).max(7).optional().default(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']),
  earliest_joining_date: z.string().trim().max(30).optional().default(''),
  travel_radius_km: z.coerce.number().int().min(1).max(100).optional(),
});

const crmNoteSchema = z.object({
  note_type: z.enum(CRM_NOTE_TYPES).default('Internal Note'),
  note: z.string().trim().min(3, 'Please enter note details.').max(1500),
  follow_up_date: z.string().trim().max(30).optional().default(''),
  follow_up_status: z.enum(['Open', 'Completed', 'Cancelled'] as const).optional().default('Open'),
});

const crmNoteUpdateSchema = z.object({
  follow_up_status: z.enum(['Open', 'Completed', 'Cancelled'] as const),
});

const rewardRuleUpdateSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(5).max(500),
  default_points: z.coerce.number().int().min(0).max(5000),
  eligibility_criteria: z.string().trim().max(600).optional().default(''),
  is_active: z.boolean(),
});

const rewardCycleCreateSchema = z.object({
  cycle_code: z.string().trim().min(4).max(40),
  title: z.string().trim().min(4).max(120),
  start_date: z.string().trim().min(8).max(20),
  end_date: z.string().trim().min(8).max(20),
  redemption_terms: z.string().trim().max(1000).optional(),
});

const rewardCycleUpdateSchema = z.object({
  title: z.string().trim().min(4).max(120).optional(),
  start_date: z.string().trim().min(8).max(20).optional(),
  end_date: z.string().trim().min(8).max(20).optional(),
  status: z.enum(REWARD_CYCLE_STATUSES).optional(),
  redemption_terms: z.string().trim().max(1000).optional(),
});

const rewardLedgerCreateSchema = z.object({
  nurse_user_id: z.coerce.number().int().positive(),
  cycle_id: z.coerce.number().int().positive().nullable().optional(),
  category: z.enum(REWARD_CATEGORIES),
  activity_ref: z.string().trim().max(80).optional().default(''),
  title: z.string().trim().min(3).max(180),
  points: z.coerce.number().int().min(0).max(5000),
  reward_value_note: z.string().trim().max(240).optional().default(''),
  approval_status: z.enum(['Pending Review', 'Approved'] as const).optional().default('Pending Review'),
  admin_remarks: z.string().trim().max(500).optional().default(''),
});

const rewardLedgerDecisionSchema = z.object({
  approval_status: z.enum(['Pending Review', 'Approved', 'Rejected', 'Fulfilled'] as const),
  points: z.coerce.number().int().min(0).max(5000).optional(),
  reward_value_note: z.string().trim().max(240).optional(),
  admin_remarks: z.string().trim().max(500).optional().default(''),
  fulfilment_status: z.enum(['Not Applicable', 'Pending', 'Fulfilled'] as const).optional(),
  fulfilment_reference: z.string().trim().max(120).optional(),
});

const referralReviewSchema = z.object({
  eligibility_status: z.enum(['Pending Profile', 'Pending Review', 'Eligible', 'Ineligible', 'Duplicate Blocked'] as const),
  admin_remarks: z.string().trim().max(500).optional().default(''),
  issue_reward_entry: z.boolean().optional().default(false),
  points: z.coerce.number().int().min(0).max(2000).optional(),
});

const learningCompleteSchema = z.object({
  answers: z.record(z.string(), z.coerce.number().int().min(0).max(10)),
});

const learningModuleCreateSchema = z.object({
  category: z.enum(LEARNING_CATEGORIES),
  title: z.string().trim().min(4).max(150),
  summary: z.string().trim().min(10).max(500),
  duration_mins: z.coerce.number().int().min(2).max(90).default(6),
  points_eligible: z.coerce.number().int().min(0).max(500).default(25),
  content_sections: z
    .array(z.object({ heading: z.string().trim().min(2).max(140), body: z.string().trim().min(5).max(1500) }))
    .min(1)
    .max(8),
  quiz_questions: z
    .array(
      z.object({
        q: z.string().trim().min(5).max(300),
        options: z.array(z.string().trim().min(1).max(220)).min(2).max(4),
        correctIndex: z.coerce.number().int().min(0).max(3),
      })
    )
    .min(1)
    .max(10),
});

const targetedAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  message: z.string().trim().min(5).max(1200),
  announcement_type: z.enum(ANNOUNCEMENT_TYPES).default('Announcement'),
  audience: z.enum([
    'all',
    'approved',
    'city',
    'specialty',
    'available',
    'incomplete',
    'inactive_30d',
    'inactive_60d',
  ] as const),
  city: z.string().trim().max(80).optional().default(''),
  specialty: z.string().trim().max(80).optional().default(''),
  link: z.string().trim().max(160).optional().default('/nurse/notifications'),
  respect_preferences: z.boolean().optional().default(true),
});

const reliabilityUpdateSchema = z.object({
  duty_accepted_on_time: z.enum(['Yes', 'Late', 'Not Recorded'] as const).default('Yes'),
  attendance_status: z.enum(['Punctual', 'Minor Delay', 'Unplanned Absence', 'Not Recorded'] as const).default('Punctual'),
  completion_status: z
    .enum(['Completed Smoothly', 'Completed with Notes', 'Early Exit', 'In Progress'] as const)
    .default('In Progress'),
  handover_status: z
    .enum(['Proper Handover', 'Delayed Handover', 'Pending', 'Not Recorded'] as const)
    .default('Not Recorded'),
  incidents_count: z.coerce.number().int().min(0).max(50).default(0),
  incident_notes: z.string().trim().max(1000).optional().default(''),
  verified_family_feedback: z.string().trim().max(1000).optional().default(''),
  family_feedback_verified: z.boolean().optional().default(false),
  admin_review_status: z
    .enum(['Pending Review', 'Verified', 'Under Dispute Review', 'Corrected'] as const)
    .default('Pending Review'),
  admin_remarks: z.string().trim().max(800).optional().default(''),
  dispute_status: z
    .enum(['None', 'Disputed', 'Resolved - Updated', 'Resolved - Upheld'] as const)
    .optional(),
  dispute_resolution_notes: z.string().trim().max(800).optional().default(''),
});

const reliabilityDisputeSchema = z.object({
  dispute_reason: z.string().trim().min(10, 'Please explain clearly what needs correction (min 10 characters).').max(1000),
});

// =============================================================================
// 1. NURSE AVAILABILITY MANAGER (NURSE-FACING)
// =============================================================================

export const getMyAvailability = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const row = db
    .prepare(
      `SELECT application_status, availability_status, availability_updated_at,
              preferred_localities_json, preferred_travel_area, travel_radius_km,
              shift_timing_pref, duty_hours_pref, work_arrangement_pref, engagement_term_pref,
              preferred_working_days_json, earliest_joining_date, city, locality
       FROM nurse_profiles WHERE user_id = ?`
    )
    .get(userId) as any;

  if (!row) {
    throw new AppError(404, 'Nurse profile not found.', 'PROFILE_NOT_FOUND');
  }

  res.json({
    ok: true,
    availability: {
      application_status: row.application_status,
      availability_status: row.availability_status || 'Temporarily Unavailable',
      availability_updated_at: row.availability_updated_at,
      preferred_localities: safeJsonParse<string[]>(row.preferred_localities_json, []),
      preferred_travel_area: row.preferred_travel_area || '',
      travel_radius_km: row.travel_radius_km || 10,
      shift_timing_pref: row.shift_timing_pref || 'Day',
      duty_hours_pref: row.duty_hours_pref || '12-Hour',
      work_arrangement_pref: row.work_arrangement_pref || 'Both',
      engagement_term_pref: row.engagement_term_pref || 'Both',
      preferred_days: safeJsonParse<string[]>(row.preferred_working_days_json, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']),
      earliest_joining_date: row.earliest_joining_date || '',
      city: row.city || '',
      locality: row.locality || '',
    },
  });
});

export const updateMyAvailability = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const parsed = parseOrThrow(availabilityUpdateSchema, req.body);

  if (parsed.availability_status === 'Available from Future Date' && !parsed.earliest_joining_date) {
    throw new AppError(400, 'Please specify your earliest joining date when setting Available from Future Date.', 'JOIN_DATE_REQUIRED');
  }

  db.prepare(
    `UPDATE nurse_profiles
     SET availability_status = ?,
         preferred_localities_json = ?,
         preferred_travel_area = ?,
         shift_timing_pref = ?,
         duty_hours_pref = ?,
         work_arrangement_pref = ?,
         engagement_term_pref = ?,
         preferred_working_days_json = ?,
         earliest_joining_date = ?,
         available_from = ?,
         travel_radius_km = COALESCE(?, travel_radius_km),
         availability_updated_at = datetime('now'),
         updated_at = datetime('now')
     WHERE user_id = ?`
  ).run(
    parsed.availability_status,
    JSON.stringify(parsed.preferred_localities),
    parsed.preferred_travel_area,
    parsed.shift_timing_pref,
    parsed.duty_hours_pref,
    parsed.work_arrangement_pref,
    parsed.engagement_term_pref,
    JSON.stringify(parsed.preferred_days),
    parsed.earliest_joining_date,
    parsed.earliest_joining_date,
    parsed.travel_radius_km ?? null,
    userId
  );

  addAuditLog(
    userId,
    req.user!.full_name,
    'nurse',
    userId,
    'AVAILABILITY_UPDATED',
    `Availability updated to "${parsed.availability_status}"`,
    {
      availability_status: parsed.availability_status,
      shift_timing_pref: parsed.shift_timing_pref,
      duty_hours_pref: parsed.duty_hours_pref,
      earliest_joining_date: parsed.earliest_joining_date,
    }
  );

  const updated = db
    .prepare('SELECT availability_status, availability_updated_at FROM nurse_profiles WHERE user_id = ?')
    .get(userId) as any;

  res.json({
    ok: true,
    availability_status: updated.availability_status,
    availability_updated_at: updated.availability_updated_at,
    message: 'Your availability and work preferences have been saved.',
  });
});

// =============================================================================
// 2. DREAMCARE REWARDS (NURSE-FACING)
// =============================================================================

export const getMyRewards = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const rules = db
    .prepare('SELECT id, category, title, description, default_points, eligibility_criteria, is_active FROM reward_rules WHERE is_active = 1 ORDER BY id ASC')
    .all();
  const cycles = db
    .prepare("SELECT * FROM reward_cycles WHERE status != 'Draft' ORDER BY start_date DESC LIMIT 6")
    .all();
  const ledger = db
    .prepare(
      `SELECT l.*, c.cycle_code, c.title as cycle_title
       FROM reward_ledger l
       LEFT JOIN reward_cycles c ON c.id = l.cycle_id
       WHERE l.nurse_user_id = ?
       ORDER BY l.created_at DESC`
    )
    .all(userId) as any[];

  const approvedPoints = ledger
    .filter((e) => e.approval_status === 'Approved' || e.approval_status === 'Fulfilled')
    .reduce((sum, e) => sum + Number(e.points || 0), 0);
  const pendingPoints = ledger
    .filter((e) => e.approval_status === 'Pending Review')
    .reduce((sum, e) => sum + Number(e.points || 0), 0);
  const fulfilledCount = ledger.filter((e) => e.fulfilment_status === 'Fulfilled').length;

  res.json({
    ok: true,
    summary: {
      approvedPoints,
      pendingPoints,
      totalEntries: ledger.length,
      fulfilledCount,
    },
    activeCycle: cycles.find((c: any) => c.status === 'Active') || cycles[0] || null,
    cycles,
    rules,
    ledger,
  });
});

// =============================================================================
// 3. NURSE REFERRAL PROGRAMME (NURSE-FACING)
// =============================================================================

export const getMyReferrals = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const profile = db
    .prepare('SELECT application_status, referral_code FROM nurse_profiles WHERE user_id = ?')
    .get(userId) as { application_status: string; referral_code: string | null } | undefined;

  const isApproved = profile?.application_status === 'Approved';
  const referralCode = isApproved ? ensureNurseReferralCode(userId) : null;

  const referralsRaw = db
    .prepare(
      `SELECT r.*, u.full_name as referred_name, u.created_at as registered_at,
              p.application_status as referred_profile_status, p.city as referred_city, p.user_id as ref_uid
       FROM nurse_referrals r
       JOIN users u ON u.id = r.referred_user_id
       LEFT JOIN nurse_profiles p ON p.user_id = r.referred_user_id
       WHERE r.referrer_user_id = ?
       ORDER BY r.created_at DESC`
    )
    .all(userId) as any[];

  const referrals = referralsRaw.map((r) => {
    const percent = computeUserProfileCompletionPercent(r.referred_user_id);
    return {
      id: r.id,
      referred_name: r.referred_name,
      referred_city: r.referred_city || '',
      registered_at: r.registered_at,
      profile_completion_percent: percent,
      approval_status: r.referred_profile_status || 'Draft',
      eligibility_status: r.eligibility_status,
      reward_status: r.reward_status,
      admin_remarks: r.admin_remarks || '',
      reviewed_at: r.reviewed_at,
    };
  });

  res.json({
    ok: true,
    isApproved,
    referralCode,
    referrals,
  });
});

// =============================================================================
// 4. NURSE LEARNING CENTRE (NURSE-FACING)
// =============================================================================

export const getMyLearningCentre = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const modulesRaw = db
    .prepare('SELECT * FROM learning_modules WHERE is_published = 1 ORDER BY id ASC')
    .all() as any[];

  const completions = db
    .prepare('SELECT * FROM learning_completions WHERE nurse_user_id = ?')
    .all(userId) as any[];
  const compByModule = new Map(completions.map((c) => [c.module_id, c]));

  const modules = modulesRaw.map((m) => {
    const comp = compByModule.get(m.id);
    const quizFull = safeJsonParse<any[]>(m.quiz_questions_json, []);
    // Strip correctIndex before sending to nurse client so quiz integrity is preserved server-side
    const quizForNurse = quizFull.map((q, idx) => ({
      index: idx,
      q: q.q,
      options: q.options,
    }));
    return {
      id: m.id,
      slug: m.slug,
      category: m.category,
      title: m.title,
      summary: m.summary,
      duration_mins: m.duration_mins,
      pass_score: m.pass_score,
      points_eligible: m.points_eligible,
      content_sections: safeJsonParse<any[]>(m.content_sections_json, []),
      quiz_questions: quizForNurse,
      completion: comp
        ? {
            score_percent: comp.score_percent,
            passed: Boolean(comp.passed),
            attempts: comp.attempts,
            completed_at: comp.completed_at,
          }
        : null,
    };
  });

  const announcements = db
    .prepare(
      `SELECT id, title, message, created_at
       FROM targeted_announcements
       WHERE announcement_type = 'Learning'
       ORDER BY created_at DESC LIMIT 5`
    )
    .all();

  res.json({
    ok: true,
    modules,
    announcements,
    summary: {
      totalModules: modules.length,
      completedCount: modules.filter((m) => m.completion?.passed).length,
    },
  });
});

export const completeLearningModule = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const moduleId = Number(req.params.moduleId);
  if (!Number.isInteger(moduleId) || moduleId <= 0) {
    throw new AppError(400, 'Invalid module ID.', 'INVALID_ID');
  }

  const mod = db
    .prepare('SELECT * FROM learning_modules WHERE id = ? AND is_published = 1')
    .get(moduleId) as any;
  if (!mod) {
    throw new AppError(404, 'Learning module not found.', 'MODULE_NOT_FOUND');
  }

  const { answers } = parseOrThrow(learningCompleteSchema, req.body);
  const quiz = safeJsonParse<{ q: string; options: string[]; correctIndex: number }[]>(mod.quiz_questions_json, []);
  if (quiz.length === 0) {
    throw new AppError(400, 'This module has no assessment configured.', 'NO_QUIZ');
  }

  let correct = 0;
  quiz.forEach((item, idx) => {
    const selected = answers[String(idx)];
    if (typeof selected === 'number' && selected === item.correctIndex) {
      correct += 1;
    }
  });
  const scorePercent = Math.round((correct / quiz.length) * 100);
  const passed = scorePercent >= (mod.pass_score || 70) ? 1 : 0;

  const existing = db
    .prepare('SELECT * FROM learning_completions WHERE module_id = ? AND nurse_user_id = ?')
    .get(moduleId, userId) as any;

  let rewardSubmitted = false;

  runInTransaction(() => {
    if (existing) {
      db.prepare(
        `UPDATE learning_completions
         SET score_percent = CASE WHEN ? > score_percent THEN ? ELSE score_percent END,
             passed = CASE WHEN passed = 1 OR ? = 1 THEN 1 ELSE 0 END,
             answers_json = ?,
             attempts = attempts + 1,
             completed_at = CASE WHEN completed_at IS NULL AND ? = 1 THEN datetime('now') ELSE completed_at END,
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(scorePercent, scorePercent, passed, JSON.stringify(answers), passed, existing.id);
    } else {
      db.prepare(
        `INSERT INTO learning_completions (module_id, nurse_user_id, score_percent, passed, answers_json, attempts, completed_at)
         VALUES (?, ?, ?, ?, ?, 1, CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END)`
      ).run(moduleId, userId, scorePercent, passed, JSON.stringify(answers), passed);
    }

    // Create a Pending Review DreamCare Rewards entry once on first passing completion
    if (passed === 1 && (!existing || !existing.passed) && mod.points_eligible > 0) {
      const rule = db
        .prepare("SELECT default_points, is_active FROM reward_rules WHERE category = 'Learning Achievement'")
        .get() as { default_points: number; is_active: number } | undefined;
      if (!rule || rule.is_active) {
        const activeCycle = db
          .prepare("SELECT id FROM reward_cycles WHERE status = 'Active' ORDER BY id DESC LIMIT 1")
          .get() as { id: number } | undefined;
        const pts = mod.points_eligible || rule?.default_points || 25;
        const actRef = `LEARN-${mod.id}-U${userId}`;
        const dup = db
          .prepare('SELECT id FROM reward_ledger WHERE nurse_user_id = ? AND activity_ref = ?')
          .get(userId, actRef);
        if (!dup) {
          db.prepare(
            `INSERT INTO reward_ledger (
              nurse_user_id, cycle_id, category, activity_ref, title, points, reward_value_note,
              approval_status, admin_remarks, fulfilment_status
            ) VALUES (?, ?, 'Learning Achievement', ?, ?, ?, 'Pending Admin verification', 'Pending Review', 'Auto-logged from Learning Centre passing score', 'Pending')`
          ).run(userId, activeCycle?.id ?? null, actRef, `Completed: ${mod.title} (${scorePercent}%)`, pts);
          rewardSubmitted = true;
        }
      }
    }

    addAuditLog(
      userId,
      req.user!.full_name,
      'nurse',
      userId,
      'LEARNING_MODULE_SUBMITTED',
      `${mod.title} — ${scorePercent}% (${passed ? 'Passed' : 'Retry'})`,
      { moduleId, scorePercent, passed: Boolean(passed) }
    );
  });

  res.json({
    ok: true,
    scorePercent,
    correct,
    total: quiz.length,
    passed: Boolean(passed),
    rewardSubmitted,
    message: passed
      ? `Well done! You scored ${scorePercent}% and completed "${mod.title}".${rewardSubmitted ? ' A DreamCare Rewards entry has been queued for Admin review.' : ''}`
      : `You scored ${scorePercent}%. Review the short notes and try again to reach ${mod.pass_score || 70}%.`,
  });
});

// =============================================================================
// 5. DUTY RELIABILITY RECORDS (NURSE-FACING + DISPUTE)
// =============================================================================

export const getMyReliabilityRecords = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const records = db
    .prepare(
      `SELECT r.*, a.assignment_ref, a.care_category, a.start_date, a.end_date, a.status as assignment_status,
              d.title as duty_title, d.duty_code
       FROM duty_reliability_records r
       JOIN assignments a ON a.id = r.assignment_id
       LEFT JOIN duties d ON d.id = a.duty_id
       WHERE r.nurse_user_id = ?
       ORDER BY r.updated_at DESC`
    )
    .all(userId);

  res.json({ ok: true, records });
});

export const disputeReliabilityRecord = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const recordId = Number(req.params.recordId);
  if (!Number.isInteger(recordId) || recordId <= 0) {
    throw new AppError(400, 'Invalid reliability record ID.', 'INVALID_ID');
  }

  const { dispute_reason } = parseOrThrow(reliabilityDisputeSchema, req.body);

  const rec = db
    .prepare('SELECT * FROM duty_reliability_records WHERE id = ? AND nurse_user_id = ?')
    .get(recordId, userId) as any;
  if (!rec) {
    throw new AppError(404, 'Reliability record not found for your account.', 'NOT_FOUND');
  }

  db.prepare(
    `UPDATE duty_reliability_records
     SET dispute_status = 'Disputed',
         dispute_reason = ?,
         dispute_submitted_at = datetime('now'),
         admin_review_status = 'Under Dispute Review',
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(dispute_reason, recordId);

  addAuditLog(
    userId,
    req.user!.full_name,
    'nurse',
    userId,
    'RELIABILITY_RECORD_DISPUTED',
    dispute_reason,
    { recordId, assignmentId: rec.assignment_id }
  );

  res.json({
    ok: true,
    message: 'Your correction/review request has been submitted to Maruti Dreamkits Admin.',
  });
});

// =============================================================================
// 6. ADMIN NURSE CRM & NETWORK DIRECTORY + DUPLICATE DETECTION + CSV EXPORT
// =============================================================================

function queryNetworkDirectory(query: Record<string, any>) {
  const q = String(query.q || '').trim().toLowerCase();
  const city = String(query.city || '').trim().toLowerCase();
  const qualification = String(query.qualification || '').trim().toLowerCase();
  const minExperience = query.minExperience !== undefined && query.minExperience !== '' ? Number(query.minExperience) : null;
  const specialty = String(query.specialty || '').trim().toLowerCase();
  const verificationStatus = String(query.verificationStatus || 'all');
  const availabilityStatus = String(query.availabilityStatus || 'all');
  const profileStatus = String(query.profileStatus || 'all');
  const recruitmentSource = String(query.recruitmentSource || 'all');
  const inactivityDays = query.inactivityDays ? Number(query.inactivityDays) : 0;

  const rows = db
    .prepare(
      `SELECT u.id as user_id, u.full_name, u.email, u.mobile, u.is_active,
              u.created_at as registered_at, COALESCE(u.last_active_at, u.last_login_at, u.created_at) as last_active_at,
              p.application_id, p.application_status, p.verification_status,
              p.city, p.locality, p.qualification, p.experience_years,
              p.skills_json, p.availability_status, p.availability_updated_at,
              p.preferred_localities_json, p.preferred_travel_area,
              p.shift_timing_pref, p.duty_hours_pref, p.work_arrangement_pref,
              p.engagement_term_pref, p.earliest_joining_date,
              p.recruitment_source, p.referral_code, p.referred_by_code,
              b.badge_status,
              (SELECT COUNT(*) FROM nurse_crm_notes n WHERE n.nurse_user_id = u.id) as notes_count,
              (SELECT COUNT(*) FROM nurse_crm_notes n WHERE n.nurse_user_id = u.id AND n.follow_up_status = 'Open' AND n.follow_up_date != '') as open_followups_count
       FROM users u
       JOIN nurse_profiles p ON p.user_id = u.id
       LEFT JOIN badge_applications b ON b.user_id = u.id
       WHERE u.role = 'nurse'
       ORDER BY u.created_at DESC`
    )
    .all() as any[];

  const skillRows = db.prepare('SELECT user_id, skill_id FROM nurse_skills').all() as { user_id: number; skill_id: string }[];
  const skillsByUser = new Map<number, string[]>();
  for (const sr of skillRows) {
    const arr = skillsByUser.get(sr.user_id) || [];
    arr.push(sr.skill_id);
    skillsByUser.set(sr.user_id, arr);
  }

  // Duplicate mobile/email detection across all nurse users (normalized 10-digit mobile & lowercase email)
  const mobileBuckets = new Map<string, number[]>();
  const emailBuckets = new Map<string, number[]>();
  for (const r of rows) {
    const cleanMob = String(r.mobile || '').replace(/\D/g, '').slice(-10);
    const cleanEmail = String(r.email || '').trim().toLowerCase();
    if (cleanMob) mobileBuckets.set(cleanMob, [...(mobileBuckets.get(cleanMob) || []), r.user_id]);
    if (cleanEmail) emailBuckets.set(cleanEmail, [...(emailBuckets.get(cleanEmail) || []), r.user_id]);
  }

  const nowMs = Date.now();
  const enriched = rows.map((r) => {
    const normSkills = skillsByUser.get(r.user_id) || [];
    const fallbackSkills = safeJsonParse<any[]>(r.skills_json, []).map((s) => (typeof s === 'string' ? s : s?.id)).filter(Boolean);
    const specialties = Array.from(new Set([...normSkills, ...fallbackSkills]));
    const lastActiveMs = r.last_active_at ? new Date(r.last_active_at.replace(' ', 'T') + (r.last_active_at.includes('Z') ? '' : 'Z')).getTime() : nowMs;
    const availUpdatedMs = r.availability_updated_at
      ? new Date(r.availability_updated_at.replace(' ', 'T') + (r.availability_updated_at.includes('Z') ? '' : 'Z')).getTime()
      : lastActiveMs;
    const inactiveLoginDays = Math.max(0, Math.floor((nowMs - lastActiveMs) / 86400000));
    const staleAvailDays = Math.max(0, Math.floor((nowMs - availUpdatedMs) / 86400000));
    const cleanMob = String(r.mobile || '').replace(/\D/g, '').slice(-10);
    const cleanEmail = String(r.email || '').trim().toLowerCase();

    return {
      user_id: r.user_id,
      nurse_id: r.application_id || `MDK-RN-${r.user_id}`,
      full_name: r.full_name,
      email: r.email,
      mobile: r.mobile,
      city: r.city || '',
      locality: r.locality || '',
      qualification: r.qualification || '',
      experience_years: Number(r.experience_years || 0),
      specialties,
      application_status: r.application_status,
      verification_status: r.verification_status,
      badge_status: r.badge_status || 'Not Available',
      availability_status: r.availability_status || 'Temporarily Unavailable',
      availability_updated_at: r.availability_updated_at,
      preferred_localities: safeJsonParse<string[]>(r.preferred_localities_json, []),
      preferred_travel_area: r.preferred_travel_area || '',
      shift_timing_pref: r.shift_timing_pref || 'Day',
      duty_hours_pref: r.duty_hours_pref || '12-Hour',
      work_arrangement_pref: r.work_arrangement_pref || 'Both',
      engagement_term_pref: r.engagement_term_pref || 'Both',
      earliest_joining_date: r.earliest_joining_date || '',
      registered_at: r.registered_at,
      last_active_at: r.last_active_at,
      inactive_days: Math.max(inactiveLoginDays, staleAvailDays),
      recruitment_source: r.recruitment_source || 'Direct Portal',
      referral_code: r.referral_code || '',
      notes_count: r.notes_count || 0,
      open_followups_count: r.open_followups_count || 0,
      duplicate_mobile: (mobileBuckets.get(cleanMob)?.length || 0) > 1,
      duplicate_email: (emailBuckets.get(cleanEmail)?.length || 0) > 1,
    };
  });

  const filtered = enriched.filter((n) => {
    if (q) {
      const hay = `${n.nurse_id} ${n.full_name} ${n.mobile} ${n.email} ${n.city} ${n.locality} ${n.qualification}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (city && !`${n.city} ${n.locality}`.toLowerCase().includes(city)) return false;
    if (qualification && !n.qualification.toLowerCase().includes(qualification)) return false;
    if (minExperience !== null && !Number.isNaN(minExperience) && n.experience_years < minExperience) return false;
    if (specialty && !n.specialties.some((s) => s.toLowerCase().includes(specialty))) return false;
    if (verificationStatus !== 'all' && n.verification_status !== verificationStatus) return false;
    if (availabilityStatus !== 'all' && n.availability_status !== availabilityStatus) return false;
    if (profileStatus !== 'all' && n.application_status !== profileStatus) return false;
    if (recruitmentSource !== 'all' && n.recruitment_source !== recruitmentSource) return false;
    if (inactivityDays > 0 && n.inactive_days < inactivityDays) return false;
    return true;
  });

  const duplicateAlerts = {
    duplicateMobileCount: enriched.filter((n) => n.duplicate_mobile).length,
    duplicateEmailCount: enriched.filter((n) => n.duplicate_email).length,
  };

  return { nurses: filtered, totalAll: enriched.length, duplicateAlerts };
}

export const listAdminNetworkNurses = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const result = queryNetworkDirectory(req.query as Record<string, any>);
  res.json({ ok: true, ...result });
});

export const exportAdminNetworkCsv = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { nurses } = queryNetworkDirectory(req.query as Record<string, any>);

  const headers = [
    'Nurse ID',
    'Full Name',
    'Mobile',
    'Email',
    'City',
    'Locality',
    'Qualification',
    'Experience (Years)',
    'Specialties',
    'Profile Approval Status',
    'Verification Status',
    'Verified Badge',
    'Availability Status',
    'Availability Updated At',
    'Shift Preference',
    'Duty Hours',
    'Arrangement',
    'Earliest Joining Date',
    'Registration Date',
    'Last Active Date',
    'Recruitment Source',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const n of nurses) {
    lines.push(
      [
        n.nurse_id,
        n.full_name,
        n.mobile,
        n.email,
        n.city,
        n.locality,
        n.qualification,
        n.experience_years,
        n.specialties.join('; '),
        n.application_status,
        n.verification_status,
        n.badge_status,
        n.availability_status,
        n.availability_updated_at || '',
        n.shift_timing_pref,
        n.duty_hours_pref,
        n.work_arrangement_pref,
        n.earliest_joining_date,
        n.registered_at,
        n.last_active_at || '',
        n.recruitment_source,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    null,
    'CRM_DIRECTORY_CSV_EXPORT',
    `Exported ${nurses.length} nurse network record(s) to CSV`,
    { rowCount: nurses.length, filters: req.query }
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="maruti-dreamkits-nurse-network-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(lines.join('\r\n'));
});

export const listNurseCrmNotes = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseUserId = Number(req.params.userId);
  if (!Number.isInteger(nurseUserId) || nurseUserId <= 0) {
    throw new AppError(400, 'Invalid nurse ID.', 'INVALID_ID');
  }
  const notes = db
    .prepare('SELECT * FROM nurse_crm_notes WHERE nurse_user_id = ? ORDER BY created_at DESC')
    .all(nurseUserId);
  res.json({ ok: true, notes });
});

export const addNurseCrmNote = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseUserId = Number(req.params.userId);
  if (!Number.isInteger(nurseUserId) || nurseUserId <= 0) {
    throw new AppError(400, 'Invalid nurse ID.', 'INVALID_ID');
  }
  const exists = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'nurse'").get(nurseUserId);
  if (!exists) throw new AppError(404, 'Nurse account not found.', 'NOT_FOUND');

  const parsed = parseOrThrow(crmNoteSchema, req.body);
  const info = db
    .prepare(
      `INSERT INTO nurse_crm_notes (nurse_user_id, author_id, author_name, note_type, note, follow_up_date, follow_up_status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      nurseUserId,
      req.user!.id,
      req.user!.full_name,
      parsed.note_type,
      parsed.note,
      parsed.follow_up_date,
      parsed.follow_up_status
    );

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    nurseUserId,
    'CRM_NOTE_ADDED',
    `${parsed.note_type}: ${parsed.note.slice(0, 120)}`
  );

  const created = db.prepare('SELECT * FROM nurse_crm_notes WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ok: true, note: created });
});

export const updateNurseCrmNoteStatus = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const noteId = Number(req.params.noteId);
  if (!Number.isInteger(noteId) || noteId <= 0) {
    throw new AppError(400, 'Invalid note ID.', 'INVALID_ID');
  }
  const { follow_up_status } = parseOrThrow(crmNoteUpdateSchema, req.body);
  const existing = db.prepare('SELECT * FROM nurse_crm_notes WHERE id = ?').get(noteId) as any;
  if (!existing) throw new AppError(404, 'CRM note not found.', 'NOT_FOUND');

  db.prepare("UPDATE nurse_crm_notes SET follow_up_status = ?, updated_at = datetime('now') WHERE id = ?").run(
    follow_up_status,
    noteId
  );

  res.json({ ok: true });
});

// =============================================================================
// 7. ADMIN NETWORK ANALYTICS & INACTIVITY MONITOR
// =============================================================================

export const getAdminNetworkAnalytics = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const { nurses } = queryNetworkDirectory({});

  const totalRegistered = nurses.length;
  const approvedNurses = nurses.filter((n) => n.application_status === 'Approved').length;
  const availableNurses = nurses.filter((n) => n.availability_status === 'Available for Work').length;

  let completionTotal = 0;
  for (const n of nurses) {
    completionTotal += computeUserProfileCompletionPercent(n.user_id);
  }
  const profileCompletionRate = totalRegistered > 0 ? Math.round(completionTotal / totalRegistered) : 0;

  const activeNurses = nurses.filter((n) => n.inactive_days < 30).length;
  const inactive30 = nurses.filter((n) => n.inactive_days >= 30);
  const inactive60 = nurses.filter((n) => n.inactive_days >= 60);

  const cityMap = new Map<string, number>();
  const specMap = new Map<string, number>();
  for (const n of nurses) {
    const c = n.city || 'Unspecified';
    cityMap.set(c, (cityMap.get(c) || 0) + 1);
    for (const s of n.specialties) {
      specMap.set(s, (specMap.get(s) || 0) + 1);
    }
  }

  const byCity = Array.from(cityMap.entries())
    .map(([city, count]) => ({ city, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const bySpecialty = Array.from(specMap.entries())
    .map(([specialty, count]) => ({ specialty, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  const referralStats = db
    .prepare(
      `SELECT COUNT(*) as total,
              SUM(CASE WHEN eligibility_status = 'Eligible' THEN 1 ELSE 0 END) as eligible,
              SUM(CASE WHEN eligibility_status = 'Pending Review' THEN 1 ELSE 0 END) as pending_review
       FROM nurse_referrals`
    )
    .get() as any;

  const learningStats = db
    .prepare(
      `SELECT COUNT(*) as total_completions,
              COUNT(DISTINCT nurse_user_id) as unique_nurses
       FROM learning_completions WHERE passed = 1`
    )
    .get() as any;

  const rewardCycleStats = db
    .prepare(
      `SELECT COUNT(*) as total_entries,
              SUM(CASE WHEN approval_status = 'Pending Review' THEN 1 ELSE 0 END) as pending_review,
              COALESCE(SUM(CASE WHEN approval_status IN ('Approved', 'Fulfilled') THEN points ELSE 0 END), 0) as total_approved_points
       FROM reward_ledger`
    )
    .get() as any;

  res.json({
    ok: true,
    metrics: {
      totalRegistered,
      approvedNurses,
      profileCompletionRate,
      currentlyAvailable: availableNurses,
      activeNurses,
      inactive30Count: inactive30.length,
      inactive60Count: inactive60.length,
      referralRegistrations: referralStats?.total || 0,
      eligibleReferrals: referralStats?.eligible || 0,
      learningCompletions: learningStats?.total_completions || 0,
      learningUniqueNurses: learningStats?.unique_nurses || 0,
      rewardEntriesTotal: rewardCycleStats?.total_entries || 0,
      rewardPendingReview: rewardCycleStats?.pending_review || 0,
      rewardApprovedPoints: rewardCycleStats?.total_approved_points || 0,
    },
    byCity,
    bySpecialty,
    inactiveNurses30: inactive30,
    inactiveNurses60: inactive60,
  });
});

// =============================================================================
// 8. ADMIN DREAMCARE REWARDS MANAGEMENT
// =============================================================================

export const getAdminRewardsOverview = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const statusFilter = String(req.query.status || 'all');
  const rules = db.prepare('SELECT * FROM reward_rules ORDER BY id ASC').all();
  const cycles = db.prepare('SELECT * FROM reward_cycles ORDER BY start_date DESC').all();

  const where = statusFilter !== 'all' ? 'WHERE l.approval_status = ?' : '';
  const ledger = db
    .prepare(
      `SELECT l.*, u.full_name as nurse_name, u.email as nurse_email,
              p.application_id as nurse_id, c.cycle_code, c.title as cycle_title
       FROM reward_ledger l
       JOIN users u ON u.id = l.nurse_user_id
       LEFT JOIN nurse_profiles p ON p.user_id = l.nurse_user_id
       LEFT JOIN reward_cycles c ON c.id = l.cycle_id
       ${where}
       ORDER BY l.created_at DESC
       LIMIT 200`
    )
    .all(...(statusFilter !== 'all' ? [statusFilter] : []));

  res.json({ ok: true, rules, cycles, ledger });
});

export const updateAdminRewardRule = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const ruleId = Number(req.params.id);
  if (!Number.isInteger(ruleId) || ruleId <= 0) throw new AppError(400, 'Invalid rule ID.', 'INVALID_ID');

  const parsed = parseOrThrow(rewardRuleUpdateSchema, req.body);
  const existing = db.prepare('SELECT * FROM reward_rules WHERE id = ?').get(ruleId) as any;
  if (!existing) throw new AppError(404, 'Reward rule not found.', 'NOT_FOUND');

  db.prepare(
    `UPDATE reward_rules
     SET title = ?, description = ?, default_points = ?, eligibility_criteria = ?, is_active = ?,
         updated_by = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    parsed.title,
    parsed.description,
    parsed.default_points,
    parsed.eligibility_criteria,
    parsed.is_active ? 1 : 0,
    req.user!.id,
    ruleId
  );

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    null,
    'REWARD_RULE_UPDATED',
    `Updated rule "${existing.category}" -> ${parsed.default_points} pts (active: ${parsed.is_active})`
  );

  const updated = db.prepare('SELECT * FROM reward_rules WHERE id = ?').get(ruleId);
  res.json({ ok: true, rule: updated });
});

export const createAdminRewardCycle = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const parsed = parseOrThrow(rewardCycleCreateSchema, req.body);
  const dup = db.prepare('SELECT id FROM reward_cycles WHERE cycle_code = ?').get(parsed.cycle_code);
  if (dup) throw new AppError(409, 'A reward cycle with this code already exists.', 'DUPLICATE_CYCLE');

  const info = db
    .prepare(
      `INSERT INTO reward_cycles (cycle_code, title, start_date, end_date, status, redemption_terms)
       VALUES (?, ?, ?, ?, 'Active', COALESCE(?, 'Points recognize professional participation and verified contributions. Subject to Admin review. No automatic cash payout is guaranteed.'))`
    )
    .run(parsed.cycle_code, parsed.title, parsed.start_date, parsed.end_date, parsed.redemption_terms ?? null);

  addAuditLog(req.user!.id, req.user!.full_name, req.user!.role, null, 'REWARD_CYCLE_CREATED', `Created cycle ${parsed.cycle_code}`);
  const cycle = db.prepare('SELECT * FROM reward_cycles WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ok: true, cycle });
});

export const updateAdminRewardCycle = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const cycleId = Number(req.params.id);
  if (!Number.isInteger(cycleId) || cycleId <= 0) throw new AppError(400, 'Invalid cycle ID.', 'INVALID_ID');

  const existing = db.prepare('SELECT * FROM reward_cycles WHERE id = ?').get(cycleId) as any;
  if (!existing) throw new AppError(404, 'Reward cycle not found.', 'NOT_FOUND');

  const parsed = parseOrThrow(rewardCycleUpdateSchema, req.body);
  const nextStatus = parsed.status || existing.status;
  const isPublishing = nextStatus === 'Published' && existing.status !== 'Published';

  db.prepare(
    `UPDATE reward_cycles
     SET title = COALESCE(?, title),
         start_date = COALESCE(?, start_date),
         end_date = COALESCE(?, end_date),
         status = ?,
         redemption_terms = COALESCE(?, redemption_terms),
         published_at = CASE WHEN ? = 1 THEN datetime('now') ELSE published_at END,
         published_by = CASE WHEN ? = 1 THEN ? ELSE published_by END,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    parsed.title ?? null,
    parsed.start_date ?? null,
    parsed.end_date ?? null,
    nextStatus,
    parsed.redemption_terms ?? null,
    isPublishing ? 1 : 0,
    isPublishing ? 1 : 0,
    req.user!.id,
    cycleId
  );

  if (isPublishing) {
    const cycleNurses = db
      .prepare("SELECT DISTINCT nurse_user_id FROM reward_ledger WHERE cycle_id = ? AND approval_status IN ('Approved', 'Fulfilled')")
      .all(cycleId) as { nurse_user_id: number }[];
    for (const row of cycleNurses) {
      addNotification(
        row.nurse_user_id,
        `DreamCare Rewards Published: ${parsed.title || existing.title}`,
        'Results for this bi-monthly DreamCare Rewards cycle have been published. Open DreamCare Rewards to view your verified ledger.',
        'success',
        '/nurse/rewards'
      );
    }
  }

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    null,
    isPublishing ? 'REWARD_CYCLE_PUBLISHED' : 'REWARD_CYCLE_UPDATED',
    `Cycle ${existing.cycle_code} -> ${nextStatus}`
  );

  const cycle = db.prepare('SELECT * FROM reward_cycles WHERE id = ?').get(cycleId);
  res.json({ ok: true, cycle });
});

export const createAdminRewardEntry = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const parsed = parseOrThrow(rewardLedgerCreateSchema, req.body);
  const nurse = db.prepare("SELECT id, full_name FROM users WHERE id = ? AND role = 'nurse'").get(parsed.nurse_user_id) as any;
  if (!nurse) throw new AppError(404, 'Nurse not found.', 'NOT_FOUND');

  let cycleId = parsed.cycle_id ?? null;
  if (!cycleId) {
    const activeCycle = db.prepare("SELECT id FROM reward_cycles WHERE status = 'Active' ORDER BY id DESC LIMIT 1").get() as any;
    cycleId = activeCycle?.id ?? null;
  }

  const info = db
    .prepare(
      `INSERT INTO reward_ledger (
        nurse_user_id, cycle_id, category, activity_ref, title, points, reward_value_note,
        approval_status, admin_remarks, reviewed_by, reviewed_at, fulfilment_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 'Approved' THEN datetime('now') ELSE NULL END, 'Pending')`
    )
    .run(
      parsed.nurse_user_id,
      cycleId,
      parsed.category,
      parsed.activity_ref,
      parsed.title,
      parsed.points,
      parsed.reward_value_note,
      parsed.approval_status,
      parsed.admin_remarks,
      parsed.approval_status === 'Approved' ? req.user!.id : null,
      parsed.approval_status
    );

  if (parsed.approval_status === 'Approved') {
    addNotification(
      parsed.nurse_user_id,
      'DreamCare Rewards Recognition Approved',
      `${parsed.points} points approved for "${parsed.title}" (${parsed.category}).`,
      'success',
      '/nurse/rewards'
    );
  }

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    parsed.nurse_user_id,
    'REWARD_ENTRY_CREATED',
    `${parsed.category}: ${parsed.title} (${parsed.points} pts, ${parsed.approval_status})`
  );

  const entry = db.prepare('SELECT * FROM reward_ledger WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ok: true, entry });
});

export const decideAdminRewardEntry = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const entryId = Number(req.params.id);
  if (!Number.isInteger(entryId) || entryId <= 0) throw new AppError(400, 'Invalid entry ID.', 'INVALID_ID');

  const existing = db.prepare('SELECT * FROM reward_ledger WHERE id = ?').get(entryId) as any;
  if (!existing) throw new AppError(404, 'Reward ledger entry not found.', 'NOT_FOUND');

  const parsed = parseOrThrow(rewardLedgerDecisionSchema, req.body);
  const nextFulfilment =
    parsed.fulfilment_status ||
    (parsed.approval_status === 'Fulfilled'
      ? 'Fulfilled'
      : parsed.approval_status === 'Rejected'
        ? 'Not Applicable'
        : existing.fulfilment_status);

  db.prepare(
    `UPDATE reward_ledger
     SET approval_status = ?,
         points = COALESCE(?, points),
         reward_value_note = COALESCE(?, reward_value_note),
         admin_remarks = ?,
         reviewed_by = ?,
         reviewed_at = datetime('now'),
         fulfilment_status = ?,
         fulfilment_reference = COALESCE(?, fulfilment_reference),
         fulfilled_at = CASE WHEN ? = 'Fulfilled' THEN COALESCE(fulfilled_at, datetime('now')) ELSE fulfilled_at END,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    parsed.approval_status,
    parsed.points ?? null,
    parsed.reward_value_note ?? null,
    parsed.admin_remarks,
    req.user!.id,
    nextFulfilment,
    parsed.fulfilment_reference ?? null,
    nextFulfilment,
    entryId
  );

  if (parsed.approval_status === 'Approved' || parsed.approval_status === 'Fulfilled') {
    addNotification(
      existing.nurse_user_id,
      `DreamCare Rewards ${parsed.approval_status}`,
      `${parsed.points ?? existing.points} points (${existing.category}) — ${parsed.admin_remarks || 'Verified by Admin.'}`,
      'success',
      '/nurse/rewards'
    );
  } else if (parsed.approval_status === 'Rejected') {
    addNotification(
      existing.nurse_user_id,
      'DreamCare Rewards Entry Reviewed',
      `Your entry "${existing.title}" was not approved. ${parsed.admin_remarks || ''}`,
      'info',
      '/nurse/rewards'
    );
  }

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    existing.nurse_user_id,
    'REWARD_ENTRY_DECIDED',
    `Entry #${entryId} -> ${parsed.approval_status} / Fulfilment: ${nextFulfilment}. ${parsed.admin_remarks}`
  );

  const updated = db.prepare('SELECT * FROM reward_ledger WHERE id = ?').get(entryId);
  res.json({ ok: true, entry: updated });
});

// =============================================================================
// 9. ADMIN REFERRAL MANAGEMENT
// =============================================================================

export const listAdminReferrals = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT r.*,
              u1.full_name as referrer_name, p1.application_id as referrer_nurse_id,
              u2.full_name as referred_name, u2.created_at as referred_registered_at,
              p2.application_id as referred_nurse_id, p2.application_status as referred_approval_status,
              p2.city as referred_city
       FROM nurse_referrals r
       JOIN users u1 ON u1.id = r.referrer_user_id
       LEFT JOIN nurse_profiles p1 ON p1.user_id = r.referrer_user_id
       JOIN users u2 ON u2.id = r.referred_user_id
       LEFT JOIN nurse_profiles p2 ON p2.user_id = r.referred_user_id
       ORDER BY r.created_at DESC`
    )
    .all() as any[];

  const referrals = rows.map((r) => ({
    ...r,
    referred_profile_completion: computeUserProfileCompletionPercent(r.referred_user_id),
  }));

  res.json({ ok: true, referrals });
});

export const reviewAdminReferral = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const refId = Number(req.params.id);
  if (!Number.isInteger(refId) || refId <= 0) throw new AppError(400, 'Invalid referral ID.', 'INVALID_ID');

  const parsed = parseOrThrow(referralReviewSchema, req.body);
  const existing = db.prepare('SELECT * FROM nurse_referrals WHERE id = ?').get(refId) as any;
  if (!existing) throw new AppError(404, 'Referral record not found.', 'NOT_FOUND');

  if (existing.referrer_user_id === existing.referred_user_id) {
    throw new AppError(400, 'Self-referrals cannot be approved.', 'SELF_REFERRAL_BLOCKED');
  }

  runInTransaction(() => {
    let rewardLedgerId = existing.reward_ledger_id;
    let rewardStatus = existing.reward_status;

    if (parsed.eligibility_status === 'Eligible' && parsed.issue_reward_entry && !rewardLedgerId) {
      const rule = db
        .prepare("SELECT default_points FROM reward_rules WHERE category = 'Verified Referral'")
        .get() as { default_points: number } | undefined;
      const activeCycle = db
        .prepare("SELECT id FROM reward_cycles WHERE status = 'Active' ORDER BY id DESC LIMIT 1")
        .get() as { id: number } | undefined;
      const pts = parsed.points ?? rule?.default_points ?? 75;
      const referredUser = db.prepare('SELECT full_name FROM users WHERE id = ?').get(existing.referred_user_id) as any;

      const ledgerInfo = db
        .prepare(
          `INSERT INTO reward_ledger (
            nurse_user_id, cycle_id, category, activity_ref, title, points, reward_value_note,
            approval_status, admin_remarks, reviewed_by, reviewed_at, fulfilment_status
          ) VALUES (?, ?, 'Verified Referral', ?, ?, ?, 'Referral recognition', 'Approved', ?, ?, datetime('now'), 'Pending')`
        )
        .run(
          existing.referrer_user_id,
          activeCycle?.id ?? null,
          `REF-${existing.id}`,
          `Verified Nurse Referral (${referredUser?.full_name || 'Referred Nurse'})`,
          pts,
          parsed.admin_remarks || 'Referral eligibility verified by Admin.',
          req.user!.id
        );
      rewardLedgerId = Number(ledgerInfo.lastInsertRowid);
      rewardStatus = 'Approved';

      addNotification(
        existing.referrer_user_id,
        'Nurse Referral Verified & Recognised',
        `Your nurse referral has been verified by Admin (${pts} DreamCare Rewards points approved).`,
        'success',
        '/nurse/rewards'
      );
    } else if (parsed.eligibility_status === 'Ineligible' || parsed.eligibility_status === 'Duplicate Blocked') {
      rewardStatus = 'Rejected';
    }

    db.prepare(
      `UPDATE nurse_referrals
       SET eligibility_status = ?,
           reward_status = ?,
           reward_ledger_id = ?,
           admin_remarks = ?,
           reviewed_by = ?,
           reviewed_at = datetime('now'),
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(parsed.eligibility_status, rewardStatus, rewardLedgerId, parsed.admin_remarks, req.user!.id, refId);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      existing.referrer_user_id,
      'REFERRAL_REVIEWED',
      `Referral #${refId} -> ${parsed.eligibility_status} (${rewardStatus}). ${parsed.admin_remarks}`
    );
  });

  const updated = db.prepare('SELECT * FROM nurse_referrals WHERE id = ?').get(refId);
  res.json({ ok: true, referral: updated });
});

// =============================================================================
// 10. ADMIN LEARNING CENTRE MANAGEMENT
// =============================================================================

export const listAdminLearningModules = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const modules = db
    .prepare(
      `SELECT m.*,
              (SELECT COUNT(*) FROM learning_completions c WHERE c.module_id = m.id AND c.passed = 1) as passed_count,
              (SELECT COUNT(*) FROM learning_completions c WHERE c.module_id = m.id) as attempt_count
       FROM learning_modules m
       ORDER BY m.id DESC`
    )
    .all();
  res.json({ ok: true, modules });
});

export const createAdminLearningModule = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const parsed = parseOrThrow(learningModuleCreateSchema, req.body);
  const slugBase = parsed.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const slug = `${slugBase}-${Date.now().toString(36)}`;

  const info = db
    .prepare(
      `INSERT INTO learning_modules (
        slug, category, title, summary, duration_mins, content_sections_json,
        quiz_questions_json, pass_score, points_eligible, is_published, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 70, ?, 1, ?)`
    )
    .run(
      slug,
      parsed.category,
      parsed.title,
      parsed.summary,
      parsed.duration_mins,
      JSON.stringify(parsed.content_sections),
      JSON.stringify(parsed.quiz_questions),
      parsed.points_eligible,
      req.user!.id
    );

  addAuditLog(req.user!.id, req.user!.full_name, req.user!.role, null, 'LEARNING_MODULE_CREATED', `Published "${parsed.title}" (${parsed.category})`);
  const mod = db.prepare('SELECT * FROM learning_modules WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ok: true, module: mod });
});

// =============================================================================
// 11. ADMIN NURSE ENGAGEMENT CENTRE (TARGETED ANNOUNCEMENTS & REMINDERS)
// =============================================================================

export const listAdminAnnouncements = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT a.*, u.full_name as author_name
       FROM targeted_announcements a
       LEFT JOIN users u ON u.id = a.created_by
       ORDER BY a.created_at DESC
       LIMIT 50`
    )
    .all() as any[];

  res.json({
    ok: true,
    announcements: rows.map((r) => ({
      ...r,
      audience_filter: safeJsonParse(r.audience_filter_json, {}),
    })),
  });
});

export const sendTargetedAnnouncement = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const parsed = parseOrThrow(targetedAnnouncementSchema, req.body);

  // Build target nurse list
  const { nurses } = queryNetworkDirectory({
    city: parsed.audience === 'city' ? parsed.city : '',
    specialty: parsed.audience === 'specialty' ? parsed.specialty : '',
    profileStatus: parsed.audience === 'approved' ? 'Approved' : 'all',
    availabilityStatus: parsed.audience === 'available' ? 'Available for Work' : 'all',
    inactivityDays: parsed.audience === 'inactive_30d' ? 30 : parsed.audience === 'inactive_60d' ? 60 : 0,
  });

  const targetNurses =
    parsed.audience === 'incomplete'
      ? nurses.filter((n) => computeUserProfileCompletionPercent(n.user_id) < 100 || ['Draft', 'Incomplete', 'Correction Required'].includes(n.application_status))
      : nurses;

  // Check optional_communications consent for each nurse when respect_preferences = true
  const optOutStmt = db.prepare(
    `SELECT consent_given FROM user_consents
     WHERE user_id = ? AND consent_type = 'optional_communications'
     ORDER BY id DESC LIMIT 1`
  );

  let sentCount = 0;
  let skippedOptOut = 0;

  runInTransaction(() => {
    for (const nurse of targetNurses) {
      if (parsed.respect_preferences) {
        const latestConsent = optOutStmt.get(nurse.user_id) as { consent_given: number } | undefined;
        // If nurse explicitly withdrew optional communications (consent_given === 0), respect opt-out
        if (latestConsent && latestConsent.consent_given === 0) {
          skippedOptOut += 1;
          continue;
        }
      }

      addNotification(
        nurse.user_id,
        parsed.title,
        parsed.message,
        parsed.announcement_type === 'Rewards' ? 'success' : 'info',
        parsed.link || '/nurse/notifications'
      );
      sentCount += 1;
    }

    db.prepare(
      `INSERT INTO targeted_announcements (
        title, message, announcement_type, audience_filter_json, recipient_count,
        skipped_opt_out_count, link, respect_preferences, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      parsed.title,
      parsed.message,
      parsed.announcement_type,
      JSON.stringify({ audience: parsed.audience, city: parsed.city, specialty: parsed.specialty }),
      sentCount,
      skippedOptOut,
      parsed.link || '/nurse/notifications',
      parsed.respect_preferences ? 1 : 0,
      req.user!.id
    );

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      null,
      'TARGETED_ANNOUNCEMENT_SENT',
      `Sent "${parsed.title}" to ${sentCount} nurse(s) (${skippedOptOut} opted out skipped)`,
      { audience: parsed.audience, sentCount, skippedOptOut }
    );
  });

  res.status(201).json({
    ok: true,
    sentCount,
    skippedOptOut,
    message: `Delivered to ${sentCount} nurse(s)${skippedOptOut > 0 ? ` (${skippedOptOut} opted out of optional alerts respected)` : ''}.`,
  });
});

// =============================================================================
// 12. ADMIN DUTY RELIABILITY RECORDS & DISPUTE RESOLUTION
// =============================================================================

export const listAdminReliabilityRecords = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  // Include all assignments along with their reliability record (if created yet)
  const rows = db
    .prepare(
      `SELECT a.id as assignment_id, a.assignment_ref, a.nurse_id as nurse_user_id, a.care_category,
              a.start_date, a.end_date, a.status as assignment_status,
              u.full_name as nurse_name, p.application_id as nurse_code,
              d.title as duty_title, d.duty_code,
              r.id as record_id, r.duty_accepted_on_time, r.attendance_status, r.completion_status,
              r.handover_status, r.incidents_count, r.incident_notes,
              r.verified_family_feedback, r.family_feedback_verified,
              r.admin_review_status, r.admin_remarks,
              r.dispute_status, r.dispute_reason, r.dispute_submitted_at, r.dispute_resolution_notes,
              r.reviewed_at, r.updated_at as record_updated_at
       FROM assignments a
       JOIN users u ON u.id = a.nurse_id
       LEFT JOIN nurse_profiles p ON p.user_id = a.nurse_id
       LEFT JOIN duties d ON d.id = a.duty_id
       LEFT JOIN duty_reliability_records r ON r.assignment_id = a.id
       ORDER BY
         CASE WHEN r.dispute_status = 'Disputed' THEN 0 ELSE 1 END,
         a.created_at DESC`
    )
    .all();

  res.json({ ok: true, records: rows });
});

export const upsertAdminReliabilityRecord = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const assignmentId = Number(req.params.assignmentId);
  if (!Number.isInteger(assignmentId) || assignmentId <= 0) {
    throw new AppError(400, 'Invalid assignment ID.', 'INVALID_ID');
  }

  const assignment = db.prepare('SELECT id, nurse_id, assignment_ref FROM assignments WHERE id = ?').get(assignmentId) as any;
  if (!assignment) throw new AppError(404, 'Assignment not found.', 'NOT_FOUND');

  const parsed = parseOrThrow(reliabilityUpdateSchema, req.body);
  const existing = db.prepare('SELECT * FROM duty_reliability_records WHERE assignment_id = ?').get(assignmentId) as any;

  if (existing) {
    db.prepare(
      `UPDATE duty_reliability_records
       SET duty_accepted_on_time = ?,
           attendance_status = ?,
           completion_status = ?,
           handover_status = ?,
           incidents_count = ?,
           incident_notes = ?,
           verified_family_feedback = ?,
           family_feedback_verified = ?,
           admin_review_status = ?,
           admin_remarks = ?,
           dispute_status = COALESCE(?, dispute_status),
           dispute_resolution_notes = ?,
           reviewed_by = ?,
           reviewed_at = datetime('now'),
           updated_at = datetime('now')
       WHERE assignment_id = ?`
    ).run(
      parsed.duty_accepted_on_time,
      parsed.attendance_status,
      parsed.completion_status,
      parsed.handover_status,
      parsed.incidents_count,
      parsed.incident_notes,
      parsed.verified_family_feedback,
      parsed.family_feedback_verified ? 1 : 0,
      parsed.admin_review_status,
      parsed.admin_remarks,
      parsed.dispute_status ?? null,
      parsed.dispute_resolution_notes,
      req.user!.id,
      assignmentId
    );
  } else {
    db.prepare(
      `INSERT INTO duty_reliability_records (
        assignment_id, nurse_user_id, duty_accepted_on_time, attendance_status,
        completion_status, handover_status, incidents_count, incident_notes,
        verified_family_feedback, family_feedback_verified, admin_review_status,
        admin_remarks, dispute_status, dispute_resolution_notes, reviewed_by, reviewed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, 'None'), ?, ?, datetime('now'))`
    ).run(
      assignmentId,
      assignment.nurse_id,
      parsed.duty_accepted_on_time,
      parsed.attendance_status,
      parsed.completion_status,
      parsed.handover_status,
      parsed.incidents_count,
      parsed.incident_notes,
      parsed.verified_family_feedback,
      parsed.family_feedback_verified ? 1 : 0,
      parsed.admin_review_status,
      parsed.admin_remarks,
      parsed.dispute_status ?? null,
      parsed.dispute_resolution_notes,
      req.user!.id
    );
  }

  addNotification(
    assignment.nurse_id,
    `Reliability Record Updated (${assignment.assignment_ref})`,
    `Maruti Dreamkits Admin reviewed your reliability record for ${assignment.assignment_ref} (${parsed.admin_review_status}).`,
    'info',
    '/nurse/assignments'
  );

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    assignment.nurse_id,
    'RELIABILITY_RECORD_UPDATED',
    `${assignment.assignment_ref}: ${parsed.admin_review_status} (${parsed.completion_status}, handover: ${parsed.handover_status})`
  );

  const saved = db.prepare('SELECT * FROM duty_reliability_records WHERE assignment_id = ?').get(assignmentId);
  res.json({ ok: true, record: saved });
});
