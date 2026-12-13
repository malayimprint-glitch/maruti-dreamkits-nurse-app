import crypto from 'crypto';
import fs from 'fs';
import type { Response } from 'express';
import {
  DOCUMENT_TYPES,
  SCREENING_QUESTIONS,
  type ApplicationStatus,
  type ProfileStatus,
} from '../config/constants';
import { db, runInTransaction } from '../db/connection';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { analyzeDocumentWithGemini, evaluateScreeningWithGemini } from '../services/ai.service';
import { formatAssignmentSummaryForRole } from '../services/assignment.service';
import { addAuditLog, addNotification } from '../services/audit.service';
import { getNursePhase7Summary } from './network.controller';
import { appendUserConsent } from './privacy.controller';
import {
  buildVerificationRulesMap,
  evaluateNurseEligibilityForDuty,
  getNurseSubscriptionEntitlement,
  loadNurseEligibilityContext,
  sanitizeNurseApplicationRow,
  sanitizeOpportunityForNurse,
  submitNurseOpportunityApplication,
} from '../services/marketplace.service';
import {
  getDocumentsWithHistory,
  getNurseSkillsWithDetails,
  getPlatformSettings,
  getVerificationRules,
} from '../services/settings.service';
import {
  assertApplicationTransition,
  assertProfileTransition,
  computeProfileCompletion,
  recomputeNurseVerificationStatus,
} from '../services/status.service';
import { removeUploadedFileSafe } from '../services/upload.service';
import { AppError, asyncHandler } from '../utils/errors';
import {
  formatDocRow,
  formatProfileRow,
  generateCode,
  resolvePrivateFilePath,
  safeJsonParse,
  sha256,
} from '../utils/helpers';
import {
  applyOpportunitySchema,
  badgePaySchema,
  badgeScheduleSchema,
  documentUploadMetaSchema,
  nurseOfferRespondSchema,
  parseOrThrow,
  policeConsentSchema,
  referenceSchema,
  submitApplicationSchema,
  withdrawApplicationSchema,
} from '../validation/schemas';

interface IncomingSkillInput {
  id: string;
  level?: string;
  self_declared_level?: string;
  experience_duration?: string;
  cases_handled?: string;
  supporting_evidence?: string;
}

function hydrateBadgeForNurse(badgeRaw: any, profileStatus: string) {
  const settings = getPlatformSettings();
  if (!badgeRaw) return null;

  let derivedStatus = badgeRaw.badge_status || 'Not Available';
  if (
    derivedStatus === 'Not Available' &&
    profileStatus === 'Approved' &&
    !badgeRaw.payment_verified &&
    badgeRaw.payment_status === 'Not Paid'
  ) {
    derivedStatus = 'Available';
  }
  if (
    derivedStatus === 'Available' &&
    profileStatus !== 'Approved' &&
    badgeRaw.payment_status === 'Not Paid'
  ) {
    derivedStatus = 'Not Available';
  }

  return {
    ...badgeRaw,
    badge_status: derivedStatus,
    fee_amount: badgeRaw.payment_status === 'Not Paid' ? settings.verified_badge_fee_inr : badgeRaw.fee_amount,
    validity_days: badgeRaw.badge_status === 'Verified' ? badgeRaw.validity_days : settings.verified_badge_validity_days,
    approved_services: safeJsonParse<string[]>(badgeRaw.approved_services_json, []),
  };
}

export const getNurseOverview = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const profileRow = db.prepare('SELECT * FROM nurse_profiles WHERE user_id = ?').get(userId);
  const profileBase = formatProfileRow(profileRow);
  const nurseSkills = getNurseSkillsWithDetails(userId);
  const profile = profileBase
    ? {
        ...profileBase,
        skills: nurseSkills.length > 0 ? nurseSkills : profileBase.skills,
        nurse_skills: nurseSkills,
      }
    : null;

  const references = db
    .prepare('SELECT * FROM nurse_references WHERE user_id = ? ORDER BY id DESC')
    .all(userId);
  const documents = getDocumentsWithHistory(userId);
  const police = db.prepare('SELECT * FROM police_verifications WHERE user_id = ?').get(userId);
  const screeningRaw = db
    .prepare(
      `SELECT s.*, u.full_name as reviewer_name
       FROM ai_screenings s
       LEFT JOIN users u ON u.id = s.reviewed_by
       WHERE s.user_id = ?
       ORDER BY s.id DESC LIMIT 1`
    )
    .get(userId) as any;
  const screening = screeningRaw
    ? {
        ...screeningRaw,
        answers: safeJsonParse(screeningRaw.answers_json, {}),
        risk_flags: safeJsonParse<string[]>(screeningRaw.risk_flags_json, []),
        knowledge_gaps: safeJsonParse<string[]>(screeningRaw.knowledge_gaps_json, []),
      }
    : null;
  const badgeRaw = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
  const badge = hydrateBadgeForNurse(badgeRaw, profile?.application_status || 'Draft');
  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 25')
    .all(userId);
  const offers = db
    .prepare(
      `SELECT o.*, d.duty_code, d.title, d.care_type, d.care_mode, d.duty_frequency,
              d.risk_classification, d.special_instructions,
              d.locality, d.city, d.shift_type, d.start_date, d.duration_days,
              d.daily_payout, d.show_compensation, d.care_notes, d.required_skills_json,
              d.require_verified_badge, d.status as duty_status
       FROM duty_offers o
       JOIN duties d ON d.id = o.duty_id
       WHERE o.nurse_id = ?
         AND NOT (COALESCE(o.offer_status, '') = 'Draft' AND o.source = 'admin_offer')
       ORDER BY o.updated_at DESC, o.created_at DESC`
    )
    .all(userId) as any[];

  const formattedOffers = offers.map((o) => sanitizeNurseApplicationRow(o));

  // Eligibility-gated masked care opportunities count (Approved & active nurses only)
  const nurseCtx = loadNurseEligibilityContext(userId);
  const rulesMap = buildVerificationRulesMap();
  const openDuties = db
    .prepare("SELECT * FROM duties WHERE status IN ('Open', 'Offered') ORDER BY created_at DESC")
    .all() as any[];

  const eligibleOpportunities =
    nurseCtx && nurseCtx.isActive && nurseCtx.applicationStatus === 'Approved'
      ? openDuties.filter((d) => evaluateNurseEligibilityForDuty(nurseCtx, d, rulesMap).eligible)
      : [];

  const entitlement = getNurseSubscriptionEntitlement(userId);

  const completion = computeProfileCompletion(
    profile,
    references.length,
    documents,
    police,
    screening,
    nurseSkills.length
  );
  const unreadNotifications = (notifications as any[]).filter((n) => !n.is_read).length;
  const unreadAdminMessagesRow = db
    .prepare('SELECT COUNT(*) as c FROM admin_messages WHERE nurse_id = ? AND is_read = 0')
    .get(userId) as { c: number } | undefined;
  const unreadAdminMessagesCount = Number(unreadAdminMessagesRow?.c || 0);
  const pendingOffers = formattedOffers.filter((o) =>
    ['Duty Offer Received', 'Offer Received', 'Pending', 'Shortlisted', 'Submitted', 'Under Admin Review', 'Under Review'].includes(
      o.status
    )
  ).length;
  const assignmentRows = db
    .prepare(
      `SELECT a.*, d.duty_code, d.title as duty_title, d.risk_classification,
              u.full_name as nurse_name, p.application_id as nurse_application_id,
              COALESCE(b.badge_status, 'Not Available') as nurse_badge_status
       FROM assignments a
       JOIN duties d ON d.id = a.duty_id
       JOIN users u ON u.id = a.nurse_id
       LEFT JOIN nurse_profiles p ON p.user_id = a.nurse_id
       LEFT JOIN badge_applications b ON b.user_id = a.nurse_id
       WHERE a.nurse_id = ?
       ORDER BY CASE a.status WHEN 'Active' THEN 0 WHEN 'Upcoming' THEN 1 WHEN 'Confirmed' THEN 2 ELSE 3 END,
                a.start_date DESC, a.id DESC`
    )
    .all(userId) as any[];

  const formattedAssignments = assignmentRows.map((row) => formatAssignmentSummaryForRole(row, 'nurse'));
  const activeAssignmentsCount = formattedAssignments.filter((a) => a.status === 'Active').length;
  const upcomingAssignmentsCount = formattedAssignments.filter((a) => ['Confirmed', 'Upcoming'].includes(a.status)).length;
  const completedAssignmentsCount = formattedAssignments.filter((a) => a.status === 'Completed').length;
  const pendingCareTasksRow = db
    .prepare(
      `SELECT COUNT(*) as c
       FROM assignment_care_tasks t
       JOIN assignments a ON a.id = t.assignment_id
       WHERE a.nurse_id = ? AND a.status = 'Active' AND t.completion_status = 'Pending'`
    )
    .get(userId) as { c: number } | undefined;
  const pendingCareTasksCount = Number(pendingCareTasksRow?.c || 0);

  const confirmedDutiesCount = formattedAssignments.length;
  const pendingDutyOffersCount = formattedOffers.filter((o) =>
    ['Duty Offer Received', 'Offer Received'].includes(o.status)
  ).length;

  const platformSettings = getPlatformSettings();
  const verificationRules = getVerificationRules();

  res.json({
    ok: true,
    user: req.user,
    profile,
    nurseSkills,
    references,
    documents,
    police,
    screening,
    badge,
    notifications,
    unreadNotifications,
    unreadAdminMessagesCount,
    offers: formattedOffers,
    applications: formattedOffers,
    pendingOffers,
    pendingDutyOffersCount,
    careOpportunitiesCount: eligibleOpportunities.length,
    applicationsCount: formattedOffers.length,
    activeApplicationsCount: formattedOffers.filter((o) => !['Declined', 'Withdrawn', 'Not Selected'].includes(o.status)).length,
    confirmedDutiesCount,
    activeAssignmentsCount,
    upcomingAssignmentsCount,
    completedAssignmentsCount,
    pendingCareTasksCount,
    assignments: formattedAssignments.slice(0, 6),
    entitlement,
    subscriptionStatus: entitlement.planName,
    platformSettings,
    verificationRules,
    completion,
    phase7: getNursePhase7Summary(userId),
  });
});

