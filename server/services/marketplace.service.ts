import { BUSINESS_TIMEZONE, type SubscriptionPlanCode } from '../config/constants';
import { db } from '../db/connection';
import { AppError } from '../utils/errors';
import { haversineKm, safeJsonParse } from '../utils/helpers';
import { addAuditLog, addNotification } from './audit.service';
import { getNurseSkillsWithDetails, getVerificationRules } from './settings.service';

export interface SubscriptionPlanRecord {
  code: SubscriptionPlanCode;
  name: string;
  monthly_price_inr: number;
  monthly_application_limit: number; // -1 means unlimited
  expanded_opportunity_access: number;
  priority_alerts: number;
  description: string;
  features: string[];
  is_active: number;
  updated_at: string;
}

export interface NurseEntitlement {
  assignedPlanCode: SubscriptionPlanCode;
  effectivePlanCode: SubscriptionPlanCode;
  planName: string;
  subscriptionStatus: 'Active' | 'Expired' | 'Paused';
  isExpiredFallback: boolean;
  expiresAt: string | null;
  monthlyPriceInr: number;
  monthlyLimit: number; // -1 means unlimited
  usedThisMonth: number;
  remainingThisMonth: number | null; // null when unlimited
  currentMonthIst: string;
  resetsOnIst: string;
  resetsOnLabel: string;
  canApply: boolean;
  expandedOpportunityAccess: boolean;
  priorityAlerts: boolean;
  features: string[];
}

export interface NurseEligibilityContext {
  userId: number;
  isActive: boolean;
  applicationStatus: string;
  verificationStatus: string;
  qualification: string;
  experienceYears: number;
  registrationNumber: string;
  city: string;
  lat: number | null;
  lng: number | null;
  travelRadiusKm: number;
  availabilityType: string;
  badgeStatus: string;
  policeStatus: string;
  hasCouncilDoc: boolean;
  hasExperienceOrCertDoc: boolean;
  skillsMap: Map<
    string,
    {
      skill_id: string;
      assessment_status: string;
      supporting_evidence: string;
      experience_duration: string;
    }
  >;
}