export const listCareOpportunities = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const ctx = loadNurseEligibilityContext(userId);
  const entitlement = getNurseSubscriptionEntitlement(userId);

  if (!ctx || !ctx.isActive || ctx.applicationStatus !== 'Approved') {
    const statusLabel = !ctx?.isActive ? 'Suspended / Inactive' : ctx?.applicationStatus || 'Draft';
    res.json({
      ok: true,
      eligibleForMarketplace: false,
      eligibilityMessage:
        statusLabel === 'Suspended / Inactive'
          ? 'Your account is currently suspended or inactive. Care opportunities are not available.'
          : `Care opportunities unlock once Maruti Dreamkits Admin approves your nurse profile (Current status: ${statusLabel}).`,
      entitlement,
      opportunities: [],
    });
    return;
  }

  const careModeFilter = String(req.query.careMode || '').trim().toLowerCase();
  const searchFilter = String(req.query.q || '').trim().toLowerCase();

  const myApps = db
    .prepare('SELECT id, duty_id, status, submitted_at FROM duty_offers WHERE nurse_id = ?')
    .all(userId) as { id: number; duty_id: number; status: string; submitted_at: string }[];
  const appByDuty = new Map(myApps.map((a) => [a.duty_id, a]));

  const openDuties = db
    .prepare("SELECT * FROM duties WHERE status IN ('Open', 'Offered') ORDER BY created_at DESC")
    .all() as any[];

  const rulesMap = buildVerificationRulesMap();
  const eligibleOpportunities: any[] = [];

  for (const d of openDuties) {
    const evaluation = evaluateNurseEligibilityForDuty(ctx, d, rulesMap);
    // Nurses MUST NOT see opportunities for which they fail mandatory requirements
    if (!evaluation.eligible) continue;

    if (careModeFilter && String(d.care_mode || '').toLowerCase() !== careModeFilter) {
      continue;
    }
    if (searchFilter) {
      const hay = `${d.duty_code} ${d.title} ${d.care_type} ${d.care_mode} ${d.locality} ${d.city}`.toLowerCase();
      if (!hay.includes(searchFilter)) continue;
    }

    eligibleOpportunities.push(
      sanitizeOpportunityForNurse(d, {
        distanceKm: evaluation.distanceKm,
        matchedSkills: evaluation.matchedSkills,
        existingApplication: appByDuty.get(d.id) || null,
      })
    );
  }

  res.json({
    ok: true,
    eligibleForMarketplace: true,
    eligibilityMessage: '',
    entitlement,
    opportunities: eligibleOpportunities,
  });
});

export const getCareOpportunityDetail = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const dutyId = Number(req.params.dutyId);
  if (!Number.isInteger(dutyId) || dutyId <= 0) {
    throw new AppError(400, 'Invalid opportunity ID.', 'INVALID_ID');
  }

  const userId = req.user!.id;
  const ctx = loadNurseEligibilityContext(userId);
  const entitlement = getNurseSubscriptionEntitlement(userId);
  if (!ctx || !ctx.isActive || ctx.applicationStatus !== 'Approved') {
    throw new AppError(403, 'Only nurses with an Approved profile can view care opportunity details.', 'PROFILE_NOT_APPROVED');
  }

  const duty = db.prepare('SELECT * FROM duties WHERE id = ?').get(dutyId) as any;
  if (!duty) {
    throw new AppError(404, 'Care opportunity not found.', 'NOT_FOUND');
  }

  const existingApp = db
    .prepare('SELECT id, status, submitted_at FROM duty_offers WHERE duty_id = ? AND nurse_id = ?')
    .get(dutyId, userId) as { id: number; status: string; submitted_at: string } | undefined;

  const rulesMap = buildVerificationRulesMap();
  const evaluation = evaluateNurseEligibilityForDuty(ctx, duty, rulesMap);

  if (!evaluation.eligible && !existingApp) {
    throw new AppError(403, 'You do not meet the mandatory eligibility requirements for this care opportunity.', 'NOT_ELIGIBLE');
  }

  res.json({
    ok: true,
    entitlement,
    opportunity: sanitizeOpportunityForNurse(duty, {
      distanceKm: evaluation.distanceKm,
      matchedSkills: evaluation.matchedSkills,
      existingApplication: existingApp || null,
    }),
  });
});

export const applyToCareOpportunity = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const dutyId = Number(req.params.dutyId);
  if (!Number.isInteger(dutyId) || dutyId <= 0) {
    throw new AppError(400, 'Invalid opportunity ID.', 'INVALID_ID');
  }

  const { note } = parseOrThrow(applyOpportunitySchema, req.body || {});
  const result = submitNurseOpportunityApplication(req.user!.id, req.user!.full_name, dutyId, note);

  res.status(201).json({
    ok: true,
    applicationId: result.applicationId,
    status: result.status,
    dutyCode: result.dutyCode,
    entitlement: result.entitlement,
    message: 'Your application has been submitted for Maruti Dreamkits Admin review. Submitting an application does not confirm an assignment.',
  });
});

export const withdrawOpportunityApplication = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const applicationId = Number(req.params.applicationId);
  if (!Number.isInteger(applicationId) || applicationId <= 0) {
    throw new AppError(400, 'Invalid application ID.', 'INVALID_ID');
  }

  const { note } = parseOrThrow(withdrawApplicationSchema, req.body || {});
  const offer = db
    .prepare(
      `SELECT o.*, d.duty_code, d.title
       FROM duty_offers o
       JOIN duties d ON d.id = o.duty_id
       WHERE o.id = ? AND o.nurse_id = ?`
    )
    .get(applicationId, req.user!.id) as any;

  if (!offer) {
    throw new AppError(404, 'Application not found.', 'NOT_FOUND');
  }

  assertApplicationTransition(offer.status, 'Withdrawn', 'nurse');

  runInTransaction(() => {
    const nextNote = note ? `[Withdrawn] ${note}` : offer.nurse_note || 'Withdrawn by nurse';
    db.prepare("UPDATE duty_offers SET status = 'Withdrawn', nurse_note = ?, updated_at = datetime('now') WHERE id = ?").run(
      nextNote,
      applicationId
    );

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      'nurse',
      req.user!.id,
      'OPPORTUNITY_APPLICATION_WITHDRAWN',
      `Withdrew application for ${offer.duty_code} ("${offer.title}"). Monthly application quota remains counted.`,
      { applicationId, dutyId: offer.duty_id, from: offer.status, to: 'Withdrawn' }
    );

    addNotification(
      req.user!.id,
      `Application Withdrawn (${offer.duty_code})`,
      `You withdrew your application for "${offer.title}". Please note that withdrawn applications still count toward your monthly allowance.`,
      'info',
      '/nurse/duties'
    );
  });

  const entitlement = getNurseSubscriptionEntitlement(req.user!.id);
  res.json({ ok: true, status: 'Withdrawn', entitlement });
});

export const updateNurseProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const existing = db.prepare('SELECT * FROM nurse_profiles WHERE user_id = ?').get(userId) as any;
  if (!existing) {
    throw new AppError(404, 'Nurse profile not found.', 'PROFILE_NOT_FOUND');
  }

  const isUnderActiveReview = ['Submitted', 'Under Review'].includes(existing.application_status);
  const isApproved = existing.application_status === 'Approved';
  const lockedCredentials = isUnderActiveReview;
  const b = req.body || {};

  const fullName = String(b.full_name || req.user!.full_name).trim();
  if (fullName.length < 2 || fullName.length > 120) {
    throw new AppError(400, 'Full name must be between 2 and 120 characters.', 'VALIDATION_ERROR');
  }

  const nextDob = String(b.dob ?? existing.dob ?? '').trim();
  const nextCity = String(b.city ?? existing.city ?? '').trim();
  const nextQualification = lockedCredentials
    ? existing.qualification
    : String(b.qualification ?? existing.qualification ?? '').trim();
  const nextInstitution = lockedCredentials
    ? existing.institution
    : String(b.institution ?? b.college_name ?? existing.institution ?? '').trim();
  const nextGradYear = lockedCredentials
    ? existing.graduation_year
    : String(b.graduation_year ?? existing.graduation_year ?? '').trim();
  const nextCouncil = lockedCredentials
    ? existing.council_name
    : String(b.council_name ?? b.nursing_council ?? existing.council_name ?? '').trim();
  const nextRegNo = lockedCredentials
    ? existing.registration_number
    : String(b.registration_number ?? existing.registration_number ?? '').trim();
  const nextRegExpiry = lockedCredentials
    ? existing.registration_expiry
    : String(b.registration_expiry ?? existing.registration_expiry ?? '').trim();

  // Detect critical credential changes on Approved profile
  const changedCredentials: string[] = [];
  if (isApproved) {
    if (nextQualification !== (existing.qualification || '')) changedCredentials.push('Nursing Qualification');
    if (nextCouncil !== (existing.council_name || '')) changedCredentials.push('Issuing Authority / Council');
    if (nextRegNo !== (existing.registration_number || '')) changedCredentials.push('Registration Number');
    if (nextRegExpiry !== (existing.registration_expiry || '')) changedCredentials.push('Registration Expiry');
  }

  // Normalize incoming structured skills
  const existingSkillRows = db
    .prepare('SELECT * FROM nurse_skills WHERE user_id = ?')
    .all(userId) as any[];
  const existingSkillMap = new Map(existingSkillRows.map((r) => [r.skill_id, r]));

  const incomingSkills: IncomingSkillInput[] | null = Array.isArray(b.skills)
    ? b.skills
        .filter((s: any) => s && typeof s.id === 'string' && s.id.trim().length > 0)
        .map((s: any) => ({
          id: String(s.id).trim(),
          self_declared_level: String(s.self_declared_level || s.level || 'Intermediate').trim(),
          experience_duration: String(s.experience_duration || '').trim().slice(0, 80),
          cases_handled: String(s.cases_handled || '').trim().slice(0, 200),
          supporting_evidence: String(s.supporting_evidence || '').trim().slice(0, 300),
        }))
    : null;

  let skillsChangedCritically = false;
  if (isApproved && incomingSkills !== null) {
    const incomingIds = new Set(incomingSkills.map((s) => s.id));
    for (const s of incomingSkills) {
      const prev = existingSkillMap.get(s.id);
      if (
        !prev ||
        prev.self_declared_level !== s.self_declared_level ||
        (prev.experience_duration || '') !== (s.experience_duration || '')
      ) {
        skillsChangedCritically = true;
      }
    }
    for (const oldId of existingSkillMap.keys()) {
      if (!incomingIds.has(oldId)) {
        skillsChangedCritically = true;
      }
    }
  }

  // Determine resulting profile status
  let nextProfileStatus: ProfileStatus = existing.application_status as ProfileStatus;
  let triggeredReReview = false;
  let reReviewReason = existing.re_review_reason || '';

  if (existing.application_status === 'Draft' && (nextDob || nextCity || nextQualification)) {
    nextProfileStatus = 'Incomplete';
  }

  if (isApproved && (changedCredentials.length > 0 || skillsChangedCritically)) {
    nextProfileStatus = 'Under Review';
    triggeredReReview = true;
    const reasons: string[] = [];
    if (changedCredentials.length > 0) {
      reasons.push(`Modified critical credentials (${changedCredentials.join(', ')})`);
    }
    if (skillsChangedCritically) {
      reasons.push('Modified declared clinical skills or experience');
    }
    reReviewReason = reasons.join('; ');
  }

  const nextSkillsJson =
    incomingSkills !== null
      ? JSON.stringify(
          incomingSkills.map((s) => ({
            id: s.id,
            level: s.self_declared_level || 'Intermediate',
          }))
        )
      : existing.skills_json;

  const expectedDaily =
    b.expected_compensation_daily !== undefined && b.expected_compensation_daily !== '' && b.expected_compensation_daily !== null
      ? Math.max(0, Math.round(Number(b.expected_compensation_daily)))
      : b.expected_compensation_daily === ''
        ? null
        : existing.expected_compensation_daily;
  const expectedMonthly =
    b.expected_compensation_monthly !== undefined && b.expected_compensation_monthly !== '' && b.expected_compensation_monthly !== null
      ? Math.max(0, Math.round(Number(b.expected_compensation_monthly)))
      : b.expected_compensation_monthly === ''
        ? null
        : existing.expected_compensation_monthly;

  const updated = runInTransaction(() => {
    if (fullName !== req.user!.full_name) {
      db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(fullName, userId);
    }

    db.prepare(
      `UPDATE nurse_profiles SET
        dob = ?, gender = ?, emergency_contact_name = ?, emergency_contact_phone = ?,
        current_address = ?, permanent_address = ?, locality = ?, city = ?, state = ?, pincode = ?,
        lat = ?, lng = ?, languages_json = ?, preferred_language = ?,
        qualification = ?, institution = ?, graduation_year = ?,
        council_name = ?, registration_number = ?, registration_expiry = ?,
        experience_years = ?, current_employer = ?, previous_employment = ?, clinical_summary = ?,
        skills_json = ?, preferred_services_json = ?, high_risk_acknowledged = ?,
        availability_type = ?, care_engagement_mode = ?, duty_duration_preference = ?,
        shift_preferences_json = ?, preferred_working_days_json = ?,
        expected_compensation_daily = ?, expected_compensation_monthly = ?,
        travel_radius_km = ?, service_area_notes = ?, available_from = ?,
        health_declaration = ?, conduct_declaration = ?,
        authenticity_declaration = ?, privacy_declaration = ?,
        application_status = ?,
        re_review_required = ?,
        re_review_reason = ?,
        credentials_locked = ?,
        updated_at = datetime('now')
      WHERE user_id = ?`
    ).run(
      nextDob,
      String(b.gender ?? existing.gender ?? ''),
      String(b.emergency_contact_name ?? existing.emergency_contact_name ?? ''),
      String(b.emergency_contact_phone ?? existing.emergency_contact_phone ?? ''),
      String(b.current_address ?? existing.current_address ?? ''),
      String(b.permanent_address ?? existing.permanent_address ?? ''),
      String(b.locality ?? existing.locality ?? ''),
      nextCity,
      String(b.state ?? existing.state ?? ''),
      String(b.pincode ?? existing.pincode ?? ''),
      b.lat !== undefined && b.lat !== null && b.lat !== '' ? Number(b.lat) : existing.lat,
      b.lng !== undefined && b.lng !== null && b.lng !== '' ? Number(b.lng) : existing.lng,
      JSON.stringify(Array.isArray(b.languages) ? b.languages : safeJsonParse(existing.languages_json, [])),
      String(b.preferred_language ?? existing.preferred_language ?? 'English'),
      nextQualification,
      nextInstitution,
      nextGradYear,
      nextCouncil,
      nextRegNo,
      nextRegExpiry,
      Number(b.experience_years ?? existing.experience_years ?? 0),
      String(b.current_employer ?? existing.current_employer ?? ''),
      String(b.previous_employment ?? existing.previous_employment ?? ''),
      String(b.clinical_summary ?? existing.clinical_summary ?? ''),
      nextSkillsJson,
      JSON.stringify(
        Array.isArray(b.preferred_services)
          ? b.preferred_services
          : safeJsonParse(existing.preferred_services_json, [])
      ),
      b.high_risk_acknowledged !== undefined ? (b.high_risk_acknowledged ? 1 : 0) : existing.high_risk_acknowledged,
      String(b.availability_type ?? existing.availability_type ?? 'Full-time'),
      String(b.care_engagement_mode ?? existing.care_engagement_mode ?? 'Both'),
      String(b.duty_duration_preference ?? existing.duty_duration_preference ?? 'Both'),
      JSON.stringify(
        Array.isArray(b.shift_preferences)
          ? b.shift_preferences
          : safeJsonParse(existing.shift_preferences_json, [])
      ),
      JSON.stringify(
        Array.isArray(b.preferred_working_days)
          ? b.preferred_working_days
          : safeJsonParse(existing.preferred_working_days_json, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])
      ),
      expectedDaily,
      expectedMonthly,
      Number(b.travel_radius_km ?? existing.travel_radius_km ?? 10),
      String(b.service_area_notes ?? existing.service_area_notes ?? ''),
      String(b.available_from ?? existing.available_from ?? ''),
      b.health_declaration !== undefined ? (b.health_declaration ? 1 : 0) : existing.health_declaration,
      b.conduct_declaration !== undefined ? (b.conduct_declaration ? 1 : 0) : existing.conduct_declaration,
      b.authenticity_declaration !== undefined
        ? b.authenticity_declaration
          ? 1
          : 0
        : existing.authenticity_declaration,
      b.privacy_declaration !== undefined ? (b.privacy_declaration ? 1 : 0) : existing.privacy_declaration,
      nextProfileStatus,
      triggeredReReview ? 1 : existing.re_review_required || 0,
      reReviewReason,
      triggeredReReview ? 1 : existing.credentials_locked,
      userId
    );

    // Sync normalized nurse_skills table (selecting a skill never marks it clinically competent)
    if (incomingSkills !== null) {
      const incomingIdSet = new Set(incomingSkills.map((s) => s.id));
      for (const oldSkill of existingSkillRows) {
        if (!incomingIdSet.has(oldSkill.skill_id)) {
          db.prepare('DELETE FROM nurse_skills WHERE user_id = ? AND skill_id = ?').run(userId, oldSkill.skill_id);
        }
      }

      const upsertSkill = db.prepare(`
        INSERT INTO nurse_skills (
          user_id, skill_id, self_declared_level, experience_duration, cases_handled,
          supporting_evidence, assessment_status, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'Self-Declared', datetime('now'))
        ON CONFLICT(user_id, skill_id) DO UPDATE SET
          self_declared_level = excluded.self_declared_level,
          experience_duration = excluded.experience_duration,
          cases_handled = excluded.cases_handled,
          supporting_evidence = excluded.supporting_evidence,
          assessment_status = CASE
            WHEN nurse_skills.assessment_status IN ('Competent', 'Not Competent', 'Training Recommended')
                 AND (
                   nurse_skills.self_declared_level != excluded.self_declared_level
                   OR COALESCE(nurse_skills.experience_duration, '') != COALESCE(excluded.experience_duration, '')
                   OR COALESCE(nurse_skills.supporting_evidence, '') != COALESCE(excluded.supporting_evidence, '')
                 )
            THEN 'Under Clinical Review'
            ELSE nurse_skills.assessment_status
          END,
          updated_at = datetime('now')
      `);

      for (const s of incomingSkills) {
        upsertSkill.run(
          userId,
          s.id,
          s.self_declared_level || 'Intermediate',
          s.experience_duration || '',
          s.cases_handled || '',
          s.supporting_evidence || ''
        );
      }
    }

    if (triggeredReReview) {
      addAuditLog(
        userId,
        fullName,
        'nurse',
        userId,
        'CRITICAL_PROFILE_CHANGE_REREVIEW',
        `Triggered automatic re-review: ${reReviewReason}`,
        { changedCredentials, skillsChangedCritically }
      );
      addNotification(
        userId,
        'Profile Re-Review Triggered',
        `Because you updated critical credentials or clinical skills (${reReviewReason}), your profile status is now Under Review until our verification team confirms the changes.`,
        'warning',
        '/nurse/profile'
      );
    }

    recomputeNurseVerificationStatus(userId);
    const refreshed = formatProfileRow(db.prepare('SELECT * FROM nurse_profiles WHERE user_id = ?').get(userId));
    const skillsList = getNurseSkillsWithDetails(userId);
    return { ...refreshed, skills: skillsList, nurse_skills: skillsList };
  });

  res.json({
    ok: true,
    profile: updated,
    lockedCredentials,
    triggeredReReview,
    reReviewReason: triggeredReReview ? reReviewReason : '',
    message: triggeredReReview
      ? 'Profile updated. Because critical credentials or clinical skills changed, your profile has been moved to Under Review for re-verification.'
      : lockedCredentials
        ? 'Availability & contact preferences saved. Credentials remain locked while active review is in progress.'
        : 'Profile saved successfully.',
  });
});