export interface EligibilityEvaluation {
  eligible: boolean;
  reasons: string[];
  matchedSkills: string[];
  distanceKm: number | null;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getCurrentIstMonth(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value || String(now.getUTCFullYear());
  const month = parts.find((p) => p.type === 'month')?.value || String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getCurrentIstDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value || String(now.getUTCFullYear());
  const month = parts.find((p) => p.type === 'month')?.value || String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = parts.find((p) => p.type === 'day')?.value || String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getNextIstMonthResetInfo(now = new Date()): { isoDate: string; label: string } {
  const currentMonth = getCurrentIstMonth(now);
  const [yStr, mStr] = currentMonth.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const isoDate = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
  const label = `1 ${MONTH_NAMES[nextMonth - 1]} ${nextYear} (IST)`;
  return { isoDate, label };
}

export function getQualificationRank(qual: string | null | undefined): number {
  const q = String(qual || '')
    .trim()
    .toLowerCase();
  if (!q || q === 'any' || q === 'none') return 0;
  if (q.includes('m.sc') || q.includes('msc')) return 5;
  if (q.includes('b.sc') || q.includes('bsc') || q.includes('post basic')) return 4;
  if (q.includes('gnm')) return 3;
  if (q.includes('anm')) return 2;
  if (q.includes('gda') || q.includes('caretaker') || q.includes('assistant') || q.includes('diploma')) return 1;
  return 1;
}

export function getMinimumRequiredQualificationRank(minQualText: string | null | undefined): number {
  const q = String(minQualText || '')
    .trim()
    .toLowerCase();
  if (!q || q === 'any') return 0;
  // Support expressions like "ANM / GNM / B.Sc." or "GNM / B.Sc." by taking the lowest listed acceptable tier
  const parts = q.split('/').map((s) => s.trim());
  const ranks = parts.map((p) => getQualificationRank(p)).filter((r) => r > 0);
  return ranks.length > 0 ? Math.min(...ranks) : 0;
}

export function getSubscriptionPlans(): SubscriptionPlanRecord[] {
  const rows = db
    .prepare('SELECT * FROM subscription_plans ORDER BY monthly_price_inr ASC, code ASC')
    .all() as any[];

  return rows.map((r) => ({
    code: r.code as SubscriptionPlanCode,
    name: r.name,
    monthly_price_inr: Number(r.monthly_price_inr || 0),
    monthly_application_limit: Number(r.monthly_application_limit ?? 1),
    expanded_opportunity_access: Number(r.expanded_opportunity_access || 0),
    priority_alerts: Number(r.priority_alerts || 0),
    description: r.description || '',
    features: safeJsonParse<string[]>(r.features_json, []),
    is_active: Number(r.is_active ?? 1),
    updated_at: r.updated_at,
  }));
}

export function getNurseSubscriptionEntitlement(userId: number, now = new Date()): NurseEntitlement {
  // Ensure every nurse has a subscription record
  db.prepare(
    "INSERT OR IGNORE INTO nurse_subscriptions (user_id, plan_code, status, notes) VALUES (?, 'free', 'Active', 'Default Nurse Free entitlement')"
  ).run(userId);

  const sub = db
    .prepare('SELECT * FROM nurse_subscriptions WHERE user_id = ?')
    .get(userId) as
    | {
        plan_code: SubscriptionPlanCode;
        status: 'Active' | 'Expired' | 'Paused';
        expires_at: string | null;
      }
    | undefined;

  const todayIst = getCurrentIstDate(now);
  const assignedPlanCode: SubscriptionPlanCode = sub?.plan_code === 'pro' ? 'pro' : 'free';
  const rawStatus = (sub?.status || 'Active') as 'Active' | 'Expired' | 'Paused';
  const isDateExpired = Boolean(sub?.expires_at && sub.expires_at.slice(0, 10) < todayIst);
  const effectiveStatus: 'Active' | 'Expired' | 'Paused' =
    isDateExpired && assignedPlanCode === 'pro' ? 'Expired' : rawStatus;

  // Expiring a Pro subscription reverts to Free entitlements — NEVER terminates active assignments
  const isExpiredFallback = assignedPlanCode === 'pro' && effectiveStatus !== 'Active';
  const effectivePlanCode: SubscriptionPlanCode = isExpiredFallback ? 'free' : assignedPlanCode;

  const plans = getSubscriptionPlans();
  const plan =
    plans.find((p) => p.code === effectivePlanCode) ||
    plans.find((p) => p.code === 'free') || {
      code: 'free' as SubscriptionPlanCode,
      name: 'Nurse Free',
      monthly_price_inr: 0,
      monthly_application_limit: 1,
      expanded_opportunity_access: 0,
      priority_alerts: 0,
      description: '',
      features: [],
      is_active: 1,
      updated_at: '',
    };

  const currentMonthIst = getCurrentIstMonth(now);
  const usedRow = db
    .prepare('SELECT COUNT(*) as c FROM application_quota_events WHERE nurse_id = ? AND month_ist = ?')
    .get(userId, currentMonthIst) as { c: number };
  const usedThisMonth = Number(usedRow?.c || 0);
  const monthlyLimit = Number(plan.monthly_application_limit);
  const remainingThisMonth = monthlyLimit < 0 ? null : Math.max(0, monthlyLimit - usedThisMonth);
  const canApply = monthlyLimit < 0 || usedThisMonth < monthlyLimit;
  const resetInfo = getNextIstMonthResetInfo(now);

  return {
    assignedPlanCode,
    effectivePlanCode,
    planName: plan.name,
    subscriptionStatus: effectiveStatus,
    isExpiredFallback,
    expiresAt: sub?.expires_at || null,
    monthlyPriceInr: plan.monthly_price_inr,
    monthlyLimit,
    usedThisMonth,
    remainingThisMonth,
    currentMonthIst,
    resetsOnIst: resetInfo.isoDate,
    resetsOnLabel: resetInfo.label,
    canApply,
    expandedOpportunityAccess: Boolean(plan.expanded_opportunity_access),
    priorityAlerts: Boolean(plan.priority_alerts),
    features: plan.features,
  };
}

export function loadNurseEligibilityContext(userId: number): NurseEligibilityContext | null {
  const row = db
    .prepare(
      `SELECT u.id, u.is_active,
              p.application_status, p.verification_status, p.qualification, p.experience_years,
              p.registration_number, p.city, p.lat, p.lng, p.travel_radius_km, p.availability_type,
              p.skills_json,
              COALESCE(b.badge_status, 'Not Available') as badge_status,
              COALESCE(pv.status, 'Not Started') as police_status
       FROM users u
       JOIN nurse_profiles p ON p.user_id = u.id
       LEFT JOIN badge_applications b ON b.user_id = u.id
       LEFT JOIN police_verifications pv ON pv.user_id = u.id
       WHERE u.id = ? AND u.role = 'nurse'`
    )
    .get(userId) as any;

  if (!row) return null;

  const structuredSkills = getNurseSkillsWithDetails(userId);
  const skillsMap = new Map<
    string,
    { skill_id: string; assessment_status: string; supporting_evidence: string; experience_duration: string }
  >();

  for (const s of structuredSkills) {
    skillsMap.set(s.skill_id, {
      skill_id: s.skill_id,
      assessment_status: s.assessment_status || 'Self-Declared',
      supporting_evidence: s.supporting_evidence || '',
      experience_duration: s.experience_duration || '',
    });
  }

  // Fallback for any legacy JSON-only skills not yet mirrored
  const legacySkills = safeJsonParse<{ id: string; level?: string }[]>(row.skills_json, []);
  for (const ls of legacySkills) {
    if (ls?.id && !skillsMap.has(ls.id)) {
      skillsMap.set(ls.id, {
        skill_id: ls.id,
        assessment_status: 'Self-Declared',
        supporting_evidence: '',
        experience_duration: '',
      });
    }
  }

  const docs = db
    .prepare("SELECT doc_type, status, verification_status FROM nurse_documents WHERE user_id = ? AND status NOT IN ('Rejected', 'Expired', 'Issue Found')")
    .all(userId) as { doc_type: string; status: string; verification_status: string }[];

  const hasCouncilDoc = docs.some((d) => d.doc_type === 'council_registration');
  const hasExperienceOrCertDoc = docs.some(
    (d) => d.doc_type === 'experience_letter' || d.doc_type === 'nursing_certificate'
  );

  return {
    userId: row.id,
    isActive: row.is_active === 1,
    applicationStatus: row.application_status || 'Draft',
    verificationStatus: row.verification_status || 'Not Started',
    qualification: row.qualification || '',
    experienceYears: Number(row.experience_years || 0),
    registrationNumber: (row.registration_number || '').trim(),
    city: (row.city || '').trim(),
    lat: row.lat !== null && row.lat !== undefined ? Number(row.lat) : null,
    lng: row.lng !== null && row.lng !== undefined ? Number(row.lng) : null,
    travelRadiusKm: Number(row.travel_radius_km || 15),
    availabilityType: (row.availability_type || '').trim(),
    badgeStatus: row.badge_status || 'Not Available',
    policeStatus: row.police_status || 'Not Started',
    hasCouncilDoc,
    hasExperienceOrCertDoc,
    skillsMap,
  };
}

export function buildVerificationRulesMap() {
  const rules = getVerificationRules();
  const byKey = new Map<string, any>();
  for (const r of rules) {
    byKey.set(`${r.entity_type}:${r.entity_key}`, r);
  }
  return byKey;
}

export function evaluateNurseEligibilityForDuty(
  ctx: NurseEligibilityContext,
  duty: any,
  rulesMap: Map<string, any>
): EligibilityEvaluation {
  const reasons: string[] = [];
  const requiredSkills = safeJsonParse<string[]>(duty.required_skills_json, []);
  const matchedSkills: string[] = [];

  // 1. Account active & Approved profile gate
  if (!ctx.isActive) {
    reasons.push('Account is currently inactive or suspended.');
  }
  if (ctx.applicationStatus !== 'Approved') {
    reasons.push(`Profile status must be Approved (current: ${ctx.applicationStatus}).`);
  }
  if (ctx.availabilityType.toLowerCase() === 'not available') {
    reasons.push('Your work preference is currently set to Not Available.');
  }

  // Gather applicable verification rules from duty category and required skills
  const categoryRule = rulesMap.get(`duty_category:${duty.care_type}`);
  const skillRules = requiredSkills.map((sk) => ({ sk, rule: rulesMap.get(`skill:${sk}`) }));

  // 2. Verified Badge requirement
  const badgeRequired =
    Boolean(duty.require_verified_badge) ||
    Boolean(categoryRule?.requires_verified_badge) ||
    skillRules.some((sr) => Boolean(sr.rule?.requires_verified_badge));
  if (badgeRequired && ctx.badgeStatus !== 'Verified') {
    reasons.push('Requires Maruti Dreamkits Verified Badge.');
  }

  // 3. Police verification requirement
  const policeRequired =
    Boolean(duty.require_police_verified) ||
    Boolean(categoryRule?.requires_police_verified) ||
    skillRules.some((sr) => Boolean(sr.rule?.requires_police_verified));
  if (policeRequired && ctx.policeStatus !== 'Verified') {
    reasons.push('Requires Verified Police Clearance.');
  }

  // 4. Nursing Council registration requirement
  const councilRequired =
    Boolean(duty.require_council_registration) ||
    Boolean(categoryRule?.requires_council_registration) ||
    skillRules.some((sr) => Boolean(sr.rule?.requires_council_registration));
  if (councilRequired && !ctx.registrationNumber && !ctx.hasCouncilDoc) {
    reasons.push('Requires valid Nursing Registration number or certificate.');
  }

  // 5. Qualification check (duty + applicable rules)
  const requiredQualRanks = [
    getMinimumRequiredQualificationRank(duty.min_qualification),
    getMinimumRequiredQualificationRank(categoryRule?.min_qualification),
    ...skillRules.map((sr) => getMinimumRequiredQualificationRank(sr.rule?.min_qualification)),
  ];
  const maxRequiredQualRank = Math.max(0, ...requiredQualRanks);
  const nurseQualRank = getQualificationRank(ctx.qualification);
  if (maxRequiredQualRank > 0 && nurseQualRank < maxRequiredQualRank) {
    reasons.push(`Requires higher nursing qualification (${duty.min_qualification || categoryRule?.min_qualification || 'GNM / B.Sc.'}).`);
  }

  // 6. Minimum experience check
  const maxRequiredExp = Math.max(
    Number(duty.min_experience_years || 0),
    Number(categoryRule?.min_experience_years || 0),
    ...skillRules.map((sr) => Number(sr.rule?.min_experience_years || 0))
  );
  if (maxRequiredExp > 0 && ctx.experienceYears < maxRequiredExp) {
    reasons.push(`Requires at least ${maxRequiredExp} year(s) of nursing experience.`);
  }

  // 7. Required skills, competency status & supporting evidence
  for (const { sk, rule } of skillRules) {
    const nurseSkill = ctx.skillsMap.get(sk);
    if (!nurseSkill) {
      reasons.push(`Missing required skill: ${rule?.display_name || sk}.`);
      continue;
    }
    if (nurseSkill.assessment_status === 'Not Competent') {
      reasons.push(`Skill "${rule?.display_name || sk}" is marked Not Competent.`);
      continue;
    }
    if (
      (Boolean(duty.require_competency_assessment) || Boolean(rule?.requires_competency_assessment)) &&
      nurseSkill.assessment_status !== 'Competent'
    ) {
      reasons.push(`Skill "${rule?.display_name || sk}" requires Clinical Reviewer competency sign-off.`);
      continue;
    }
    if (
      (Boolean(duty.require_skill_evidence) || Boolean(rule?.requires_skill_evidence)) &&
      nurseSkill.assessment_status !== 'Competent' &&
      !nurseSkill.supporting_evidence.trim() &&
      !ctx.hasExperienceOrCertDoc
    ) {
      reasons.push(`Skill "${rule?.display_name || sk}" requires supporting evidence or clinical experience proof.`);
      continue;
    }
    matchedSkills.push(sk);
  }

  // 8. Location compatibility (distance within travel radius or same city)
  const dutyLat = duty.lat !== null && duty.lat !== undefined ? Number(duty.lat) : null;
  const dutyLng = duty.lng !== null && duty.lng !== undefined ? Number(duty.lng) : null;
  const distanceKm = haversineKm(ctx.lat, ctx.lng, dutyLat, dutyLng);
  const dutyCity = String(duty.city || '')
    .trim()
    .toLowerCase();
  const nurseCity = ctx.city.toLowerCase();
  const isLiveIn = String(duty.care_mode || '').toLowerCase().includes('live-in');
  const allowedRadius = isLiveIn ? Math.max(ctx.travelRadiusKm, 35) : ctx.travelRadiusKm;

  if (distanceKm !== null) {
    if (distanceKm > allowedRadius) {
      reasons.push(`Opportunity is ~${distanceKm} km away (outside your ${allowedRadius} km service radius).`);
    }
  } else if (nurseCity && dutyCity && nurseCity !== dutyCity) {
    reasons.push(`Opportunity is in ${duty.city} (outside your registered city ${ctx.city}).`);
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    matchedSkills,
    distanceKm,
  };
}

/**
 * STRICT PRIVACY ALLOWLIST PROJECTION:
 * Never exposes patient name, family name, mobile number, exact address,
 * coordinates, or sensitive private patient notes to nurses.
 */
export function sanitizeOpportunityForNurse(
  duty: any,
  opts: {
    distanceKm: number | null;
    matchedSkills?: string[];
    existingApplication?: { id: number; status: string; submitted_at?: string } | null;
  }
) {
  const showComp = Number(duty.show_compensation ?? 1) === 1;
  const requiredSkills = safeJsonParse<string[]>(duty.required_skills_json, []);
  return {
    id: duty.id,
    duty_code: duty.duty_code,
    title: duty.title,
    care_type: duty.care_type,
    care_mode: duty.care_mode || '12-Hour Duty',
    duty_frequency: duty.duty_frequency || 'Continuous 12-Hour Shift',
    risk_classification: duty.risk_classification || 'Basic Assistance',
    locality: duty.locality,
    city: duty.city,
    approx_distance_km: opts.distanceKm,
    distance_km: opts.distanceKm,
    shift_type: duty.shift_type,
    start_date: duty.start_date,
    duration_days: Number(duty.duration_days || 1),
    show_compensation: showComp,
    daily_payout: showComp ? Number(duty.daily_payout || 0) : null,
    compensation_display: showComp
      ? `₹${Number(duty.daily_payout || 0).toLocaleString('en-IN')}/day (approx.)`
      : 'Discussed with Maruti Dreamkits Coordinator',
    required_skills: requiredSkills,
    matched_skills: opts.matchedSkills || [],
    min_qualification: duty.min_qualification || 'Any',
    min_experience_years: Number(duty.min_experience_years || 0),
    require_skill_evidence: Boolean(duty.require_skill_evidence),
    require_competency_assessment: Boolean(duty.require_competency_assessment),
    require_verified_badge: Boolean(duty.require_verified_badge),
    require_police_verified: Boolean(duty.require_police_verified),
    require_council_registration: Boolean(duty.require_council_registration),
    care_notes: duty.care_notes || '',
    special_instructions: duty.special_instructions || '',
    status: duty.status,
    created_at: duty.created_at,
    application_id: opts.existingApplication?.id ?? null,
    application_status: opts.existingApplication?.status ?? null,
    already_applied: Boolean(opts.existingApplication),
  };
}

/**
 * STRICT PRIVACY PROJECTION for nurse's own applications / duty offers.
 * Never exposes Draft offers before Admin sends them, and never exposes private family contact info.
 */
export function sanitizeNurseApplicationRow(row: any) {
  const showComp = Number(row.show_compensation ?? 1) === 1;
  return {
    id: row.id,
    duty_id: row.duty_id,
    nurse_id: row.nurse_id,
    source: row.source || 'admin_offer',
    status: row.status,
    offer_status: row.offer_status === 'Draft' ? null : row.offer_status || null,
    offer_conditions: row.offer_status === 'Draft' ? '' : row.offer_conditions || '',
    offer_sent_at: row.offer_status === 'Draft' ? null : row.offer_sent_at || null,
    offer_viewed_at: row.offer_viewed_at || null,
    offer_responded_at: row.offer_responded_at || null,
    offer_expires_at: row.offer_status === 'Draft' ? null : row.offer_expires_at || null,
    family_agreement_status: row.family_agreement_status || 'Pending',
    confirmed_at: row.confirmed_at || null,
    distance_km: row.distance_km ?? null,
    nurse_note: row.nurse_note || '',
    admin_note: row.admin_note || '',
    submitted_at: row.submitted_at || row.created_at,
    submitted_month_ist: row.submitted_month_ist || '',
    created_at: row.created_at,
    updated_at: row.updated_at,
    duty_code: row.duty_code,
    title: row.title,
    care_type: row.care_type,
    care_mode: row.care_mode || '12-Hour Duty',
    duty_frequency: row.duty_frequency || 'Continuous 12-Hour Shift',
    risk_classification: row.risk_classification || 'Basic Assistance',
    locality: row.locality,
    city: row.city,
    shift_type: row.shift_type,
    start_date: row.start_date,
    duration_days: Number(row.duration_days || 1),
    show_compensation: showComp,
    daily_payout: showComp ? Number(row.daily_payout || 0) : null,
    compensation_display: showComp
      ? `₹${Number(row.daily_payout || 0).toLocaleString('en-IN')}/day (approx.)`
      : 'Discussed with Maruti Dreamkits Coordinator',
    care_notes: row.care_notes || '',
    special_instructions: row.special_instructions || '',
    required_skills: safeJsonParse<string[]>(row.required_skills_json, []),
    require_verified_badge: Boolean(row.require_verified_badge),
    duty_status: row.duty_status || 'Open',
  };
}

/**
 * Atomic, race-condition-safe application submission using SQLite BEGIN IMMEDIATE.
 * Enforces:
 * 1. Nurse profile Approved & eligible for the specific duty
 * 2. No duplicate application for same duty
 * 3. Monthly IST calendar quota enforced via immutable application_quota_events ledger
 */
export function submitNurseOpportunityApplication(
  nurseId: number,
  nurseName: string,
  dutyId: number,
  applicationNote: string
) {
  const tx = db.transaction(() => {
    const duty = db.prepare('SELECT * FROM duties WHERE id = ?').get(dutyId) as any;
    if (!duty || !['Open', 'Offered'].includes(duty.status)) {
      throw new AppError(404, 'This care opportunity is no longer open for applications.', 'OPPORTUNITY_UNAVAILABLE');
    }

    const ctx = loadNurseEligibilityContext(nurseId);
    if (!ctx) {
      throw new AppError(404, 'Nurse profile not found.', 'PROFILE_NOT_FOUND');
    }

    const rulesMap = buildVerificationRulesMap();
    const evaluation = evaluateNurseEligibilityForDuty(ctx, duty, rulesMap);
    if (!evaluation.eligible) {
      throw new AppError(
        403,
        `You are not currently eligible to apply for this opportunity: ${evaluation.reasons[0]}`,
        'NOT_ELIGIBLE',
        { reasons: evaluation.reasons }
      );
    }

    const existing = db
      .prepare('SELECT id, status FROM duty_offers WHERE duty_id = ? AND nurse_id = ?')
      .get(dutyId, nurseId) as { id: number; status: string } | undefined;
    if (existing) {
      throw new AppError(
        409,
        `You already have an active or past application for ${duty.duty_code} (Status: ${existing.status}).`,
        'ALREADY_APPLIED'
      );
    }

    // Re-check monthly IST entitlement inside the IMMEDIATE write lock
    const entitlement = getNurseSubscriptionEntitlement(nurseId);
    if (!entitlement.canApply) {
      throw new AppError(
        429,
        `Monthly application limit reached (${entitlement.usedThisMonth}/${entitlement.monthlyLimit} used on ${entitlement.planName} for ${entitlement.currentMonthIst} IST). Withdrawn or unselected applications also count toward your monthly allowance. Your quota resets on ${entitlement.resetsOnLabel}.`,
        'MONTHLY_APPLICATION_LIMIT_REACHED',
        {
          planCode: entitlement.effectivePlanCode,
          planName: entitlement.planName,
          usedThisMonth: entitlement.usedThisMonth,
          monthlyLimit: entitlement.monthlyLimit,
          resetsOnIst: entitlement.resetsOnIst,
          resetsOnLabel: entitlement.resetsOnLabel,
        }
      );
    }

    const info = db
      .prepare(
        `INSERT INTO duty_offers (
          duty_id, nurse_id, source, status, distance_km, nurse_note,
          eligibility_snapshot_json, submitted_at, submitted_month_ist
        ) VALUES (?, ?, 'nurse_application', 'Submitted', ?, ?, ?, datetime('now'), ?)`
      )
      .run(
        dutyId,
        nurseId,
        evaluation.distanceKm,
        applicationNote,
        JSON.stringify({
          matchedSkills: evaluation.matchedSkills,
          distanceKm: evaluation.distanceKm,
          qualification: ctx.qualification,
          experienceYears: ctx.experienceYears,
          badgeStatus: ctx.badgeStatus,
          policeStatus: ctx.policeStatus,
          planCode: entitlement.effectivePlanCode,
        }),
        entitlement.currentMonthIst
      );

    // Record immutable monthly quota event (persists even if withdrawn or not selected)
    db.prepare(
      'INSERT INTO application_quota_events (nurse_id, duty_id, month_ist) VALUES (?, ?, ?)'
    ).run(nurseId, dutyId, entitlement.currentMonthIst);

    const applicationId = Number(info.lastInsertRowid);

    addNotification(
      nurseId,
      `Application Submitted: ${duty.duty_code}`,
      `Your interest for "${duty.title}" (${duty.locality}, ${duty.city}) has been submitted to Maruti Dreamkits Admin. An application is not a confirmed assignment.`,
      'info',
      '/nurse/duties'
    );

    addAuditLog(
      nurseId,
      nurseName,
      'nurse',
      nurseId,
      'OPPORTUNITY_APPLICATION_SUBMITTED',
      `Applied for care opportunity ${duty.duty_code} ("${duty.title}") on ${entitlement.planName} plan`,
      {
        applicationId,
        dutyId,
        dutyCode: duty.duty_code,
        monthIst: entitlement.currentMonthIst,
        planCode: entitlement.effectivePlanCode,
      }
    );

    const updatedEntitlement = getNurseSubscriptionEntitlement(nurseId);
    return {
      applicationId,
      status: 'Submitted',
      dutyCode: duty.duty_code,
      entitlement: updatedEntitlement,
    };
  });

  // Execute with SQLite BEGIN IMMEDIATE to strictly serialize concurrent requests
  return tx.immediate();
}

export function notifyEligibleNursesForNewOpportunity(duty: any): number {
  if (!duty || duty.status !== 'Open') return 0;

  const approvedNurseRows = db
    .prepare(
      `SELECT u.id
       FROM users u
       JOIN nurse_profiles p ON p.user_id = u.id
       WHERE u.role = 'nurse' AND u.is_active = 1 AND p.application_status = 'Approved'`
    )
    .all() as { id: number }[];

  const rulesMap = buildVerificationRulesMap();
  let notifiedCount = 0;

  for (const row of approvedNurseRows) {
    const ctx = loadNurseEligibilityContext(row.id);
    if (!ctx) continue;
    const evaluation = evaluateNurseEligibilityForDuty(ctx, duty, rulesMap);
    if (!evaluation.eligible) continue;

    const compText =
      Number(duty.show_compensation ?? 1) === 1
        ? ` • Approx. ₹${Number(duty.daily_payout || 0).toLocaleString('en-IN')}/day`
        : '';

    addNotification(
      row.id,
      `New Suitable Care Opportunity (${duty.duty_code})`,
      `${duty.title} in ${duty.locality}, ${duty.city} (${duty.care_mode || duty.shift_type})${compText}. Review masked details and apply in Care Opportunities.`,
      'info',
      '/nurse/duties'
    );
    notifiedCount += 1;
  }

  return notifiedCount;
}