export const uploadProfilePhoto = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.file) {
    throw new AppError(400, 'Please upload a JPG or PNG image.', 'FILE_REQUIRED');
  }

  const existing = db.prepare('SELECT photo_file_name FROM nurse_profiles WHERE user_id = ?').get(req.user!.id) as
    | { photo_file_name: string }
    | undefined;

  db.prepare(
    "UPDATE nurse_profiles SET photo_file_name = ?, photo_mime = ?, updated_at = datetime('now') WHERE user_id = ?"
  ).run(req.file.filename, req.file.mimetype, req.user!.id);

  if (existing?.photo_file_name) {
    removeUploadedFileSafe(resolvePrivateFilePath(existing.photo_file_name));
  }

  res.json({ ok: true, photoFileName: req.file.filename });
});

export const getProfilePhoto = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const targetUserId = Number(req.params.userId);
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    throw new AppError(400, 'Invalid user ID.', 'INVALID_ID');
  }

  const isPrivileged = req.user!.role === 'admin' || req.user!.role === 'clinical_reviewer';
  if (!isPrivileged && req.user!.id !== targetUserId) {
    throw new AppError(403, 'Access denied to this profile photo.', 'FORBIDDEN');
  }

  const row = db
    .prepare('SELECT photo_file_name, photo_mime FROM nurse_profiles WHERE user_id = ?')
    .get(targetUserId) as { photo_file_name: string; photo_mime: string } | undefined;
  if (!row?.photo_file_name) {
    throw new AppError(404, 'Photo not found.', 'NOT_FOUND');
  }

  const fullPath = resolvePrivateFilePath(row.photo_file_name);
  if (!fullPath) {
    throw new AppError(404, 'Photo file missing.', 'NOT_FOUND');
  }

  if (row.photo_mime) {
    res.setHeader('Content-Type', row.photo_mime);
  }
  res.sendFile(fullPath);
});

export const addReference = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = parseOrThrow(referenceSchema, req.body);

  const info = db
    .prepare(
      'INSERT INTO nurse_references (user_id, ref_name, designation, organization, phone, relationship) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(req.user!.id, data.ref_name, data.designation, data.organization, data.phone, data.relationship);

  const reference = db.prepare('SELECT * FROM nurse_references WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ok: true, reference });
});

export const deleteReference = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const refId = Number(req.params.id);
  if (!Number.isInteger(refId) || refId <= 0) {
    throw new AppError(400, 'Invalid reference ID.', 'INVALID_ID');
  }

  db.prepare('DELETE FROM nurse_references WHERE id = ? AND user_id = ?').run(refId, req.user!.id);
  res.json({ ok: true });
});

export const listMyDocuments = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  res.json({ ok: true, documents: getDocumentsWithHistory(req.user!.id) });
});

export const uploadDocument = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.file) {
    throw new AppError(400, 'Please choose a PDF, JPG, or PNG file to upload.', 'FILE_REQUIRED');
  }

  let parsedMeta;
  try {
    parsedMeta = parseOrThrow(documentUploadMetaSchema, {
      docType: req.body?.docType,
      expiryDate: req.body?.expiryDate || '',
    });
  } catch (err) {
    removeUploadedFileSafe(req.file.path);
    throw err;
  }

  const userId = req.user!.id;
  const docLabel = DOCUMENT_TYPES.find((d) => d.key === parsedMeta.docType)?.label || parsedMeta.docType;

  const { row, history } = runInTransaction(() => {
    const existing = db
      .prepare('SELECT * FROM nurse_documents WHERE user_id = ? AND doc_type = ?')
      .get(userId, parsedMeta.docType) as any;

    if (
      existing &&
      existing.verification_status === 'Verified' &&
      !['Expired', 'Issue Found', 'Rejected', 'Correction Required'].includes(existing.status)
    ) {
      removeUploadedFileSafe(req.file!.path);
      throw new AppError(
        409,
        'This document is already Verified and locked. Contact Maruti Dreamkits Admin if an updated document needs to be replaced.',
        'DOCUMENT_ALREADY_VERIFIED'
      );
    }

    let docId: number;
    if (existing) {
      // Archive previous upload into document_versions for full re-upload audit trail
      db.prepare(
        `INSERT INTO document_versions (
          document_id, user_id, doc_type, file_reference, original_name, stored_name,
          mime_type, file_size, expiry_date, previous_status, previous_admin_comment, uploaded_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        existing.id,
        userId,
        existing.doc_type,
        existing.file_reference || `MDK-DOC-${10000 + existing.id}`,
        existing.original_name,
        existing.stored_name,
        existing.mime_type,
        existing.file_size,
        existing.expiry_date || '',
        existing.status,
        existing.admin_comment || '',
        existing.uploaded_at
      );

      const newRef = generateCode('MDK-DOC', 5);
      db.prepare(
        `UPDATE nurse_documents SET
          file_reference = ?, original_name = ?, stored_name = ?, mime_type = ?, file_size = ?,
          expiry_date = ?, status = 'Uploaded', verification_status = 'Pending',
          admin_comment = '', ai_ocr_json = NULL,
          uploaded_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        newRef,
        req.file!.originalname,
        req.file!.filename,
        req.file!.mimetype,
        req.file!.size,
        parsedMeta.expiryDate,
        existing.id
      );
      docId = existing.id;
    } else {
      const fileRef = generateCode('MDK-DOC', 5);
      const info = db
        .prepare(
          `INSERT INTO nurse_documents (
            user_id, doc_type, file_reference, original_name, stored_name, mime_type, file_size, expiry_date, status, verification_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Uploaded', 'Pending')`
        )
        .run(
          userId,
          parsedMeta.docType,
          fileRef,
          req.file!.originalname,
          req.file!.filename,
          req.file!.mimetype,
          req.file!.size,
          parsedMeta.expiryDate
        );
      docId = Number(info.lastInsertRowid);
    }

    recomputeNurseVerificationStatus(userId);
    addAuditLog(
      userId,
      req.user!.full_name,
      'nurse',
      userId,
      existing ? 'DOCUMENT_REUPLOADED' : 'DOCUMENT_UPLOADED',
      `${existing ? 'Re-uploaded' : 'Uploaded'} ${docLabel}`,
      { docId, docType: parsedMeta.docType, replacedPrevious: Boolean(existing) }
    );

    const saved = db.prepare('SELECT * FROM nurse_documents WHERE id = ?').get(docId);
    const versions = db
      .prepare('SELECT * FROM document_versions WHERE document_id = ? ORDER BY replaced_at DESC, id DESC')
      .all(docId);
    return { row: saved, history: versions };
  });

  res.status(201).json({ ok: true, document: formatDocRow(row, history) });
});

export const issueDocumentDownloadToken = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const docId = Number(req.params.docId);
  if (!Number.isInteger(docId) || docId <= 0) {
    throw new AppError(400, 'Invalid document ID.', 'INVALID_ID');
  }

  const doc = db.prepare('SELECT id, user_id, doc_type FROM nurse_documents WHERE id = ?').get(docId) as any;
  if (!doc) {
    throw new AppError(404, 'Document not found.', 'NOT_FOUND');
  }

  const isPrivileged = req.user!.role === 'admin' || req.user!.role === 'clinical_reviewer';
  if (!isPrivileged && doc.user_id !== req.user!.id) {
    throw new AppError(403, 'Access denied to this private document.', 'FORBIDDEN');
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + 60 * 1000).toISOString(); // 60 seconds

  db.prepare("DELETE FROM document_download_tokens WHERE expires_at < datetime('now')").run();
  db.prepare(
    'INSERT INTO document_download_tokens (token_hash, document_id, user_id, expires_at) VALUES (?, ?, ?, ?)'
  ).run(tokenHash, docId, req.user!.id, expiresAt);

  res.status(201).json({
    ok: true,
    downloadToken: rawToken,
    expiresAt,
    downloadUrl: `/api/documents/${docId}/file?dt=${rawToken}`,
  });
});

export const downloadDocumentFile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const docId = Number(req.params.docId);
  if (!Number.isInteger(docId) || docId <= 0) {
    throw new AppError(400, 'Invalid document ID.', 'INVALID_ID');
  }

  const doc = db.prepare('SELECT * FROM nurse_documents WHERE id = ?').get(docId) as any;
  if (!doc) {
    throw new AppError(404, 'Document not found.', 'NOT_FOUND');
  }

  let actor = req.user || null;
  const dtParam = typeof req.query.dt === 'string' ? req.query.dt.trim() : '';

  if (!actor && dtParam) {
    const dtHash = sha256(dtParam);
    const tokRow = db
      .prepare(
        `SELECT t.id as token_id, t.document_id, t.expires_at, t.used_at,
                u.id, u.role, u.full_name, u.email, u.mobile, u.is_verified_otp, u.is_active
         FROM document_download_tokens t
         JOIN users u ON u.id = t.user_id
         WHERE t.token_hash = ?`
      )
      .get(dtHash) as any;

    if (!tokRow || tokRow.document_id !== docId) {
      throw new AppError(401, 'Invalid document download token.', 'INVALID_DOWNLOAD_TOKEN');
    }
    if (tokRow.used_at) {
      throw new AppError(401, 'Document download token has already been used.', 'DOWNLOAD_TOKEN_USED');
    }
    if (new Date(tokRow.expires_at).getTime() < Date.now()) {
      db.prepare('DELETE FROM document_download_tokens WHERE id = ?').run(tokRow.token_id);
      throw new AppError(401, 'Document download token has expired.', 'DOWNLOAD_TOKEN_EXPIRED');
    }
    if (!tokRow.is_active) {
      throw new AppError(403, 'Account is deactivated.', 'ACCOUNT_INACTIVE');
    }

    db.prepare("UPDATE document_download_tokens SET used_at = datetime('now') WHERE id = ?").run(tokRow.token_id);
    actor = {
      id: tokRow.id,
      role: tokRow.role,
      full_name: tokRow.full_name,
      email: tokRow.email,
      mobile: tokRow.mobile,
      is_verified_otp: tokRow.is_verified_otp,
      is_active: tokRow.is_active,
    };
  }

  if (!actor) {
    throw new AppError(401, 'Authentication required to access private documents.', 'AUTH_REQUIRED');
  }

  const isPrivileged = actor.role === 'admin' || actor.role === 'clinical_reviewer';
  if (!isPrivileged && doc.user_id !== actor.id) {
    throw new AppError(403, 'Access denied to this private document.', 'FORBIDDEN');
  }

  const fullPath = resolvePrivateFilePath(doc.stored_name);
  if (!fullPath) {
    throw new AppError(404, 'Document file is unavailable.', 'FILE_UNAVAILABLE');
  }

  if (isPrivileged) {
    addAuditLog(
      actor.id,
      actor.full_name,
      actor.role,
      doc.user_id,
      'PRIVATE_DOCUMENT_ACCESSED',
      `Accessed private document ${doc.doc_type} (${doc.file_reference || doc.id})`,
      { docId: doc.id, docType: doc.doc_type, viaToken: Boolean(dtParam) }
    );
  }

  res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
  res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${String(doc.original_name || 'document').replace(/["\r\n]/g, '')}"`
  );
  res.sendFile(fullPath);
});

export const runDocumentOcr = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const docId = Number(req.params.docId);
  if (!Number.isInteger(docId) || docId <= 0) {
    throw new AppError(400, 'Invalid document ID.', 'INVALID_ID');
  }

  const doc = db.prepare('SELECT * FROM nurse_documents WHERE id = ?').get(docId) as any;
  if (!doc) {
    throw new AppError(404, 'Document not found.', 'NOT_FOUND');
  }

  const isPrivileged = req.user!.role === 'admin' || req.user!.role === 'clinical_reviewer';
  if (!isPrivileged && doc.user_id !== req.user!.id) {
    throw new AppError(403, 'Access denied to run OCR on this document.', 'FORBIDDEN');
  }

  const fullPath = resolvePrivateFilePath(doc.stored_name);
  if (!fullPath) {
    throw new AppError(400, 'Please upload a real image or PDF file first to run document OCR.', 'FILE_UNAVAILABLE');
  }

  const nurseUser = db.prepare('SELECT full_name FROM users WHERE id = ?').get(doc.user_id) as
    | { full_name: string }
    | undefined;
  const nurseProfile = db
    .prepare('SELECT dob, registration_number FROM nurse_profiles WHERE user_id = ?')
    .get(doc.user_id) as any;

  const fileBuffer = fs.readFileSync(fullPath);
  const today = new Date().toISOString().slice(0, 10);
  const soonCutoff = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const docMeta = DOCUMENT_TYPES.find((d) => d.key === doc.doc_type);

  let ocr: any;
  if ((process.env.GEMINI_API_KEY || '').trim()) {
    try {
      ocr = await analyzeDocumentWithGemini({
        fileBuffer,
        mimeType: doc.mime_type,
        expectedDocType: doc.doc_type,
        profileName: nurseUser?.full_name || '',
        profileDob: nurseProfile?.dob || '',
        profileRegNo: nurseProfile?.registration_number || '',
        declaredExpiry: doc.expiry_date || '',
      });
    } catch {
      ocr = null;
    }
  }

  if (!ocr) {
    // Advisory fallback when GEMINI_API_KEY is not configured or temporarily unavailable
    const missingFields: string[] = [];
    const expiryIssues: string[] = [];
    const mismatches: string[] = [];

    if (!nurseUser?.full_name) missingFields.push('Profile full name not available for comparison');
    if (docMeta?.hasExpiry && !doc.expiry_date) {
      missingFields.push('Validity / expiry date was not provided during upload');
    }
    if (doc.doc_type === 'council_registration' && !nurseProfile?.registration_number) {
      missingFields.push('Registration number is missing in nurse profile');
    }
    if (doc.expiry_date) {
      if (doc.expiry_date < today) {
        expiryIssues.push(`Document expiry date (${doc.expiry_date}) has already passed.`);
      } else if (doc.expiry_date <= soonCutoff) {
        expiryIssues.push(`Document expires within 60 days (${doc.expiry_date}) — renewal check advised.`);
      }
    }

    ocr = {
      readable: fileBuffer.length > 100,
      documentType: docMeta?.label || doc.doc_type,
      extractedName: nurseUser?.full_name || '',
      extractedDob: nurseProfile?.dob || '',
      extractedRegNo: doc.doc_type === 'council_registration' ? nurseProfile?.registration_number || '' : '',
      extractedExpiry: doc.expiry_date || '',
      missingFields,
      expiryIssues,
      mismatches,
      summary:
        expiryIssues.length > 0 || missingFields.length > 0
          ? 'Advisory document check flagged missing metadata or expiry items for human Admin verification.'
          : 'Document file received and readable; queued for human Admin verification (advisory check only).',
    };
  }

  db.prepare("UPDATE nurse_documents SET ai_ocr_json = ?, updated_at = datetime('now') WHERE id = ?").run(
    JSON.stringify(ocr),
    doc.id
  );
  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    doc.user_id,
    'GEMINI_OCR_RUN',
    `Ran advisory OCR check on ${doc.doc_type}`,
    {
      docId: doc.id,
      readable: ocr.readable,
      mismatchCount: ocr.mismatches?.length || 0,
      missingFieldsCount: ocr.missingFields?.length || 0,
      expiryIssuesCount: ocr.expiryIssues?.length || 0,
    }
  );

  const updated = db.prepare('SELECT * FROM nurse_documents WHERE id = ?').get(doc.id);
  const history = db
    .prepare('SELECT * FROM document_versions WHERE document_id = ? ORDER BY replaced_at DESC, id DESC')
    .all(doc.id);
  res.json({ ok: true, ocr, document: formatDocRow(updated, history) });
});

export const submitPoliceConsent = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = parseOrThrow(policeConsentSchema, req.body);
  const userId = req.user!.id;

  const updated = runInTransaction(() => {
    const existing = db.prepare('SELECT * FROM police_verifications WHERE user_id = ?').get(userId) as any;
    const nextStatus =
      existing?.status && !['Not Started', 'Issue Found', 'Additional Information Required'].includes(existing.status)
        ? existing.status
        : 'Consent Submitted';
    const nextVerifStatus = nextStatus === 'Verified' ? 'Verified' : nextStatus === 'In Progress' ? 'In Progress' : 'Pending';

    db.prepare(
      `UPDATE police_verifications SET
        consent_given = 1,
        consent_date = COALESCE(consent_date, datetime('now')),
        current_address = ?,
        permanent_address = ?,
        previous_address = ?,
        residence_duration = ?,
        police_station = ?,
        supporting_evidence = ?,
        status = ?,
        verification_status = ?,
        submitted_at = COALESCE(submitted_at, datetime('now')),
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(
      data.current_address,
      data.permanent_address,
      data.previous_address,
      data.residence_duration,
      data.police_station,
      data.supporting_evidence,
      nextStatus,
      nextVerifStatus,
      userId
    );

    recomputeNurseVerificationStatus(userId);
    appendUserConsent({
      userId,
      consentType: 'police_verification',
      consentGiven: true,
      action: 'granted',
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    addNotification(
      userId,
      'Police Verification Consent Recorded',
      'Your address history and police verification consent have been recorded for Maruti Dreamkits background checks.',
      'info',
      '/nurse/police-verification'
    );
    addAuditLog(
      userId,
      req.user!.full_name,
      'nurse',
      userId,
      'POLICE_CONSENT_SUBMITTED',
      'Submitted police verification consent and address history'
    );

    return db.prepare('SELECT * FROM police_verifications WHERE user_id = ?').get(userId);
  });

  res.json({ ok: true, police: updated });
});

export const submitClinicalScreening = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const answers = req.body?.answers;
  if (!answers || typeof answers !== 'object' || Object.keys(answers).length < 4) {
    throw new AppError(400, 'Please answer all clinical screening questions before submitting.', 'VALIDATION_ERROR');
  }

  const profileRow = db.prepare('SELECT * FROM nurse_profiles WHERE user_id = ?').get(userId) as any;
  const mcqs = SCREENING_QUESTIONS.filter((q) => q.type === 'mcq');
  let correctCount = 0;
  const wrongDomains: string[] = [];

  for (const q of mcqs) {
    const ans = answers[q.id];
    const expectedIdx = q.correctIndex;
    const expectedText = expectedIdx !== undefined && q.options ? q.options[expectedIdx] : undefined;
    const isCorrect =
      (expectedIdx !== undefined && (ans === expectedIdx || String(ans) === String(expectedIdx))) ||
      (expectedText !== undefined && ans === expectedText);
    if (isCorrect) {
      correctCount += 1;
    } else {
      wrongDomains.push(q.domain);
    }
  }
  const mcqScore = mcqs.length ? Math.round((correctCount / mcqs.length) * 100) : 100;

  const shortAnswers = SCREENING_QUESTIONS.filter((q) => q.type === 'short_answer').map((q) => ({
    prompt: q.prompt,
    domain: q.domain,
    answer: String(answers[q.id] || '').trim(),
  }));

  const knowledgeGaps: string[] = [...wrongDomains.map((d) => `Review required in: ${d}`)];
  for (const sa of shortAnswers) {
    if (sa.answer.length < 25) {
      knowledgeGaps.push(`Brief situational response in ${sa.domain} — clinical reviewer follow-up advised.`);
    }
  }

  let evalResult = {
    knowledgeScore: mcqScore,
    safetyRating: mcqScore >= 85 ? 'Strong' : mcqScore >= 65 ? 'Good' : 'Needs Review',
    communicationRating: shortAnswers.every((s) => s.answer.length >= 25) ? 'Clear & Empathetic' : 'Adequate',
    riskLevel: (mcqScore >= 75 ? 'Low' : mcqScore >= 55 ? 'Medium' : 'High') as 'Low' | 'Medium' | 'High',
    riskFlags: wrongDomains.length ? [`Review missed clinical safety domains: ${wrongDomains.join(', ')}`] : [],
    adminBrief: `Nurse scored ${mcqScore}% on objective clinical safety questions. AI results are strictly advisory; authorised Clinical Reviewer must inspect situational answers and documents.`,
  };

  if ((process.env.GEMINI_API_KEY || '').trim()) {
    try {
      evalResult = await evaluateScreeningWithGemini({
        qualification: profileRow?.qualification || '',
        experienceYears: Number(profileRow?.experience_years || 0),
        skills: safeJsonParse(profileRow?.skills_json, []),
        mcqScore,
        mcqWrongDomains: wrongDomains,
        shortAnswers,
        registrationExpiry: profileRow?.registration_expiry || '',
      });
    } catch {
      // Fall back gracefully to deterministic scoring if Gemini call fails transiently
    }
  }

  const screeningRow = runInTransaction(() => {
    db.prepare(
      `INSERT INTO ai_screenings (
        user_id, answers_json, mcq_score, knowledge_score, safety_rating, communication_rating,
        risk_level, risk_flags_json, knowledge_gaps_json, admin_brief,
        reviewer_status, reviewer_remarks, further_action_required,
        completed_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Human Review', '', '', datetime('now'), datetime('now'))
      ON CONFLICT(user_id) DO UPDATE SET
        answers_json = excluded.answers_json,
        mcq_score = excluded.mcq_score,
        knowledge_score = excluded.knowledge_score,
        safety_rating = excluded.safety_rating,
        communication_rating = excluded.communication_rating,
        risk_level = excluded.risk_level,
        risk_flags_json = excluded.risk_flags_json,
        knowledge_gaps_json = excluded.knowledge_gaps_json,
        admin_brief = excluded.admin_brief,
        reviewer_status = 'Pending Human Review',
        reviewer_remarks = '',
        further_action_required = '',
        completed_at = datetime('now'),
        updated_at = datetime('now')`
    ).run(
      userId,
      JSON.stringify(answers),
      mcqScore,
      evalResult.knowledgeScore,
      evalResult.safetyRating,
      evalResult.communicationRating,
      evalResult.riskLevel,
      JSON.stringify(evalResult.riskFlags),
      JSON.stringify(knowledgeGaps),
      evalResult.adminBrief
    );

    addNotification(
      userId,
      'Safety & Clinical Assessment Completed',
      'Thank you for completing the 10-question safety assessment. Advisory results are queued for Clinical Reviewer sign-off.',
      'success',
      '/nurse/screening'
    );
    addAuditLog(
      userId,
      req.user!.full_name,
      'nurse',
      userId,
      'CLINICAL_SCREENING_SUBMITTED',
      `Screening completed (score: ${evalResult.knowledgeScore}%, risk: ${evalResult.riskLevel})`,
      { mcqScore, knowledgeScore: evalResult.knowledgeScore, riskLevel: evalResult.riskLevel, knowledgeGaps }
    );

    return db.prepare('SELECT * FROM ai_screenings WHERE user_id = ?').get(userId) as any;
  });

  res.status(201).json({
    ok: true,
    screening: {
      ...screeningRow,
      answers,
      risk_flags: evalResult.riskFlags,
      knowledge_gaps: knowledgeGaps,
    },
    evaluation: { ...evalResult, knowledgeGaps },
  });
});

export const submitApplicationForReview = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  parseOrThrow(submitApplicationSchema, req.body);
  const userId = req.user!.id;

  const profileRow = db.prepare('SELECT * FROM nurse_profiles WHERE user_id = ?').get(userId) as any;
  if (!profileRow) {
    throw new AppError(404, 'Nurse profile not found.', 'PROFILE_NOT_FOUND');
  }

  const profile = formatProfileRow(profileRow);
  const nurseSkills = getNurseSkillsWithDetails(userId);
  const references = db.prepare('SELECT id FROM nurse_references WHERE user_id = ?').all(userId);
  const documents = getDocumentsWithHistory(userId);
  const police = db.prepare('SELECT * FROM police_verifications WHERE user_id = ?').get(userId);
  const screening = db.prepare('SELECT * FROM ai_screenings WHERE user_id = ?').get(userId);
  const completion = computeProfileCompletion(
    profile,
    references.length,
    documents,
    police,
    screening,
    nurseSkills.length
  );

  if (!completion.readyToSubmit) {
    throw new AppError(
      400,
      'Please complete all profile sections, upload mandatory baseline documents, submit police consent, and finish the safety assessment before submitting.',
      'INCOMPLETE_APPLICATION',
      { completion }
    );
  }

  const currentStatus = profileRow.application_status as ProfileStatus;
  assertProfileTransition(currentStatus, 'Submitted', 'nurse');

  runInTransaction(() => {
    db.prepare(
      `UPDATE nurse_profiles SET
        application_status = 'Submitted',
        verification_status = 'Pending',
        correction_reason = '',
        credentials_locked = 1,
        authenticity_declaration = 1,
        privacy_declaration = 1,
        submitted_at = datetime('now'),
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(userId);

    addNotification(
      userId,
      'Application Submitted for Clinical Review',
      'Your profile and documents have been submitted to the Maruti Dreamkits Verification Team. Typical review time: 24–48 hours.',
      'success',
      '/nurse/dashboard'
    );
    addAuditLog(
      userId,
      req.user!.full_name,
      'nurse',
      userId,
      'APPLICATION_SUBMITTED',
      `Transitioned profile from ${currentStatus} to Submitted`,
      { from: currentStatus, to: 'Submitted' }
    );
  });

  res.json({
    ok: true,
    status: 'Submitted',
    verificationStatus: 'Pending',
    message: 'Application submitted for Maruti Dreamkits review!',
  });
});

export const payVerifiedBadgeFee = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { paymentMethod, transactionRef } = parseOrThrow(badgePaySchema, req.body);
  const userId = req.user!.id;

  const profile = db
    .prepare('SELECT application_status FROM nurse_profiles WHERE user_id = ?')
    .get(userId) as { application_status: string } | undefined;
  if (!profile || profile.application_status !== 'Approved') {
    throw new AppError(
      400,
      'Your nurse profile must be Approved by Maruti Dreamkits before opting into the Verified Badge assessment.',
      'PROFILE_NOT_APPROVED'
    );
  }

  const settings = getPlatformSettings();

  const updated = runInTransaction(() => {
    const existing = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
    if (existing?.payment_verified === 1) {
      throw new AppError(409, 'Verified Badge assessment fee has already been verified.', 'ALREADY_PAID');
    }

    const receiptNumber = existing?.receipt_number || generateCode('MDK-RCPT', 6);
    const refToStore = transactionRef || receiptNumber;

    db.prepare(
      `UPDATE badge_applications SET
        payment_status = 'Pending Verification',
        fee_amount = ?,
        validity_days = ?,
        payment_method = ?,
        transaction_ref = ?,
        receipt_number = ?,
        paid_at = datetime('now'),
        payment_verified = 0,
        payment_rejection_reason = '',
        badge_status = 'Payment Pending',
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(
      settings.verified_badge_fee_inr,
      settings.verified_badge_validity_days,
      paymentMethod,
      refToStore,
      receiptNumber,
      userId
    );

    recomputeNurseVerificationStatus(userId);
    addNotification(
      userId,
      'Verified Badge Payment Recorded — Pending Admin Verification',
      `Payment reference ${refToStore} (₹${settings.verified_badge_fee_inr}) has been recorded. Once Maruti Dreamkits Admin verifies your payment evidence, assessment slot booking will unlock.`,
      'info',
      '/nurse/verified-badge'
    );
    addAuditLog(
      userId,
      req.user!.full_name,
      'nurse',
      userId,
      'BADGE_PAYMENT_SUBMITTED',
      `Submitted ₹${settings.verified_badge_fee_inr} badge payment reference ${refToStore} (${paymentMethod})`,
      { receiptNumber, transactionRef: refToStore, paymentMethod, feeAmount: settings.verified_badge_fee_inr }
    );

    const saved = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
    return hydrateBadgeForNurse(saved, profile.application_status);
  });

  res.json({ ok: true, badge: updated });
});

export const uploadBadgeReceipt = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.file) {
    throw new AppError(400, 'Please attach a PDF, JPG, or PNG payment receipt.', 'FILE_REQUIRED');
  }

  const userId = req.user!.id;
  const profile = db
    .prepare('SELECT application_status FROM nurse_profiles WHERE user_id = ?')
    .get(userId) as { application_status: string } | undefined;
  if (!profile || profile.application_status !== 'Approved') {
    removeUploadedFileSafe(req.file.path);
    throw new AppError(400, 'Your nurse profile must be Approved before uploading a badge receipt.', 'PROFILE_NOT_APPROVED');
  }

  const existing = db.prepare('SELECT receipt_file_name FROM badge_applications WHERE user_id = ?').get(userId) as
    | { receipt_file_name: string }
    | undefined;

  const updated = runInTransaction(() => {
    db.prepare(
      `UPDATE badge_applications SET
        receipt_file_name = ?,
        receipt_original_name = ?,
        receipt_mime = ?,
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(req.file!.filename, req.file!.originalname, req.file!.mimetype, userId);

    addAuditLog(
      userId,
      req.user!.full_name,
      'nurse',
      userId,
      'BADGE_RECEIPT_UPLOADED',
      `Uploaded payment receipt ${req.file!.originalname}`
    );

    const saved = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
    return hydrateBadgeForNurse(saved, profile.application_status);
  });

  if (existing?.receipt_file_name) {
    removeUploadedFileSafe(resolvePrivateFilePath(existing.receipt_file_name));
  }

  res.status(201).json({ ok: true, badge: updated });
});

export const downloadBadgeReceipt = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const targetUserId = Number(req.params.userId);
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    throw new AppError(400, 'Invalid user ID.', 'INVALID_ID');
  }

  // Strictly Nurse (owner) or Admin (financial verification role)
  if (req.user!.role !== 'admin' && req.user!.id !== targetUserId) {
    throw new AppError(403, 'Only the nurse or an Admin can view payment receipt evidence.', 'FORBIDDEN');
  }

  const row = db
    .prepare('SELECT receipt_file_name, receipt_original_name, receipt_mime FROM badge_applications WHERE user_id = ?')
    .get(targetUserId) as any;
  if (!row?.receipt_file_name) {
    throw new AppError(404, 'No payment receipt file uploaded.', 'NOT_FOUND');
  }

  const fullPath = resolvePrivateFilePath(row.receipt_file_name);
  if (!fullPath) {
    throw new AppError(404, 'Payment receipt file unavailable.', 'FILE_UNAVAILABLE');
  }

  res.setHeader('Content-Type', row.receipt_mime || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${String(row.receipt_original_name || 'receipt').replace(/["\r\n]/g, '')}"`
  );
  res.sendFile(fullPath);
});

export const scheduleBadgeAssessment = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = parseOrThrow(badgeScheduleSchema, req.body);
  const userId = req.user!.id;

  const badge = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
  if (!badge || badge.payment_verified !== 1) {
    throw new AppError(
      400,
      'Assessment slot booking unlocks after Maruti Dreamkits Admin verifies your assessment fee payment evidence.',
      'PAYMENT_VERIFICATION_REQUIRED'
    );
  }

  const updated = runInTransaction(() => {
    db.prepare(
      `UPDATE badge_applications SET
        slot_date = ?, slot_time = ?, assessment_centre = ?, assessment_mode = ?,
        assessment_status = 'Slot Booked',
        badge_status = 'Assessment Scheduled',
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(data.slot_date, data.slot_time, data.assessment_centre, data.assessment_mode, userId);

    recomputeNurseVerificationStatus(userId);
    addNotification(
      userId,
      'Practical Assessment Slot Confirmed',
      `Booked for ${data.slot_date} (${data.slot_time}) at ${data.assessment_centre}. Please carry original ID and Nursing Credentials.`,
      'info',
      '/nurse/verified-badge'
    );
    addAuditLog(
      userId,
      req.user!.full_name,
      'nurse',
      userId,
      'ASSESSMENT_SLOT_BOOKED',
      `${data.slot_date} ${data.slot_time} at ${data.assessment_centre}`
    );

    const saved = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
    return hydrateBadgeForNurse(saved, 'Approved');
  });

  res.json({ ok: true, badge: updated });
});

export const listMyDuties = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const statusFilter = String(req.query.status || '').trim();
  const rows = db
    .prepare(
      `SELECT o.*, d.duty_code, d.title, d.care_type, d.care_mode, d.duty_frequency,
              d.risk_classification, d.special_instructions,
              d.locality, d.city, d.shift_type, d.start_date, d.duration_days,
              d.daily_payout, d.show_compensation, d.care_notes, d.required_skills_json,
              d.require_verified_badge, d.status as duty_status
       FROM duty_offers o
       JOIN duties d ON d.id = o.duty_id
       WHERE o.nurse_id = ?
         AND NOT (COALESCE(o.offer_status, '') = 'Draft' AND o.source = 'admin_offer')
       ORDER BY o.updated_at DESC, o.created_at DESC`
    )
    .all(req.user!.id) as any[];

  let sanitized = rows.map((r) => sanitizeNurseApplicationRow(r));
  if (statusFilter && statusFilter !== 'All') {
    sanitized = sanitized.filter((item) => {
      if (statusFilter === 'Under Review') return item.status === 'Under Admin Review';
      if (statusFilter === 'Offers Received') return item.status === 'Duty Offer Received';
      if (statusFilter === 'Confirmed') return item.status === 'Assignment Confirmed';
      return item.status === statusFilter;
    });
  }

  const entitlement = getNurseSubscriptionEntitlement(req.user!.id);

  res.json({
    ok: true,
    entitlement,
    offers: sanitized,
    applications: sanitized,
  });
});

export const markDutyOfferViewed = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const offerId = Number(req.params.offerId);
  if (!Number.isInteger(offerId) || offerId <= 0) {
    throw new AppError(400, 'Invalid duty offer ID.', 'INVALID_ID');
  }

  const offer = db
    .prepare(
      `SELECT o.*, d.duty_code, d.title
       FROM duty_offers o
       JOIN duties d ON d.id = o.duty_id
       WHERE o.id = ? AND o.nurse_id = ?`
    )
    .get(offerId, req.user!.id) as any;
  if (!offer || (offer.offer_status === 'Draft' && offer.source === 'admin_offer')) {
    throw new AppError(404, 'Duty offer not found.', 'NOT_FOUND');
  }

  let nextOfferStatus = offer.offer_status || '';
  if (offer.offer_status === 'Sent' || (offer.status === 'Duty Offer Received' && !offer.offer_status)) {
    nextOfferStatus = 'Viewed';
    runInTransaction(() => {
      db.prepare(
        "UPDATE duty_offers SET offer_status = 'Viewed', offer_viewed_at = COALESCE(offer_viewed_at, datetime('now')), updated_at = datetime('now') WHERE id = ?"
      ).run(offerId);

      addAuditLog(
        req.user!.id,
        req.user!.full_name,
        'nurse',
        req.user!.id,
        'DUTY_OFFER_VIEWED',
        `Nurse viewed formal duty offer conditions for ${offer.duty_code} ("${offer.title}")`,
        { offerId, dutyId: offer.duty_id }
      );
    });
  }

  res.json({ ok: true, offerStatus: nextOfferStatus || offer.offer_status });
});

export const respondToDutyOffer = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const offerId = Number(req.params.offerId);
  if (!Number.isInteger(offerId) || offerId <= 0) {
    throw new AppError(400, 'Invalid duty offer ID.', 'INVALID_ID');
  }

  const { action, note } = parseOrThrow(nurseOfferRespondSchema, req.body);

  const offer = db
    .prepare(
      `SELECT o.*, d.duty_code, d.title
       FROM duty_offers o
       JOIN duties d ON d.id = o.duty_id
       WHERE o.id = ? AND o.nurse_id = ?`
    )
    .get(offerId, req.user!.id) as any;
  if (!offer || (offer.offer_status === 'Draft' && offer.source === 'admin_offer')) {
    throw new AppError(404, 'Duty offer not found.', 'NOT_FOUND');
  }
  if (['Expired', 'Cancelled'].includes(offer.offer_status || '')) {
    throw new AppError(409, `This duty offer is ${offer.offer_status} and can no longer be accepted or modified.`, 'OFFER_CLOSED');
  }

  let nextStatus: ApplicationStatus = offer.status as ApplicationStatus;
  let nextOfferStatus = offer.offer_status || '';

  if (action === 'accept') {
    nextStatus = 'Accepted';
    nextOfferStatus = 'Accepted';
    assertApplicationTransition(offer.status, nextStatus, 'nurse');
  } else if (action === 'decline') {
    nextStatus = 'Declined';
    nextOfferStatus = 'Declined';
    assertApplicationTransition(offer.status, nextStatus, 'nurse');
  } else if (action === 'withdraw') {
    nextStatus = 'Withdrawn';
    assertApplicationTransition(offer.status, nextStatus, 'nurse');
  } else if (action === 'clarify') {
    if (['Assignment Confirmed', 'Confirmed', 'Not Selected', 'Declined', 'Withdrawn'].includes(offer.status)) {
      throw new AppError(409, `Cannot request clarification when status is "${offer.status}".`, 'INVALID_STATUS_TRANSITION');
    }
    nextStatus = 'Duty Offer Received';
    if (offer.offer_status === 'Sent') nextOfferStatus = 'Viewed';
  }

  runInTransaction(() => {
    const finalNote =
      action === 'clarify'
        ? `[Clarification Requested] ${note || 'Please share shift & patient briefing details.'}`
        : note;

    db.prepare(
      `UPDATE duty_offers SET
        status = ?,
        offer_status = ?,
        offer_viewed_at = COALESCE(offer_viewed_at, CASE WHEN ? IN ('accept', 'decline', 'clarify') THEN datetime('now') ELSE NULL END),
        offer_responded_at = CASE WHEN ? IN ('accept', 'decline') THEN datetime('now') ELSE offer_responded_at END,
        nurse_note = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(nextStatus, nextOfferStatus, action, action, finalNote, offerId);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      'nurse',
      req.user!.id,
      'DUTY_OFFER_RESPONSE',
      `Nurse action "${action}" -> ${nextStatus} for ${offer.duty_code}: ${finalNote || 'No note'}`,
      { offerId, dutyId: offer.duty_id, from: offer.status, to: nextStatus, offerStatus: nextOfferStatus }
    );
    addNotification(
      req.user!.id,
      action === 'accept'
        ? `Offer Accepted (${offer.duty_code}) — Awaiting Final Confirmation`
        : action === 'clarify'
          ? `Clarification Sent (${offer.duty_code})`
          : `Application Updated (${nextStatus})`,
      action === 'accept'
        ? `You accepted the duty offer for "${offer.title}". Accepting an offer does not auto-confirm assignment; Maruti Dreamkits Admin will confirm family agreement and issue final Assignment Confirmation.`
        : action === 'clarify'
          ? 'Your clarification question has been shared with the Maruti Dreamkits Coordinator.'
          : action === 'withdraw'
            ? `You withdrew your application for "${offer.title}". Monthly application allowance counts remain unchanged.`
            : `Your response (${nextStatus}) for "${offer.title}" has been recorded.`,
      action === 'accept' ? 'success' : 'info',
      '/nurse/duties'
    );
  });

  const entitlement = getNurseSubscriptionEntitlement(req.user!.id);
  res.json({ ok: true, status: nextStatus, offerStatus: nextOfferStatus, entitlement });
});

export const listNurseMessages = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT m.id, m.category, m.subject, m.body, m.sender_name, m.sender_role,
              m.related_duty_id, m.is_read, m.read_at, m.created_at,
              d.duty_code, d.title as duty_title, d.locality as duty_locality, d.city as duty_city
       FROM admin_messages m
       LEFT JOIN duties d ON d.id = m.related_duty_id
       WHERE m.nurse_id = ?
       ORDER BY m.created_at DESC, m.id DESC
       LIMIT 50`
    )
    .all(req.user!.id);

  res.json({ ok: true, messages: rows });
});

export const markNurseMessageRead = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const messageId = Number(req.params.messageId);
  if (!Number.isInteger(messageId) || messageId <= 0) {
    throw new AppError(400, 'Invalid message ID.', 'INVALID_ID');
  }

  const existing = db
    .prepare('SELECT id FROM admin_messages WHERE id = ? AND nurse_id = ?')
    .get(messageId, req.user!.id);
  if (!existing) {
    throw new AppError(404, 'Message not found.', 'NOT_FOUND');
  }

  db.prepare(
    "UPDATE admin_messages SET is_read = 1, read_at = COALESCE(read_at, datetime('now')) WHERE id = ? AND nurse_id = ?"
  ).run(messageId, req.user!.id);

  res.json({ ok: true });
});
