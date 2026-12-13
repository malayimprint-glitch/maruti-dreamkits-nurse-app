import type { Response } from 'express';
import { type ApplicationStatus, type ProfileStatus } from '../config/constants';
import { db, runInTransaction } from '../db/connection';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { addAuditLog, addNotification } from '../services/audit.service';
import { ensureNurseReferralCode } from './network.controller';
import { createConfirmedAssignmentFromOffer } from '../services/assignment.service';
import { getAdminDashboardData } from '../services/dashboard.service';
import {
  getNurseSubscriptionEntitlement,
  getSubscriptionPlans,
  notifyEligibleNursesForNewOpportunity,
} from '../services/marketplace.service';
import { evaluateTwoStageMatchesForDuty } from '../services/matching.service';
import {
  getDocumentsWithHistory,
  getMatchingWeights,
  getNurseSkillsWithDetails,
  getPlatformSettings,
  getVerificationRules,
  saveMatchingWeights,
  savePlatformSettings,
} from '../services/settings.service';
import {
  PROFILE_TRANSITIONS,
  assertApplicationTransition,
  assertProfileTransition,
  computeProfileCompletion,
  mapDocumentStatusToVerification,
  mapPoliceStatusToVerification,
  recomputeNurseVerificationStatus,
} from '../services/status.service';
import { AppError, asyncHandler } from '../utils/errors';
import {
  formatDocRow,
  formatProfileRow,
  generateCode,
  hashPasswordSync,
  safeJsonParse,
} from '../utils/helpers';
import {
  adminMessageSchema,
  adminScheduleAssessmentSchema,
  assessSkillSchema,
  assignNurseSubscriptionSchema,
  badgeAssessSchema,
  candidateActionSchema,
  clinicalDutyReviewSchema,
  clinicalRecommendationSchema,
  confirmOfferSchema,
  createDutySchema,
  createStaffSchema,
  documentReviewSchema,
  dutyRiskUpdateSchema,
  familyAgreementSchema,
  formalOfferActionSchema,
  matchingWeightsSchema,
  parseOrThrow,
  platformSettingsSchema,
  policeAdminUpdateSchema,
  profileDecisionSchema,
  reviewScreeningSchema,
  sendOfferSchema,
  subscriptionPlanUpdateSchema,
  supportReplySchema,
  updateApplicationStatusSchema,
  updateRoleSchema,
  verificationRuleUpdateSchema,
  verificationStatusUpdateSchema,
  verifyBadgePaymentSchema,
} from '../validation/schemas';

export const getAdminMetrics = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = getAdminDashboardData({
    dateRange: String(req.query.dateRange || ''),
    fromDate: String(req.query.fromDate || ''),
    toDate: String(req.query.toDate || ''),
    q: String(req.query.q || ''),
    auditRole: String(req.query.auditRole || ''),
    auditAction: String(req.query.auditAction || ''),
    includeEnquiries: req.user!.role === 'admin',
  });
  res.json({
    ok: true,
    metrics: data.metrics,
    appliedFilters: data.appliedFilters,
    recentAuditActivities: data.recentAuditActivities,
    recentAudit: data.recentAudit,
    recentSupport: req.user!.role === 'admin' ? data.recentSupport : [],
    platformSettings: getPlatformSettings(),
    matchingWeights: getMatchingWeights(),
    verificationRulesCount: getVerificationRules().length,
  });
});

export const listApplications = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const status = String(req.query.status || '').trim();
  const verificationStatus = String(req.query.verificationStatus || '').trim();
  const city = String(req.query.city || '').trim();
  const badge = String(req.query.badge || '').trim();
  const risk = String(req.query.risk || '').trim();
  const q = String(req.query.q || req.query.search || '').trim().toLowerCase();

  let sql = `
    SELECT
      u.id as user_id, u.full_name, u.email, u.mobile, u.is_verified_otp, u.is_active, u.created_at as registered_at,
      p.application_id, p.application_status, p.verification_status, p.city, p.state, p.qualification,
      p.experience_years, p.registration_number, p.council_name, p.availability_type,
      p.travel_radius_km, p.lat, p.lng, p.skills_json, p.submitted_at, p.correction_reason,
      p.re_review_required, p.clinical_recommendation,
      pv.status as police_status, pv.verification_status as police_verification_status,
      b.badge_status, b.payment_status, b.payment_verified, b.assessment_status, b.badge_expires_at,
      s.knowledge_score, s.mcq_score, s.risk_level, s.safety_rating, s.reviewer_status as screening_reviewer_status,
      (SELECT COUNT(*) FROM nurse_documents d WHERE d.user_id = u.id) as docs_count,
      (SELECT COUNT(*) FROM nurse_documents d WHERE d.user_id = u.id AND d.verification_status = 'Verified') as verified_docs_count
    FROM users u
    JOIN nurse_profiles p ON p.user_id = u.id
    LEFT JOIN police_verifications pv ON pv.user_id = u.id
    LEFT JOIN badge_applications b ON b.user_id = u.id
    LEFT JOIN ai_screenings s ON s.user_id = u.id
    WHERE u.role = 'nurse'
  `;
  const params: unknown[] = [];

  if (status && status !== 'All') {
    sql += ' AND p.application_status = ?';
    params.push(status);
  }
  if (verificationStatus && verificationStatus !== 'All') {
    sql += ' AND p.verification_status = ?';
    params.push(verificationStatus);
  }
  if (city && city !== 'All') {
    sql += ' AND lower(p.city) = ?';
    params.push(city.toLowerCase());
  }
  if (badge && badge !== 'All') {
    sql += ' AND b.badge_status = ?';
    params.push(badge);
  }
  if (risk && risk !== 'All') {
    if (risk === 'Pending') {
      sql += " AND (s.risk_level IS NULL OR s.risk_level = 'Pending')";
    } else {
      sql += ' AND s.risk_level = ?';
      params.push(risk);
    }
  }
  if (q) {
    sql +=
      " AND (lower(u.full_name) LIKE ? OR lower(u.email) LIKE ? OR u.mobile LIKE ? OR lower(p.city) LIKE ? OR lower(COALESCE(p.application_id, '')) LIKE ? OR lower(p.registration_number) LIKE ?)";
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }

  sql += ' ORDER BY p.updated_at DESC';

  const rows = db.prepare(sql).all(...params) as any[];
  res.json({
    ok: true,
    applications: rows.map((r) => ({
      ...r,
      skills: safeJsonParse<{ id: string; level: string }[]>(r.skills_json, []),
    })),
  });
});

export const getApplicationDetail = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseId = Number(req.params.userId);
  if (!Number.isInteger(nurseId) || nurseId <= 0) {
    throw new AppError(400, 'Invalid nurse ID.', 'INVALID_ID');
  }

  const user = db
    .prepare(
      "SELECT id, role, full_name, email, mobile, is_verified_otp, is_active, created_at, last_login_at FROM users WHERE id = ? AND role = 'nurse'"
    )
    .get(nurseId) as any;
  if (!user) {
    throw new AppError(404, 'Nurse application not found.', 'NOT_FOUND');
  }

  const profileBase = formatProfileRow(db.prepare('SELECT * FROM nurse_profiles WHERE user_id = ?').get(nurseId));
  const nurseSkills = getNurseSkillsWithDetails(nurseId);
  const clinicalReviewerRow = profileBase?.clinical_reviewed_by
    ? (db.prepare('SELECT full_name FROM users WHERE id = ?').get(profileBase.clinical_reviewed_by) as
        | { full_name: string }
        | undefined)
    : undefined;
  const profile = profileBase
    ? {
        ...profileBase,
        skills: nurseSkills.length > 0 ? nurseSkills : profileBase.skills,
        nurse_skills: nurseSkills,
        clinical_reviewer_name: clinicalReviewerRow?.full_name || '',
      }
    : null;

  const references = db.prepare('SELECT * FROM nurse_references WHERE user_id = ? ORDER BY id DESC').all(nurseId);
  const documents = getDocumentsWithHistory(nurseId);
  const police = db.prepare('SELECT * FROM police_verifications WHERE user_id = ?').get(nurseId);
  const screeningRaw = db
    .prepare(
      `SELECT s.*, u.full_name as reviewer_name
       FROM ai_screenings s
       LEFT JOIN users u ON u.id = s.reviewed_by
       WHERE s.user_id = ?
       ORDER BY s.id DESC LIMIT 1`
    )
    .get(nurseId) as any;
  const screening = screeningRaw
    ? {
        ...screeningRaw,
        answers: safeJsonParse(screeningRaw.answers_json, {}),
        risk_flags: safeJsonParse<string[]>(screeningRaw.risk_flags_json, []),
        knowledge_gaps: safeJsonParse<string[]>(screeningRaw.knowledge_gaps_json, []),
      }
    : null;
  const badgeRaw = db
    .prepare(
      `SELECT b.*, u.full_name as payment_verifier_name
       FROM badge_applications b
       LEFT JOIN users u ON u.id = b.payment_verified_by
       WHERE b.user_id = ?`
    )
    .get(nurseId) as any;
  const settings = getPlatformSettings();
  const badge = badgeRaw
    ? {
        ...badgeRaw,
        fee_amount: badgeRaw.payment_status === 'Not Paid' ? settings.verified_badge_fee_inr : badgeRaw.fee_amount,
        validity_days: badgeRaw.badge_status === 'Verified' ? badgeRaw.validity_days : settings.verified_badge_validity_days,
        approved_services: safeJsonParse<string[]>(badgeRaw.approved_services_json, []),
      }
    : null;
  const offers = db
    .prepare(
      `SELECT o.*, d.duty_code, d.title, d.locality, d.city, d.shift_type, d.start_date, d.daily_payout
       FROM duty_offers o JOIN duties d ON d.id = o.duty_id
       WHERE o.nurse_id = ? ORDER BY o.created_at DESC`
    )
    .all(nurseId);
  const auditLogs = db
    .prepare('SELECT * FROM audit_logs WHERE target_nurse_id = ? ORDER BY created_at DESC, id DESC LIMIT 60')
    .all(nurseId) as any[];
  const assessmentHistory = auditLogs.filter((log) =>
    /BADGE_|ASSESSMENT_|SCREENING_|SKILL_COMPETENCY_|CLINICAL_/.test(String(log.action || ''))
  );
  const messages = db
    .prepare(
      `SELECT m.*, d.duty_code, d.title as duty_title
       FROM admin_messages m
       LEFT JOIN duties d ON d.id = m.related_duty_id
       WHERE m.nurse_id = ?
       ORDER BY m.created_at DESC, m.id DESC
       LIMIT 40`
    )
    .all(nurseId);
  const completion = computeProfileCompletion(
    profile,
    references.length,
    documents,
    police,
    screening,
    nurseSkills.length
  );

  const currentStatus = (profile?.application_status || 'Draft') as ProfileStatus;
  const rawAllowed = PROFILE_TRANSITIONS[currentStatus] || [];
  const allowedProfileTransitions = req.user!.role === 'admin' ? rawAllowed : [];
  const subscription = getNurseSubscriptionEntitlement(nurseId);
  const subscriptionRecord = db.prepare('SELECT * FROM nurse_subscriptions WHERE user_id = ?').get(nurseId);

  res.json({
    ok: true,
    user,
    profile,
    nurseSkills,
    references,
    documents,
    police,
    screening,
    badge,
    offers,
    duties: offers,
    auditLogs,
    assessmentHistory,
    messages,
    completion,
    allowedProfileTransitions,
    subscription,
    subscriptionRecord,
    subscriptionPlans: getSubscriptionPlans(),
    platformSettings: settings,
    verificationRules: getVerificationRules(),
  });
});

export const updateNurseVerificationStatus = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseId = Number(req.params.userId);
  if (!Number.isInteger(nurseId) || nurseId <= 0) {
    throw new AppError(400, 'Invalid nurse ID.', 'INVALID_ID');
  }

  const { verification_status, reason } = parseOrThrow(verificationStatusUpdateSchema, req.body);

  const existing = db
    .prepare('SELECT verification_status FROM nurse_profiles WHERE user_id = ?')
    .get(nurseId) as { verification_status: string } | undefined;
  if (!existing) {
    throw new AppError(404, 'Nurse profile not found.', 'NOT_FOUND');
  }

  runInTransaction(() => {
    db.prepare("UPDATE nurse_profiles SET verification_status = ?, updated_at = datetime('now') WHERE user_id = ?").run(
      verification_status,
      nurseId
    );
    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      nurseId,
      'VERIFICATION_STATUS_UPDATED',
      reason,
      { from: existing.verification_status, to: verification_status }
    );
    addNotification(
      nurseId,
      `Verification Status Updated: ${verification_status}`,
      `Maruti Dreamkits Admin updated your verification status to "${verification_status}". Note: ${reason}`,
      verification_status === 'Verified' ? 'success' : verification_status === 'Issue Found' || verification_status === 'Expired' ? 'warning' : 'info',
      '/nurse/dashboard'
    );
  });

  res.json({ ok: true, verificationStatus: verification_status });
});

export const adminScheduleBadgeAssessment = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseId = Number(req.params.userId);
  if (!Number.isInteger(nurseId) || nurseId <= 0) {
    throw new AppError(400, 'Invalid nurse ID.', 'INVALID_ID');
  }

  const data = parseOrThrow(adminScheduleAssessmentSchema, req.body);
  const existing = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(nurseId) as any;
  if (!existing) {
    throw new AppError(404, 'Badge application record not found.', 'NOT_FOUND');
  }

  const updated = runInTransaction(() => {
    db.prepare(
      `UPDATE badge_applications SET
        slot_date = ?,
        slot_time = ?,
        assessment_centre = ?,
        assessment_mode = ?,
        assessment_status = 'Slot Booked',
        badge_status = CASE WHEN badge_status = 'Verified' THEN badge_status ELSE 'Assessment Scheduled' END,
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(data.slot_date, data.slot_time, data.assessment_centre, data.assessment_mode, nurseId);

    recomputeNurseVerificationStatus(nurseId);
    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      nurseId,
      'BADGE_ASSESSMENT_SCHEDULED_BY_ADMIN',
      `${data.slot_date} (${data.slot_time}) at ${data.assessment_centre} — ${data.reason}`,
      {
        slot_date: data.slot_date,
        slot_time: data.slot_time,
        assessment_centre: data.assessment_centre,
        assessment_mode: data.assessment_mode,
      }
    );
    addNotification(
      nurseId,
      'Clinical Assessment Scheduled by Admin',
      `Your assessment is scheduled for ${data.slot_date} (${data.slot_time}) at ${data.assessment_centre} (${data.assessment_mode}). Note: ${data.reason}`,
      'info',
      '/nurse/verified-badge'
    );

    const saved = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(nurseId) as any;
    return { ...saved, approved_services: safeJsonParse(saved.approved_services_json, []) };
  });

  res.json({ ok: true, badge: updated });
});

export const decideProfileStatus = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseId = Number(req.params.userId);
  if (!Number.isInteger(nurseId) || nurseId <= 0) {
    throw new AppError(400, 'Invalid nurse ID.', 'INVALID_ID');
  }

  const { status, reason, isReinstate } = parseOrThrow(profileDecisionSchema, req.body);

  const existing = db
    .prepare('SELECT application_status FROM nurse_profiles WHERE user_id = ?')
    .get(nurseId) as { application_status: ProfileStatus } | undefined;
  if (!existing) {
    throw new AppError(404, 'Nurse profile not found.', 'NOT_FOUND');
  }

  assertProfileTransition(existing.application_status, status, req.user!.role);

  const wasReinstated =
    Boolean(isReinstate) ||
    (['Suspended', 'Rejected'].includes(existing.application_status) && ['Approved', 'Under Review'].includes(status));

  const derivedVerification = runInTransaction(() => {
    const lockCredentials = status === 'Correction Required' ? 0 : status === 'Approved' || status === 'Under Review' ? 1 : 0;

    db.prepare(
      `UPDATE nurse_profiles SET
        application_status = ?,
        correction_reason = ?,
        admin_decision_reason = ?,
        credentials_locked = ?,
        re_review_required = CASE WHEN ? = 'Approved' THEN 0 ELSE re_review_required END,
        re_review_reason = CASE WHEN ? = 'Approved' THEN '' ELSE re_review_reason END,
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(status, status === 'Correction Required' ? reason : '', reason, lockCredentials, status, status, nurseId);

    // Sync badge availability cleanly when profile is Approved or Suspended
    if (status === 'Approved') {
      db.prepare(
        `UPDATE badge_applications SET
          badge_status = 'Available', updated_at = datetime('now')
         WHERE user_id = ? AND badge_status = 'Not Available'`
      ).run(nurseId);
      ensureNurseReferralCode(nurseId);
      db.prepare(
        `UPDATE nurse_referrals
         SET eligibility_status = 'Pending Review', updated_at = datetime('now')
         WHERE referred_user_id = ? AND eligibility_status = 'Pending Profile'`
      ).run(nurseId);
    } else if (status === 'Suspended') {
      db.prepare(
        `UPDATE badge_applications SET
          badge_status = 'Suspended', updated_at = datetime('now')
         WHERE user_id = ? AND badge_status = 'Verified'`
      ).run(nurseId);
    }

    const verifStatus = recomputeNurseVerificationStatus(nurseId);

    const actionCode = wasReinstated
      ? 'PROFILE_REINSTATED'
      : `PROFILE_STATUS_${status.toUpperCase().replace(/\s+/g, '_')}`;

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      nurseId,
      actionCode,
      reason,
      { from: existing.application_status, to: status, reinstated: wasReinstated, verificationStatus: verifStatus }
    );
    addNotification(
      nurseId,
      wasReinstated ? `Profile Reinstated (${status})` : `Profile Status Updated: ${status}`,
      status === 'Approved'
        ? `Congratulations! Your Maruti Dreamkits nurse profile is Approved. Note: ${reason}`
        : status === 'Correction Required'
          ? `Action needed on your application: ${reason}`
          : `Application status changed to ${status}. Note: ${reason}`,
      status === 'Approved' ? 'success' : status === 'Correction Required' || status === 'Suspended' ? 'warning' : 'info',
      '/nurse/dashboard'
    );

    return verifStatus;
  });

  res.json({ ok: true, status, reinstated: wasReinstated, verificationStatus: derivedVerification });
});

export const submitClinicalRecommendation = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseId = Number(req.params.userId);
  if (!Number.isInteger(nurseId) || nurseId <= 0) {
    throw new AppError(400, 'Invalid nurse ID.', 'INVALID_ID');
  }

  const { recommendation, notes } = parseOrThrow(clinicalRecommendationSchema, req.body);

  const existing = db
    .prepare('SELECT application_status FROM nurse_profiles WHERE user_id = ?')
    .get(nurseId) as { application_status: ProfileStatus } | undefined;
  if (!existing) {
    throw new AppError(404, 'Nurse profile not found.', 'NOT_FOUND');
  }

  runInTransaction(() => {
    db.prepare(
      `UPDATE nurse_profiles SET
        clinical_recommendation = ?,
        clinical_recommendation_notes = ?,
        clinical_reviewed_by = ?,
        clinical_reviewed_at = datetime('now'),
        application_status = CASE WHEN application_status = 'Submitted' THEN 'Under Review' ELSE application_status END,
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(recommendation, notes, req.user!.id, nurseId);

    recomputeNurseVerificationStatus(nurseId);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      nurseId,
      'CLINICAL_RECOMMENDATION_RECORDED',
      `${recommendation}: ${notes}`,
      { recommendation }
    );
  });

  res.json({ ok: true, recommendation, notes });
});

export const assessNurseSkill = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseId = Number(req.params.userId);
  const skillId = String(req.params.skillId || '').trim();
  if (!Number.isInteger(nurseId) || nurseId <= 0 || !skillId) {
    throw new AppError(400, 'Invalid nurse ID or skill ID.', 'INVALID_ID');
  }

  const { assessment_status, reviewer_remarks } = parseOrThrow(assessSkillSchema, req.body);

  const existing = db
    .prepare('SELECT * FROM nurse_skills WHERE user_id = ? AND skill_id = ?')
    .get(nurseId, skillId) as any;
  if (!existing) {
    throw new AppError(404, 'Selected skill not found on this nurse profile.', 'NOT_FOUND');
  }

  const updatedSkills = runInTransaction(() => {
    db.prepare(
      `UPDATE nurse_skills SET
        assessment_status = ?,
        reviewer_remarks = ?,
        reviewed_by = ?,
        reviewed_at = datetime('now'),
        updated_at = datetime('now')
       WHERE user_id = ? AND skill_id = ?`
    ).run(assessment_status, reviewer_remarks, req.user!.id, nurseId, skillId);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      nurseId,
      'SKILL_COMPETENCY_ASSESSED',
      `Skill "${skillId}" assessed as "${assessment_status}"${reviewer_remarks ? `: ${reviewer_remarks}` : ''}`,
      { skillId, assessment_status, reviewer_remarks }
    );

    if (['Training Recommended', 'Not Competent', 'Competent'].includes(assessment_status)) {
      addNotification(
        nurseId,
        `Clinical Skill Assessment: ${assessment_status}`,
        `Your declared skill (${skillId.replace(/_/g, ' ')}) was reviewed as "${assessment_status}". ${reviewer_remarks || ''}`.trim(),
        assessment_status === 'Competent' ? 'success' : 'warning',
        '/nurse/profile'
      );
    }

    return getNurseSkillsWithDetails(nurseId);
  });

  res.json({ ok: true, nurseSkills: updatedSkills });
});

export const reviewClinicalScreening = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseId = Number(req.params.userId);
  if (!Number.isInteger(nurseId) || nurseId <= 0) {
    throw new AppError(400, 'Invalid nurse ID.', 'INVALID_ID');
  }

  const { reviewer_status, reviewer_remarks, further_action_required } = parseOrThrow(reviewScreeningSchema, req.body);

  const existing = db.prepare('SELECT id FROM ai_screenings WHERE user_id = ?').get(nurseId);
  if (!existing) {
    throw new AppError(404, 'No completed safety screening found for this nurse.', 'NOT_FOUND');
  }

  const updated = runInTransaction(() => {
    db.prepare(
      `UPDATE ai_screenings SET
        reviewer_status = ?,
        reviewer_remarks = ?,
        further_action_required = ?,
        reviewed_by = ?,
        reviewed_at = datetime('now'),
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(reviewer_status, reviewer_remarks, further_action_required, req.user!.id, nurseId);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      nurseId,
      'SCREENING_REVIEWED',
      `Safety screening marked "${reviewer_status}": ${reviewer_remarks}`,
      { reviewer_status, further_action_required }
    );
    addNotification(
      nurseId,
      `Safety Assessment Reviewed: ${reviewer_status}`,
      further_action_required
        ? `${reviewer_remarks} • Next step: ${further_action_required}`
        : reviewer_remarks,
      reviewer_status === 'Reviewed - Cleared' ? 'success' : 'warning',
      '/nurse/screening'
    );

    const row = db
      .prepare(
        `SELECT s.*, u.full_name as reviewer_name
         FROM ai_screenings s LEFT JOIN users u ON u.id = s.reviewed_by
         WHERE s.user_id = ?`
      )
      .get(nurseId) as any;
    return {
      ...row,
      answers: safeJsonParse(row.answers_json, {}),
      risk_flags: safeJsonParse<string[]>(row.risk_flags_json, []),
      knowledge_gaps: safeJsonParse<string[]>(row.knowledge_gaps_json, []),
    };
  });

  res.json({ ok: true, screening: updated });
});

export const reviewDocument = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const docId = Number(req.params.docId);
  if (!Number.isInteger(docId) || docId <= 0) {
    throw new AppError(400, 'Invalid document ID.', 'INVALID_ID');
  }

  const { status, comment } = parseOrThrow(documentReviewSchema, req.body);

  if (['Rejected', 'Issue Found', 'Expired'].includes(status) && comment.trim().length < 4) {
    throw new AppError(
      400,
      'Please include a clear comment explaining why the document has an issue or needs re-upload.',
      'VALIDATION_ERROR'
    );
  }

  const doc = db.prepare('SELECT * FROM nurse_documents WHERE id = ?').get(docId) as any;
  if (!doc) {
    throw new AppError(404, 'Document not found.', 'NOT_FOUND');
  }

  const verificationStatus = mapDocumentStatusToVerification(status);

  const { updated, history, nurseVerificationStatus } = runInTransaction(() => {
    db.prepare(
      `UPDATE nurse_documents SET
        status = ?, verification_status = ?, admin_comment = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(status, verificationStatus, comment, docId);

    if (['Rejected', 'Issue Found', 'Expired'].includes(status)) {
      db.prepare(
        `UPDATE nurse_profiles SET
          application_status = 'Correction Required',
          correction_reason = ?,
          credentials_locked = 0,
          updated_at = datetime('now')
         WHERE user_id = ? AND application_status IN ('Submitted', 'Under Review', 'Approved')`
      ).run(`Document ${doc.doc_type.replace(/_/g, ' ')}: ${comment}`, doc.user_id);
    }

    const nurseVerif = recomputeNurseVerificationStatus(doc.user_id);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      doc.user_id,
      `DOCUMENT_${verificationStatus.toUpperCase().replace(/\s+/g, '_')}`,
      comment || `Document ${doc.doc_type} marked ${status} (${verificationStatus})`,
      { docId, docType: doc.doc_type, status, verificationStatus }
    );
    addNotification(
      doc.user_id,
      `Document ${verificationStatus}: ${doc.doc_type.replace(/_/g, ' ')}`,
      comment || `Your uploaded document was marked as ${status} (${verificationStatus}) by Maruti Dreamkits Admin.`,
      verificationStatus === 'Verified'
        ? 'success'
        : verificationStatus === 'Issue Found' || verificationStatus === 'Expired'
          ? 'warning'
          : 'info',
      '/nurse/documents'
    );

    const updatedDoc = db.prepare('SELECT * FROM nurse_documents WHERE id = ?').get(docId);
    const versions = db
      .prepare('SELECT * FROM document_versions WHERE document_id = ? ORDER BY replaced_at DESC, id DESC')
      .all(docId);
    return { updated: updatedDoc, history: versions, nurseVerificationStatus: nurseVerif };
  });

  res.json({ ok: true, document: formatDocRow(updated, history), nurseVerificationStatus });
});

export const updatePoliceVerification = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseId = Number(req.params.userId);
  if (!Number.isInteger(nurseId) || nurseId <= 0) {
    throw new AppError(400, 'Invalid nurse ID.', 'INVALID_ID');
  }

  const { status, reviewer_remarks, admin_internal_notes, supporting_evidence, reason } = parseOrThrow(
    policeAdminUpdateSchema,
    req.body
  );
  const verificationStatus = mapPoliceStatusToVerification(status);

  const existing = db.prepare('SELECT * FROM police_verifications WHERE user_id = ?').get(nurseId) as any;
  if (!existing) {
    throw new AppError(404, 'Police verification record not found.', 'NOT_FOUND');
  }

  const { updated, nurseVerificationStatus } = runInTransaction(() => {
    db.prepare(
      `UPDATE police_verifications SET
        status = ?, verification_status = ?,
        reviewer_remarks = ?,
        admin_internal_notes = ?,
        supporting_evidence = COALESCE(NULLIF(?, ''), supporting_evidence),
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(status, verificationStatus, reviewer_remarks, admin_internal_notes, supporting_evidence, nurseId);

    const nurseVerif = recomputeNurseVerificationStatus(nurseId);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      nurseId,
      `POLICE_${status.toUpperCase().replace(/\s+/g, '_')}`,
      reason || reviewer_remarks || admin_internal_notes || `Police verification updated to ${status}`,
      { status, verificationStatus }
    );
    addNotification(
      nurseId,
      `Police Verification Update: ${status}`,
      reviewer_remarks
        ? `Status is now "${status}". Remarks: ${reviewer_remarks}`
        : `Your background & police verification status is now "${status}".`,
      status === 'Verified'
        ? 'success'
        : status === 'Issue Found' || status === 'Additional Information Required'
          ? 'warning'
          : 'info',
      '/nurse/police-verification'
    );

    return {
      updated: db.prepare('SELECT * FROM police_verifications WHERE user_id = ?').get(nurseId),
      nurseVerificationStatus: nurseVerif,
    };
  });

  res.json({ ok: true, police: updated, nurseVerificationStatus });
});

export const verifyBadgePayment = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseId = Number(req.params.userId);
  if (!Number.isInteger(nurseId) || nurseId <= 0) {
    throw new AppError(400, 'Invalid nurse ID.', 'INVALID_ID');
  }

  const { approved, note } = parseOrThrow(verifyBadgePaymentSchema, req.body);
  const existing = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(nurseId) as any;
  if (!existing) {
    throw new AppError(404, 'Badge application not found.', 'NOT_FOUND');
  }
  if (!existing.transaction_ref && !existing.receipt_number && !existing.receipt_file_name) {
    throw new AppError(400, 'Nurse has not submitted payment details or receipt yet.', 'PAYMENT_NOT_SUBMITTED');
  }

  const { updated, nurseVerificationStatus } = runInTransaction(() => {
    if (approved) {
      db.prepare(
        `UPDATE badge_applications SET
          payment_status = 'Paid',
          payment_verified = 1,
          payment_verified_by = ?,
          payment_verified_at = datetime('now'),
          payment_rejection_reason = '',
          badge_status = CASE WHEN COALESCE(slot_date, '') != '' THEN 'Assessment Scheduled' ELSE 'Assessment Booking Required' END,
          updated_at = datetime('now')
         WHERE user_id = ?`
      ).run(req.user!.id, nurseId);
    } else {
      db.prepare(
        `UPDATE badge_applications SET
          payment_status = 'Rejected',
          payment_verified = 0,
          payment_verified_by = ?,
          payment_verified_at = datetime('now'),
          payment_rejection_reason = ?,
          badge_status = 'Available',
          updated_at = datetime('now')
         WHERE user_id = ?`
      ).run(req.user!.id, note, nurseId);
    }

    const nurseVerif = recomputeNurseVerificationStatus(nurseId);
    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      nurseId,
      approved ? 'BADGE_PAYMENT_VERIFIED' : 'BADGE_PAYMENT_REJECTED',
      note,
      { approved, transactionRef: existing.transaction_ref, feeAmount: existing.fee_amount }
    );
    addNotification(
      nurseId,
      approved ? 'Verified Badge Payment Verified — Book Assessment Slot' : 'Verified Badge Payment Evidence Needs Re-Submission',
      approved
        ? `Your ₹${existing.fee_amount} assessment fee payment has been verified. Please book your assessment slot now. Note: ${note}`
        : `Payment verification failed: ${note}. Please re-submit your transaction reference or receipt.`,
      approved ? 'success' : 'warning',
      '/nurse/verified-badge'
    );

    const saved = db
      .prepare(
        `SELECT b.*, u.full_name as payment_verifier_name
         FROM badge_applications b LEFT JOIN users u ON u.id = b.payment_verified_by
         WHERE b.user_id = ?`
      )
      .get(nurseId) as any;
    return {
      updated: { ...saved, approved_services: safeJsonParse(saved.approved_services_json, []) },
      nurseVerificationStatus: nurseVerif,
    };
  });

  res.json({ ok: true, badge: updated, nurseVerificationStatus });
});

export const recordBadgeAssessment = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseId = Number(req.params.userId);
  if (!Number.isInteger(nurseId) || nurseId <= 0) {
    throw new AppError(400, 'Invalid nurse ID.', 'INVALID_ID');
  }

  const data = parseOrThrow(badgeAssessSchema, req.body);
  const existing = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(nurseId) as any;
  if (!existing) {
    throw new AppError(404, 'Badge record not found.', 'NOT_FOUND');
  }
  if (['Verified', 'Under Assessment', 'Not Approved'].includes(data.badge_status) && existing.payment_verified !== 1) {
    throw new AppError(
      400,
      'Admin must verify assessment fee payment evidence before clinical competency assessment or awarding the Verified Badge.',
      'PAYMENT_VERIFICATION_REQUIRED'
    );
  }

  const settings = getPlatformSettings();
  const validityDays = existing.validity_days || settings.verified_badge_validity_days || 365;
  const expiresAt =
    data.badge_status === 'Verified'
      ? new Date(Date.now() + validityDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      : existing.badge_expires_at;

  const { updated, nurseVerificationStatus } = runInTransaction(() => {
    db.prepare(
      `UPDATE badge_applications SET
        assessment_status = ?, badge_status = ?,
        score_knowledge = ?, score_practical = ?, score_communication = ?, score_safety = ?,
        assessor_name = ?, assessor_notes = ?, verification_level = ?,
        approved_services_json = ?,
        validity_days = ?,
        badge_issued_at = CASE WHEN ? = 'Verified' THEN COALESCE(badge_issued_at, datetime('now')) ELSE badge_issued_at END,
        badge_expires_at = ?,
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(
      data.assessment_status,
      data.badge_status,
      data.score_knowledge ?? existing.score_knowledge,
      data.score_practical ?? existing.score_practical,
      data.score_communication ?? existing.score_communication,
      data.score_safety ?? existing.score_safety,
      data.assessor_name || req.user!.full_name,
      data.assessor_notes,
      data.verification_level,
      JSON.stringify(data.approved_services),
      validityDays,
      data.badge_status,
      expiresAt,
      nurseId
    );

    const nurseVerif = recomputeNurseVerificationStatus(nurseId);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      nurseId,
      `BADGE_${data.badge_status.toUpperCase().replace(/\s+/g, '_')}`,
      data.assessor_notes,
      { assessment_status: data.assessment_status, verification_level: data.verification_level, validityDays }
    );
    addNotification(
      nurseId,
      data.badge_status === 'Verified'
        ? 'Maruti Dreamkits Verified Nurse Badge Awarded!'
        : `Verified Badge Status Updated: ${data.badge_status}`,
      data.badge_status === 'Verified'
        ? `Congratulations! You earned the Maruti Dreamkits Verified Nurse Badge valid until ${expiresAt}.`
        : data.assessor_notes,
      data.badge_status === 'Verified' ? 'success' : data.badge_status === 'Not Approved' || data.badge_status === 'Suspended' ? 'warning' : 'info',
      '/nurse/verified-badge'
    );

    const saved = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(nurseId) as any;
    return {
      updated: { ...saved, approved_services: safeJsonParse(saved.approved_services_json, []) },
      nurseVerificationStatus: nurseVerif,
    };
  });

  res.json({ ok: true, badge: updated, nurseVerificationStatus });
});

export const getPlatformSettingsController = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  res.json({ ok: true, settings: getPlatformSettings() });
});

export const updatePlatformSettingsController = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = parseOrThrow(platformSettingsSchema, req.body);
  const current = getPlatformSettings();
  const nextSettings = {
    verified_badge_fee_inr: data.verified_badge_fee_inr ?? current.verified_badge_fee_inr,
    verified_badge_validity_days: data.verified_badge_validity_days ?? current.verified_badge_validity_days,
  };
  const updated = runInTransaction(() => {
    const saved = savePlatformSettings(nextSettings, req.user!.id);
    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      null,
      'PLATFORM_SETTINGS_UPDATED',
      `Updated Verified Badge fee to ₹${saved.verified_badge_fee_inr} and validity to ${saved.verified_badge_validity_days} days`,
      { ...saved }
    );
    return saved;
  });

  res.json({ ok: true, settings: updated });
});

export const listVerificationRulesController = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  res.json({ ok: true, rules: getVerificationRules() });
});

export const updateVerificationRuleController = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const ruleId = Number(req.params.id);
  if (!Number.isInteger(ruleId) || ruleId <= 0) {
    throw new AppError(400, 'Invalid verification rule ID.', 'INVALID_ID');
  }

  const data = parseOrThrow(verificationRuleUpdateSchema, req.body);
  const existing = db.prepare('SELECT * FROM verification_rules WHERE id = ?').get(ruleId) as any;
  if (!existing) {
    throw new AppError(404, 'Verification rule not found.', 'NOT_FOUND');
  }

  const updated = runInTransaction(() => {
    db.prepare(
      `UPDATE verification_rules SET
        risk_level = ?,
        requires_verified_badge = ?,
        min_qualification = ?,
        min_experience_years = ?,
        requires_skill_evidence = ?,
        requires_competency_assessment = ?,
        requires_council_registration = ?,
        requires_police_verified = ?,
        notes = ?,
        updated_by = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      data.risk_level,
      data.requires_verified_badge ? 1 : 0,
      data.min_qualification,
      data.min_experience_years,
      data.requires_skill_evidence ? 1 : 0,
      data.requires_competency_assessment ? 1 : 0,
      data.requires_council_registration ? 1 : 0,
      data.requires_police_verified ? 1 : 0,
      data.notes,
      req.user!.id,
      ruleId
    );

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      null,
      'VERIFICATION_RULE_UPDATED',
      `Updated risk rule for "${existing.display_name}" (${data.risk_level} risk)`,
      { ruleId, entityKey: existing.entity_key, ...data }
    );

    return db.prepare('SELECT * FROM verification_rules WHERE id = ?').get(ruleId);
  });

  res.json({ ok: true, rule: updated });
});

export const listAdminDuties = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const isAdmin = req.user!.role === 'admin';
  const duties = db.prepare('SELECT * FROM duties ORDER BY created_at DESC').all() as any[];
  const offers = db
    .prepare(
      `SELECT o.*, u.full_name as nurse_name, u.mobile as nurse_mobile,
              p.city as nurse_city, p.qualification, p.experience_years, p.verification_status,
              COALESCE(b.badge_status, 'Not Available') as badge_status,
              COALESCE(pv.status, 'Not Started') as police_status,
              COALESCE(ns.plan_code, 'free') as plan_code
       FROM duty_offers o
       JOIN users u ON u.id = o.nurse_id
       JOIN nurse_profiles p ON p.user_id = o.nurse_id
       LEFT JOIN badge_applications b ON b.user_id = o.nurse_id
       LEFT JOIN police_verifications pv ON pv.user_id = o.nurse_id
       LEFT JOIN nurse_subscriptions ns ON ns.user_id = o.nurse_id
       ORDER BY o.updated_at DESC, o.created_at DESC`
    )
    .all() as any[];

  const byDuty: Record<number, any[]> = {};
  for (const o of offers) {
    if (!byDuty[o.duty_id]) byDuty[o.duty_id] = [];
    const safeOffer = isAdmin
      ? o
      : {
          ...o,
          family_agreement_notes: '',
        };
    byDuty[o.duty_id].push({
      ...safeOffer,
      eligibility_snapshot: safeJsonParse(o.eligibility_snapshot_json, {}),
    });
  }

  res.json({
    ok: true,
    duties: duties.map((d) => {
      const base: any = {
        ...d,
        show_compensation: Boolean(Number(d.show_compensation ?? 1) === 1),
        require_skill_evidence: Boolean(Number(d.require_skill_evidence ?? 0) === 1),
        require_competency_assessment: Boolean(Number(d.require_competency_assessment ?? 0) === 1),
        require_verified_badge: Boolean(Number(d.require_verified_badge ?? 0) === 1),
        require_police_verified: Boolean(Number(d.require_police_verified ?? 0) === 1),
        require_council_registration: Boolean(Number(d.require_council_registration ?? 0) === 1),
        required_skills: safeJsonParse<string[]>(d.required_skills_json, []),
        offers: byDuty[d.id] || [],
      };
      // Protect sensitive family contact PII from non-Admin roles (Clinical Reviewers inspect clinical risk only)
      if (!isAdmin) {
        delete base.family_contact_name;
        delete base.family_phone;
        delete base.exact_address;
        delete base.patient_private_notes;
      }
      return base;
    }),
  });
});

export const listMarketplaceApplications = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const statusFilter = String(req.query.status || '').trim();
  const dutyIdFilter = Number(req.query.dutyId || 0);
  const search = String(req.query.q || '').trim().toLowerCase();

  let rows = db
    .prepare(
      `SELECT o.*,
              d.duty_code, d.title as duty_title, d.care_type, d.care_mode, d.duty_frequency,
              d.risk_classification, d.locality as duty_locality, d.city as duty_city, d.shift_type, d.start_date,
              d.duration_days, d.daily_payout, d.show_compensation, d.status as duty_status,
              u.full_name as nurse_name, u.mobile as nurse_mobile, u.email as nurse_email,
              p.city as nurse_city, p.locality as nurse_locality, p.qualification, p.experience_years,
              p.application_status as nurse_profile_status, p.verification_status,
              COALESCE(b.badge_status, 'Not Available') as badge_status,
              COALESCE(pv.status, 'Not Started') as police_status,
              COALESCE(ns.plan_code, 'free') as plan_code,
              COALESCE(sp.name, 'Nurse Free') as plan_name
       FROM duty_offers o
       JOIN duties d ON d.id = o.duty_id
       JOIN users u ON u.id = o.nurse_id
       JOIN nurse_profiles p ON p.user_id = o.nurse_id
       LEFT JOIN badge_applications b ON b.user_id = o.nurse_id
       LEFT JOIN police_verifications pv ON pv.user_id = o.nurse_id
       LEFT JOIN nurse_subscriptions ns ON ns.user_id = o.nurse_id
       LEFT JOIN subscription_plans sp ON sp.code = COALESCE(ns.plan_code, 'free')
       ORDER BY o.updated_at DESC, o.created_at DESC`
    )
    .all() as any[];

  if (statusFilter && statusFilter !== 'All') {
    rows = rows.filter((r) => r.status === statusFilter || r.offer_status === statusFilter);
  }
  if (Number.isInteger(dutyIdFilter) && dutyIdFilter > 0) {
    rows = rows.filter((r) => r.duty_id === dutyIdFilter);
  }
  if (search) {
    rows = rows.filter((r) =>
      `${r.duty_code} ${r.duty_title} ${r.nurse_name} ${r.nurse_mobile} ${r.duty_locality} ${r.duty_city} ${r.status} ${r.offer_status || ''}`
        .toLowerCase()
        .includes(search)
    );
  }

  res.json({
    ok: true,
    applications: rows.map((r) => ({
      ...r,
      show_compensation: Boolean(Number(r.show_compensation ?? 1) === 1),
      eligibility_snapshot: safeJsonParse(r.eligibility_snapshot_json, {}),
    })),
  });
});

export const createDuty = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = parseOrThrow(createDutySchema, req.body);

  const isHighRisk = data.risk_classification === 'High-Risk Clinical Care';
  const requireSkillEvidence = data.require_skill_evidence || isHighRisk;
  const requireCompetencyAssessment = data.require_competency_assessment || isHighRisk;
  const initialClinicalReviewStatus = isHighRisk ? 'Pending Clinical Review' : 'Not Required';

  const { created, notifiedCount } = runInTransaction(() => {
    const dutyCode = generateCode('MDK-DT', 4);
    const info = db
      .prepare(
        `INSERT INTO duties (
          duty_code, title, care_type, care_mode, duty_frequency, risk_classification,
          locality, city, lat, lng,
          shift_type, start_date, duration_days, daily_payout, show_compensation, status,
          min_qualification, min_experience_years, required_skills_json,
          require_skill_evidence, require_competency_assessment,
          require_verified_badge, require_police_verified, require_council_registration,
          care_notes, special_instructions, clinical_review_status,
          family_contact_name, family_phone, exact_address, patient_private_notes,
          created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        dutyCode,
        data.title,
        data.care_type,
        data.care_mode,
        data.duty_frequency,
        data.risk_classification,
        data.locality,
        data.city,
        data.lat ?? null,
        data.lng ?? null,
        data.shift_type,
        data.start_date,
        data.duration_days,
        data.daily_payout,
        data.show_compensation ? 1 : 0,
        data.status,
        data.min_qualification,
        data.min_experience_years,
        JSON.stringify(data.required_skills),
        requireSkillEvidence ? 1 : 0,
        requireCompetencyAssessment ? 1 : 0,
        data.require_verified_badge ? 1 : 0,
        data.require_police_verified ? 1 : 0,
        data.require_council_registration ? 1 : 0,
        data.care_notes,
        data.special_instructions,
        initialClinicalReviewStatus,
        data.family_contact_name,
        data.family_phone,
        data.exact_address,
        data.patient_private_notes,
        req.user!.id
      );

    const row = db.prepare('SELECT * FROM duties WHERE id = ?').get(info.lastInsertRowid) as any;
    const notified = data.status === 'Open' ? notifyEligibleNursesForNewOpportunity(row) : 0;

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      null,
      'DUTY_CREATED',
      `Created care opportunity ${dutyCode}: "${data.title}" [${data.risk_classification}] (${data.care_mode}, ${data.locality}, ${data.city}; notified ${notified} eligible nurses)`,
      {
        dutyId: row.id,
        dutyCode,
        city: data.city,
        careMode: data.care_mode,
        riskClassification: data.risk_classification,
        notifiedCount: notified,
      }
    );
    return { created: row, notifiedCount: notified };
  });

  res.status(201).json({
    ok: true,
    notifiedCount,
    duty: {
      ...created,
      show_compensation: Boolean(Number(created.show_compensation ?? 1) === 1),
      require_skill_evidence: Boolean(Number(created.require_skill_evidence ?? 0) === 1),
      require_competency_assessment: Boolean(Number(created.require_competency_assessment ?? 0) === 1),
      required_skills: safeJsonParse(created.required_skills_json, []),
      offers: [],
    },
  });
});

export const updateDutyRiskClassification = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const dutyId = Number(req.params.dutyId);
  if (!Number.isInteger(dutyId) || dutyId <= 0) {
    throw new AppError(400, 'Invalid duty ID.', 'INVALID_ID');
  }

  const data = parseOrThrow(dutyRiskUpdateSchema, req.body);
  const existing = db.prepare('SELECT * FROM duties WHERE id = ?').get(dutyId) as any;
  if (!existing) {
    throw new AppError(404, 'Care opportunity not found.', 'NOT_FOUND');
  }

  const nextClinicalStatus =
    data.clinical_review_status ||
    (req.user!.role === 'clinical_reviewer'
      ? 'Clinically Cleared'
      : data.risk_classification === 'High-Risk Clinical Care'
        ? 'Pending Clinical Review'
        : existing.clinical_review_status || 'Not Required');

  const updated = runInTransaction(() => {
    db.prepare(
      `UPDATE duties SET
        risk_classification = ?,
        min_qualification = COALESCE(?, min_qualification),
        min_experience_years = COALESCE(?, min_experience_years),
        require_skill_evidence = COALESCE(?, require_skill_evidence),
        require_competency_assessment = COALESCE(?, require_competency_assessment),
        require_verified_badge = COALESCE(?, require_verified_badge),
        require_police_verified = COALESCE(?, require_police_verified),
        require_council_registration = COALESCE(?, require_council_registration),
        clinical_review_status = ?,
        clinical_review_notes = ?,
        clinical_reviewed_by = ?,
        clinical_reviewed_at = datetime('now')
       WHERE id = ?`
    ).run(
      data.risk_classification,
      data.min_qualification ?? null,
      data.min_experience_years ?? null,
      data.require_skill_evidence === undefined ? null : data.require_skill_evidence ? 1 : 0,
      data.require_competency_assessment === undefined ? null : data.require_competency_assessment ? 1 : 0,
      data.require_verified_badge === undefined ? null : data.require_verified_badge ? 1 : 0,
      data.require_police_verified === undefined ? null : data.require_police_verified ? 1 : 0,
      data.require_council_registration === undefined ? null : data.require_council_registration ? 1 : 0,
      nextClinicalStatus,
      data.clinical_review_notes,
      req.user!.id,
      dutyId
    );

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      null,
      'DUTY_RISK_CLASSIFICATION_UPDATED',
      `${existing.duty_code}: classified as "${data.risk_classification}" (${nextClinicalStatus}) — ${data.clinical_review_notes}`,
      {
        dutyId,
        dutyCode: existing.duty_code,
        fromRisk: existing.risk_classification,
        toRisk: data.risk_classification,
        clinicalReviewStatus: nextClinicalStatus,
      }
    );

    return db.prepare('SELECT * FROM duties WHERE id = ?').get(dutyId) as any;
  });

  const safeDuty: any = {
    ...updated,
    show_compensation: Boolean(Number(updated.show_compensation ?? 1) === 1),
    require_skill_evidence: Boolean(Number(updated.require_skill_evidence ?? 0) === 1),
    require_competency_assessment: Boolean(Number(updated.require_competency_assessment ?? 0) === 1),
    required_skills: safeJsonParse(updated.required_skills_json, []),
  };
  if (req.user!.role !== 'admin') {
    delete safeDuty.family_contact_name;
    delete safeDuty.family_phone;
    delete safeDuty.exact_address;
    delete safeDuty.patient_private_notes;
  }

  res.json({ ok: true, duty: safeDuty });
});

export const getMatchingWeightsController = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  res.json({ ok: true, weights: getMatchingWeights() });
});

export const updateMatchingWeightsController = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const weights = parseOrThrow(matchingWeightsSchema, req.body);
  const saved = runInTransaction(() => {
    const out = saveMatchingWeights(weights, req.user!.id);
    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      null,
      'MATCHING_WEIGHTS_UPDATED',
      `Updated matching weights (Experience ${out.experience}%, Skill Evidence ${out.skill_evidence}%, Qualifications ${out.qualifications}%, Location ${out.location}%, Availability ${out.availability}%, Performance ${out.performance}%)`,
      { ...out }
    );
    return out;
  });

  res.json({ ok: true, weights: saved });
});

export const getDutyMatches = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const dutyId = Number(req.params.dutyId);
  if (!Number.isInteger(dutyId) || dutyId <= 0) {
    throw new AppError(400, 'Invalid duty ID.', 'INVALID_ID');
  }

  const duty = db.prepare('SELECT * FROM duties WHERE id = ?').get(dutyId) as any;
  if (!duty) {
    throw new AppError(404, 'Duty not found.', 'NOT_FOUND');
  }

  const result = evaluateTwoStageMatchesForDuty(duty);
  const safeDuty: any = {
    ...duty,
    show_compensation: Boolean(Number(duty.show_compensation ?? 1) === 1),
    require_skill_evidence: Boolean(Number(duty.require_skill_evidence ?? 0) === 1),
    require_competency_assessment: Boolean(Number(duty.require_competency_assessment ?? 0) === 1),
    required_skills: safeJsonParse<string[]>(duty.required_skills_json, []),
  };
  if (req.user!.role !== 'admin') {
    delete safeDuty.family_contact_name;
    delete safeDuty.family_phone;
    delete safeDuty.exact_address;
    delete safeDuty.patient_private_notes;
  }

  res.json({
    ok: true,
    duty: safeDuty,
    summary: result.summary,
    weights: result.weights,
    advisoryNotice:
      'Recommendations are strictly advisory based on Stage A hard eligibility gates and Stage B configurable weights. Final selection and assignment confirmation always remain with Maruti Dreamkits Admin.',
    candidates: result.candidates,
    matches: result.candidates,
    message:
      result.summary.totalEligible === 0
        ? 'No nurses currently pass all hard eligibility filters. Inspect Clinical Review Required or Not Eligible candidates below.'
        : undefined,
  });
});

export const applyCandidateAction = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const dutyId = Number(req.params.dutyId);
  const nurseId = Number(req.params.nurseId);
  if (!Number.isInteger(dutyId) || dutyId <= 0 || !Number.isInteger(nurseId) || nurseId <= 0) {
    throw new AppError(400, 'Invalid duty ID or nurse ID.', 'INVALID_ID');
  }

  const { action, reason, isOverride } = parseOrThrow(candidateActionSchema, req.body);

  const duty = db.prepare('SELECT * FROM duties WHERE id = ?').get(dutyId) as any;
  if (!duty) {
    throw new AppError(404, 'Care opportunity not found.', 'NOT_FOUND');
  }
  const nurse = db
    .prepare(
      "SELECT u.id, u.full_name, p.application_status FROM users u JOIN nurse_profiles p ON p.user_id = u.id WHERE u.id = ? AND u.role = 'nurse'"
    )
    .get(nurseId) as { id: number; full_name: string; application_status: string } | undefined;
  if (!nurse) {
    throw new AppError(404, 'Nurse not found.', 'NOT_FOUND');
  }

  const evalResult = evaluateTwoStageMatchesForDuty(duty);
  const candidate = evalResult.candidates.find((c) => c.nurseId === nurseId);
  const overrideTriggered =
    Boolean(isOverride) ||
    (action === 'shortlist' &&
      candidate !== undefined &&
      !['Strong Match', 'Possible Match'].includes(candidate.classification));

  const actionStatusMap: Record<typeof action, string> = {
    shortlist: 'Shortlisted',
    exclude: 'Excluded',
    request_evidence: 'Evidence Requested',
    refer_clinical_review: 'Referred to Clinical Review',
    add_remark: candidate?.adminDecision?.admin_status || 'None',
  };
  const nextAdminStatus = actionStatusMap[action];

  const savedDecision = runInTransaction(() => {
    const existing = db
      .prepare('SELECT * FROM duty_candidate_decisions WHERE duty_id = ? AND nurse_id = ?')
      .get(dutyId, nurseId) as any;

    const nextClinicalReviewStatus =
      action === 'refer_clinical_review'
        ? 'Pending Clinical Review'
        : existing?.clinical_review_status || 'Not Required';

    db.prepare(
      `INSERT INTO duty_candidate_decisions (
        duty_id, nurse_id, admin_status, admin_remarks,
        override_applied, override_reason, clinical_review_status,
        updated_by, updated_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
      ON CONFLICT(duty_id, nurse_id) DO UPDATE SET
        admin_status = excluded.admin_status,
        admin_remarks = excluded.admin_remarks,
        override_applied = CASE WHEN excluded.override_applied = 1 THEN 1 ELSE duty_candidate_decisions.override_applied END,
        override_reason = CASE WHEN excluded.override_applied = 1 THEN excluded.override_reason ELSE duty_candidate_decisions.override_reason END,
        clinical_review_status = CASE WHEN ? = 'refer_clinical_review' THEN 'Pending Clinical Review' ELSE duty_candidate_decisions.clinical_review_status END,
        updated_by = excluded.updated_by,
        updated_at = datetime('now')`
    ).run(
      dutyId,
      nurseId,
      nextAdminStatus,
      reason,
      overrideTriggered ? 1 : 0,
      overrideTriggered ? reason : '',
      nextClinicalReviewStatus,
      req.user!.id,
      action
    );

    if (action === 'shortlist') {
      const existingOffer = db
        .prepare('SELECT id, status FROM duty_offers WHERE duty_id = ? AND nurse_id = ?')
        .get(dutyId, nurseId) as { id: number; status: string } | undefined;

      if (existingOffer) {
        if (['Submitted', 'Under Admin Review', 'Under Review'].includes(existingOffer.status)) {
          db.prepare("UPDATE duty_offers SET status = 'Shortlisted', admin_note = ?, updated_at = datetime('now') WHERE id = ?").run(
            reason,
            existingOffer.id
          );
        }
      } else {
        db.prepare(
          `INSERT INTO duty_offers (
            duty_id, nurse_id, source, status, offer_status, distance_km, ai_match_score, ai_match_reason, admin_note
          ) VALUES (?, ?, 'admin_offer', 'Shortlisted', NULL, ?, 0, ?, ?)`
        ).run(
          dutyId,
          nurseId,
          candidate?.distanceKm ?? null,
          candidate?.rationale || 'Shortlisted by Maruti Dreamkits Admin',
          reason
        );
      }

      addNotification(
        nurseId,
        `Shortlisted for Care Opportunity (${duty.duty_code})`,
        `Maruti Dreamkits Admin has shortlisted your profile for "${duty.title}" (${duty.locality}, ${duty.city}). This is not a confirmed assignment yet.`,
        'success',
        '/nurse/duties'
      );
    } else if (action === 'request_evidence') {
      db.prepare(
        `INSERT INTO admin_messages (nurse_id, sender_id, sender_name, sender_role, category, subject, body, related_duty_id)
         VALUES (?, ?, ?, ?, 'Additional Documents', ?, ?, ?)`
      ).run(
        nurseId,
        req.user!.id,
        req.user!.full_name,
        req.user!.role,
        `Additional Evidence Requested (${duty.duty_code})`,
        `Regarding care opportunity ${duty.duty_code} ("${duty.title}", ${duty.locality}, ${duty.city}): ${reason}`,
        dutyId
      );
      addNotification(
        nurseId,
        `Additional Evidence Requested (${duty.duty_code})`,
        `Admin requested supporting documents or skill evidence for "${duty.title}": ${reason}`,
        'warning',
        '/nurse/notifications'
      );
    } else if (action === 'exclude') {
      const existingOffer = db
        .prepare('SELECT id, status FROM duty_offers WHERE duty_id = ? AND nurse_id = ?')
        .get(dutyId, nurseId) as { id: number; status: string } | undefined;
      if (existingOffer && !['Assignment Confirmed', 'Confirmed'].includes(existingOffer.status)) {
        db.prepare("UPDATE duty_offers SET status = 'Not Selected', admin_note = ?, updated_at = datetime('now') WHERE id = ?").run(
          reason,
          existingOffer.id
        );
      }
    }

    const auditAction =
      overrideTriggered && action === 'shortlist'
        ? 'MATCHING_MANUAL_OVERRIDE_SHORTLIST'
        : `CANDIDATE_${action.toUpperCase()}`;

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      nurseId,
      auditAction,
      `${duty.duty_code} — ${action}${overrideTriggered ? ' [MANUAL OVERRIDE]' : ''}: ${reason}`,
      {
        dutyId,
        dutyCode: duty.duty_code,
        action,
        overrideTriggered,
        previousClassification: candidate?.classification || 'Unknown',
      }
    );

    return db
      .prepare('SELECT * FROM duty_candidate_decisions WHERE duty_id = ? AND nurse_id = ?')
      .get(dutyId, nurseId);
  });

  res.json({ ok: true, decision: savedDecision, overrideApplied: overrideTriggered });
});

export const submitCandidateClinicalReview = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const dutyId = Number(req.params.dutyId);
  const nurseId = Number(req.params.nurseId);
  if (!Number.isInteger(dutyId) || dutyId <= 0 || !Number.isInteger(nurseId) || nurseId <= 0) {
    throw new AppError(400, 'Invalid duty ID or nurse ID.', 'INVALID_ID');
  }

  const { decision, remarks } = parseOrThrow(clinicalDutyReviewSchema, req.body);

  const duty = db.prepare('SELECT id, duty_code, title FROM duties WHERE id = ?').get(dutyId) as any;
  if (!duty) {
    throw new AppError(404, 'Care opportunity not found.', 'NOT_FOUND');
  }
  const nurse = db.prepare("SELECT id, full_name FROM users WHERE id = ? AND role = 'nurse'").get(nurseId) as any;
  if (!nurse) {
    throw new AppError(404, 'Nurse not found.', 'NOT_FOUND');
  }

  const saved = runInTransaction(() => {
    db.prepare(
      `INSERT INTO duty_candidate_decisions (
        duty_id, nurse_id, clinical_review_status, clinical_reviewer_remarks,
        clinical_reviewed_by, clinical_reviewed_at, updated_by, updated_at, created_at
      ) VALUES (?, ?, ?, ?, ?, datetime('now'), ?, datetime('now'), datetime('now'))
      ON CONFLICT(duty_id, nurse_id) DO UPDATE SET
        clinical_review_status = excluded.clinical_review_status,
        clinical_reviewer_remarks = excluded.clinical_reviewer_remarks,
        clinical_reviewed_by = excluded.clinical_reviewed_by,
        clinical_reviewed_at = datetime('now'),
        updated_by = excluded.updated_by,
        updated_at = datetime('now')`
    ).run(dutyId, nurseId, decision, remarks, req.user!.id, req.user!.id);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      nurseId,
      'DUTY_CANDIDATE_CLINICAL_REVIEW',
      `${duty.duty_code} — Clinical decision "${decision}": ${remarks}`,
      { dutyId, dutyCode: duty.duty_code, decision }
    );

    return db
      .prepare('SELECT * FROM duty_candidate_decisions WHERE duty_id = ? AND nurse_id = ?')
      .get(dutyId, nurseId);
  });

  res.json({ ok: true, clinicalReview: saved });
});

export const sendDutyOffer = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const dutyId = Number(req.params.dutyId);
  if (!Number.isInteger(dutyId) || dutyId <= 0) {
    throw new AppError(400, 'Invalid duty ID.', 'INVALID_ID');
  }

  const data = parseOrThrow(sendOfferSchema, req.body);

  const duty = db.prepare('SELECT * FROM duties WHERE id = ?').get(dutyId) as any;
  if (!duty) {
    throw new AppError(404, 'Duty not found.', 'NOT_FOUND');
  }

  const nurseProfile = db
    .prepare(
      "SELECT p.application_status, u.full_name FROM nurse_profiles p JOIN users u ON u.id = p.user_id WHERE p.user_id = ? AND u.role = 'nurse'"
    )
    .get(data.nurseId) as { application_status: string; full_name: string } | undefined;
  if (!nurseProfile || nurseProfile.application_status !== 'Approved') {
    throw new AppError(400, 'Only Approved nurses can receive care duty offers.', 'NURSE_NOT_APPROVED');
  }

  const isDraft = data.mode === 'draft';
  const nextOfferStatus = isDraft ? 'Draft' : 'Sent';
  const defaultConditions =
    data.offerConditions ||
    `Care Role: ${duty.title} (${duty.care_mode || duty.shift_type}, ${duty.locality}, ${duty.city}). Duration: ${duty.duration_days} day(s) starting ${duty.start_date}. Final confirmation requires family agreement and Maruti Dreamkits Admin sign-off.`;

  const result = runInTransaction(() => {
    const existing = db
      .prepare('SELECT id, status, offer_status FROM duty_offers WHERE duty_id = ? AND nurse_id = ?')
      .get(dutyId, data.nurseId) as { id: number; status: string; offer_status: string } | undefined;

    const compPart =
      Number(duty.show_compensation ?? 1) === 1
        ? ` • Approx. ₹${Number(duty.daily_payout || 0).toLocaleString('en-IN')}/day`
        : '';

    if (existing) {
      const targetAppStatus = isDraft
        ? ['Submitted', 'Under Admin Review', 'Under Review'].includes(existing.status)
          ? 'Shortlisted'
          : existing.status
        : 'Duty Offer Received';

      if (!isDraft) {
        assertApplicationTransition(existing.status, 'Duty Offer Received', req.user!.role);
      }

      db.prepare(
        `UPDATE duty_offers SET
          status = ?,
          offer_status = ?,
          offer_conditions = ?,
          offer_sent_at = CASE WHEN ? = 0 THEN datetime('now') ELSE offer_sent_at END,
          offer_expires_at = COALESCE(?, offer_expires_at),
          distance_km = COALESCE(?, distance_km),
          ai_match_score = COALESCE(?, ai_match_score),
          ai_match_reason = COALESCE(NULLIF(?, ''), ai_match_reason),
          admin_note = ?,
          updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        targetAppStatus,
        nextOfferStatus,
        defaultConditions,
        isDraft ? 1 : 0,
        data.expiresAt ?? null,
        data.distanceKm ?? null,
        data.matchScore ?? 0,
        data.matchReason,
        data.adminNote,
        existing.id
      );

      if (!isDraft) {
        if (duty.status === 'Open') {
          db.prepare("UPDATE duties SET status = 'Offered' WHERE id = ?").run(dutyId);
        }
        addNotification(
          data.nurseId,
          `Formal Duty Offer Sent: ${duty.duty_code}`,
          `${duty.title} (${duty.locality}, ${duty.city}${compPart}). Please review the duty conditions and Accept or Decline in My Applications.`,
          'success',
          '/nurse/duties'
        );
      }

      addAuditLog(
        req.user!.id,
        req.user!.full_name,
        req.user!.role,
        data.nurseId,
        isDraft ? 'DUTY_OFFER_DRAFTED' : 'DUTY_OFFER_SENT',
        `${isDraft ? 'Drafted' : 'Sent'} formal duty offer for ${duty.duty_code} ("${duty.title}")${data.adminNote ? ` — ${data.adminNote}` : ''}`,
        { dutyId, offerId: existing.id, offerStatus: nextOfferStatus }
      );
      return { id: existing.id, status: targetAppStatus, offerStatus: nextOfferStatus };
    }

    const appStatus = isDraft ? 'Shortlisted' : 'Duty Offer Received';
    const info = db
      .prepare(
        `INSERT INTO duty_offers (
          duty_id, nurse_id, source, status, offer_status, offer_conditions,
          offer_sent_at, offer_expires_at,
          distance_km, ai_match_score, ai_match_reason, admin_note
        ) VALUES (?, ?, 'admin_offer', ?, ?, ?, CASE WHEN ? = 0 THEN datetime('now') ELSE NULL END, ?, ?, ?, ?, ?)`
      )
      .run(
        dutyId,
        data.nurseId,
        appStatus,
        nextOfferStatus,
        defaultConditions,
        isDraft ? 1 : 0,
        data.expiresAt ?? null,
        data.distanceKm ?? null,
        data.matchScore ?? 0,
        data.matchReason,
        data.adminNote
      );

    if (!isDraft) {
      if (duty.status === 'Open') {
        db.prepare("UPDATE duties SET status = 'Offered' WHERE id = ?").run(dutyId);
      }
      addNotification(
        data.nurseId,
        `Formal Duty Offer Sent: ${duty.duty_code}`,
        `${duty.title} — ${duty.locality}, ${duty.city}${compPart} (${duty.shift_type}). Review duty conditions and respond in My Applications.`,
        'success',
        '/nurse/duties'
      );
    }

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      data.nurseId,
      isDraft ? 'DUTY_OFFER_DRAFTED' : 'DUTY_OFFER_SENT',
      `${isDraft ? 'Drafted' : 'Sent'} formal duty offer ${duty.duty_code} ("${duty.title}", ${duty.locality})${data.adminNote ? ` — ${data.adminNote}` : ''}`,
      { dutyId, offerStatus: nextOfferStatus }
    );

    return { id: Number(info.lastInsertRowid), status: appStatus, offerStatus: nextOfferStatus };
  });

  res.status(201).json({ ok: true, ...result });
});

export const updateFormalOfferAction = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const offerId = Number(req.params.offerId);
  if (!Number.isInteger(offerId) || offerId <= 0) {
    throw new AppError(400, 'Invalid offer ID.', 'INVALID_ID');
  }

  const { action, reason, offerConditions, expiresAt } = parseOrThrow(formalOfferActionSchema, req.body);

  const offer = db
    .prepare(
      'SELECT o.*, d.duty_code, d.title, d.locality, d.city, d.daily_payout, d.show_compensation, d.status as duty_status FROM duty_offers o JOIN duties d ON d.id = o.duty_id WHERE o.id = ?'
    )
    .get(offerId) as any;
  if (!offer) {
    throw new AppError(404, 'Duty offer not found.', 'NOT_FOUND');
  }
  if (offer.status === 'Assignment Confirmed' || offer.offer_status === 'Assignment Confirmed') {
    throw new AppError(409, 'Confirmed assignments cannot be modified via draft/expiry/cancel offer actions.', 'ALREADY_CONFIRMED');
  }

  let nextOfferStatus: 'Sent' | 'Expired' | 'Cancelled' = 'Sent';
  let nextAppStatus = offer.status;

  if (action === 'send') {
    if (!['Draft', ''].includes(offer.offer_status || '')) {
      throw new AppError(409, `Only Draft offers can be sent (current offer status: ${offer.offer_status}).`, 'INVALID_OFFER_TRANSITION');
    }
    nextOfferStatus = 'Sent';
    nextAppStatus = 'Duty Offer Received';
  } else if (action === 'expire') {
    nextOfferStatus = 'Expired';
    nextAppStatus = 'Not Selected';
  } else if (action === 'cancel') {
    nextOfferStatus = 'Cancelled';
    nextAppStatus = 'Not Selected';
  }

  runInTransaction(() => {
    db.prepare(
      `UPDATE duty_offers SET
        status = ?,
        offer_status = ?,
        offer_conditions = COALESCE(?, offer_conditions),
        offer_expires_at = COALESCE(?, offer_expires_at),
        offer_sent_at = CASE WHEN ? = 'Sent' THEN datetime('now') ELSE offer_sent_at END,
        admin_note = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      nextAppStatus,
      nextOfferStatus,
      offerConditions ?? null,
      expiresAt ?? null,
      nextOfferStatus,
      reason,
      offerId
    );

    if (nextOfferStatus === 'Sent' && offer.duty_status === 'Open') {
      db.prepare("UPDATE duties SET status = 'Offered' WHERE id = ?").run(offer.duty_id);
    }

    const compPart =
      Number(offer.show_compensation ?? 1) === 1
        ? ` • Approx. ₹${Number(offer.daily_payout || 0).toLocaleString('en-IN')}/day`
        : '';

    if (nextOfferStatus === 'Sent') {
      addNotification(
        offer.nurse_id,
        `Formal Duty Offer Sent (${offer.duty_code})`,
        `${offer.title} (${offer.locality}, ${offer.city}${compPart}). Please review duty conditions and respond in My Applications.`,
        'success',
        '/nurse/duties'
      );
    } else {
      addNotification(
        offer.nurse_id,
        `Duty Offer ${nextOfferStatus} (${offer.duty_code})`,
        `Your duty offer for "${offer.title}" has been marked ${nextOfferStatus}. Coordinator note: ${reason}`,
        'warning',
        '/nurse/duties'
      );
    }

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      offer.nurse_id,
      `DUTY_OFFER_${nextOfferStatus.toUpperCase()}`,
      `${offer.duty_code} — ${reason}`,
      { offerId, dutyId: offer.duty_id, fromOfferStatus: offer.offer_status, toOfferStatus: nextOfferStatus }
    );
  });

  res.json({ ok: true, status: nextAppStatus, offerStatus: nextOfferStatus });
});

export const recordFamilyAgreement = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const offerId = Number(req.params.offerId);
  if (!Number.isInteger(offerId) || offerId <= 0) {
    throw new AppError(400, 'Invalid offer ID.', 'INVALID_ID');
  }

  const { status, notes } = parseOrThrow(familyAgreementSchema, req.body);
  const offer = db
    .prepare('SELECT o.*, d.duty_code, d.title FROM duty_offers o JOIN duties d ON d.id = o.duty_id WHERE o.id = ?')
    .get(offerId) as any;
  if (!offer) {
    throw new AppError(404, 'Duty offer not found.', 'NOT_FOUND');
  }

  runInTransaction(() => {
    db.prepare(
      `UPDATE duty_offers SET
        family_agreement_status = ?,
        family_agreement_notes = ?,
        family_agreement_by = ?,
        family_agreement_at = datetime('now'),
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(status, notes, req.user!.id, offerId);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      offer.nurse_id,
      'FAMILY_AGREEMENT_RECORDED',
      `${offer.duty_code} — Family Agreement marked "${status}": ${notes}`,
      { offerId, dutyId: offer.duty_id, familyAgreementStatus: status }
    );
  });

  res.json({ ok: true, familyAgreementStatus: status, notes });
});

export const updateDutyOfferStatus = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const offerId = Number(req.params.offerId);
  if (!Number.isInteger(offerId) || offerId <= 0) {
    throw new AppError(400, 'Invalid offer ID.', 'INVALID_ID');
  }

  const { status, reason } = parseOrThrow(updateApplicationStatusSchema, req.body);

  const offer = db
    .prepare(
      'SELECT o.*, d.duty_code, d.title, d.locality, d.city, d.daily_payout, d.show_compensation FROM duty_offers o JOIN duties d ON d.id = o.duty_id WHERE o.id = ?'
    )
    .get(offerId) as any;
  if (!offer) {
    throw new AppError(404, 'Duty offer/application not found.', 'NOT_FOUND');
  }

  assertApplicationTransition(offer.status, status as ApplicationStatus, req.user!.role);

  const syncedOfferStatus =
    status === 'Duty Offer Received'
      ? 'Sent'
      : status === 'Assignment Confirmed'
        ? 'Assignment Confirmed'
        : offer.offer_status || '';

  runInTransaction(() => {
    db.prepare(
      `UPDATE duty_offers SET
        status = ?,
        offer_status = ?,
        offer_sent_at = CASE WHEN ? = 'Sent' AND offer_sent_at IS NULL THEN datetime('now') ELSE offer_sent_at END,
        confirmed_at = CASE WHEN ? = 'Assignment Confirmed' THEN datetime('now') ELSE confirmed_at END,
        confirmed_by = CASE WHEN ? = 'Assignment Confirmed' THEN ? ELSE confirmed_by END,
        admin_note = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(status, syncedOfferStatus, syncedOfferStatus, status, status, req.user!.id, reason, offerId);

    if (status === 'Assignment Confirmed') {
      db.prepare("UPDATE duties SET status = 'Assigned', assigned_nurse_id = ? WHERE id = ?").run(
        offer.nurse_id,
        offer.duty_id
      );
    } else if (status === 'Duty Offer Received') {
      db.prepare("UPDATE duties SET status = CASE WHEN status = 'Open' THEN 'Offered' ELSE status END WHERE id = ?").run(
        offer.duty_id
      );
    }

    let notifTitle = `Application Update (${offer.duty_code}): ${status}`;
    let notifBody = `${offer.title} (${offer.locality}, ${offer.city}) — Status updated to ${status}. Coordinator note: ${reason}`;
    let notifType: 'info' | 'success' | 'warning' = 'info';

    if (status === 'Shortlisted') {
      notifTitle = `Application Shortlisted (${offer.duty_code})`;
      notifBody = `Good news! Maruti Dreamkits Admin has shortlisted your application for "${offer.title}". Note: ${reason}`;
      notifType = 'success';
    } else if (status === 'Not Selected') {
      notifTitle = `Application Not Selected (${offer.duty_code})`;
      notifBody = `Your application for "${offer.title}" was not selected this time. Coordinator remarks: ${reason}`;
      notifType = 'warning';
    } else if (status === 'Duty Offer Received') {
      notifTitle = `Duty Offer Received (${offer.duty_code})`;
      notifBody = `Maruti Dreamkits has sent you a formal duty offer for "${offer.title}" (${offer.locality}, ${offer.city}). Please accept or decline in My Applications. Note: ${reason}`;
      notifType = 'success';
    } else if (status === 'Assignment Confirmed') {
      notifTitle = `Assignment Confirmed (${offer.duty_code})`;
      notifBody = `Your home-care assignment for "${offer.title}" is now confirmed by Maruti Dreamkits Admin. Note: ${reason}`;
      notifType = 'success';
    }

    addNotification(offer.nurse_id, notifTitle, notifBody, notifType, '/nurse/duties');
    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      offer.nurse_id,
      `APPLICATION_STATUS_${status.toUpperCase().replace(/\s+/g, '_')}`,
      reason,
      { offerId, dutyId: offer.duty_id, dutyCode: offer.duty_code, from: offer.status, to: status }
    );
  });

  res.json({ ok: true, status, offerStatus: syncedOfferStatus });
});

export const confirmDutyOffer = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const offerId = Number(req.params.offerId);
  if (!Number.isInteger(offerId) || offerId <= 0) {
    throw new AppError(400, 'Invalid offer ID.', 'INVALID_ID');
  }

  const { reason, familyAgreed, familyAgreementNotes } = parseOrThrow(confirmOfferSchema, req.body);

  const offer = db
    .prepare(
      `SELECT o.*, d.duty_code, d.title, d.care_type, d.care_mode, d.duty_frequency,
              d.locality, d.city, d.shift_type, d.start_date, d.duration_days,
              d.daily_payout, d.show_compensation, d.care_notes, d.special_instructions,
              d.required_skills_json
       FROM duty_offers o
       JOIN duties d ON d.id = o.duty_id
       WHERE o.id = ?`
    )
    .get(offerId) as any;
  if (!offer) {
    throw new AppError(404, 'Offer not found.', 'NOT_FOUND');
  }

  if (offer.status === 'Assignment Confirmed' || offer.offer_status === 'Assignment Confirmed') {
    throw new AppError(
      409,
      'This duty offer has already been confirmed as an assignment. Duplicate confirmation is not permitted.',
      'DUPLICATE_ASSIGNMENT'
    );
  }

  assertApplicationTransition(offer.status, 'Assignment Confirmed', req.user!.role);

  const hasFamilyAgreement = offer.family_agreement_status === 'Agreed' || familyAgreed === true;
  if (!hasFamilyAgreement) {
    throw new AppError(
      409,
      'Family agreement must be recorded as "Agreed" before Admin can confirm the final assignment.',
      'FAMILY_AGREEMENT_REQUIRED'
    );
  }

  const createdAssignment = runInTransaction(() => {
    const assignment = createConfirmedAssignmentFromOffer({
      offerId,
      duty: {
        id: offer.duty_id,
        duty_code: offer.duty_code,
        title: offer.title,
        care_type: offer.care_type,
        care_mode: offer.care_mode,
        duty_frequency: offer.duty_frequency,
        locality: offer.locality,
        city: offer.city,
        shift_type: offer.shift_type,
        start_date: offer.start_date,
        duration_days: offer.duration_days,
        daily_payout: offer.daily_payout,
        show_compensation: offer.show_compensation,
        care_notes: offer.care_notes,
        special_instructions: offer.special_instructions,
        required_skills_json: offer.required_skills_json,
      },
      nurseId: offer.nurse_id,
      confirmedByUser: req.user!,
      reason,
    });

    db.prepare(
      `UPDATE duty_offers SET
        status = 'Assignment Confirmed',
        offer_status = 'Assignment Confirmed',
        family_agreement_status = 'Agreed',
        family_agreement_notes = CASE WHEN COALESCE(?, '') != '' THEN ? ELSE family_agreement_notes END,
        family_agreement_by = COALESCE(family_agreement_by, ?),
        family_agreement_at = COALESCE(family_agreement_at, datetime('now')),
        confirmed_at = datetime('now'),
        confirmed_by = ?,
        admin_note = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(familyAgreementNotes, familyAgreementNotes, req.user!.id, req.user!.id, reason, offerId);

    db.prepare("UPDATE duties SET status = 'Assigned', assigned_nurse_id = ? WHERE id = ?").run(
      offer.nurse_id,
      offer.duty_id
    );

    addNotification(
      offer.nurse_id,
      `Assignment Confirmed: ${offer.title}`,
      `Maruti Dreamkits Admin has confirmed your home-care assignment (${assignment.assignment_ref} / ${offer.duty_code}) following family agreement. Coordinator note: ${reason}`,
      'success',
      '/nurse/assignments'
    );
    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      offer.nurse_id,
      'DUTY_ASSIGNMENT_CONFIRMED',
      reason,
      {
        dutyId: offer.duty_id,
        dutyCode: offer.duty_code,
        offerId,
        assignmentId: assignment.id,
        assignmentRef: assignment.assignment_ref,
        familyAgreementStatus: 'Agreed',
      }
    );

    return assignment;
  });

  res.json({
    ok: true,
    status: 'Assignment Confirmed',
    offerStatus: 'Assignment Confirmed',
    familyAgreementStatus: 'Agreed',
    assignment: createdAssignment,
  });
});

export const sendAdminMessage = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = parseOrThrow(adminMessageSchema, req.body);

  const nurse = db
    .prepare("SELECT id, full_name FROM users WHERE id = ? AND role = 'nurse'")
    .get(data.nurse_id) as { id: number; full_name: string } | undefined;
  if (!nurse) {
    throw new AppError(404, 'Nurse account not found.', 'NOT_FOUND');
  }

  if (data.related_duty_id) {
    const dutyExists = db.prepare('SELECT id FROM duties WHERE id = ?').get(data.related_duty_id);
    if (!dutyExists) {
      throw new AppError(404, 'Related care opportunity not found.', 'NOT_FOUND');
    }
  }

  const created = runInTransaction(() => {
    const info = db
      .prepare(
        `INSERT INTO admin_messages (
          nurse_id, sender_id, sender_name, sender_role, category, subject, body, related_duty_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        data.nurse_id,
        req.user!.id,
        req.user!.full_name,
        req.user!.role,
        data.category,
        data.subject,
        data.body,
        data.related_duty_id ?? null
      );

    addNotification(
      data.nurse_id,
      `[${data.category}] ${data.subject}`,
      data.body.slice(0, 260),
      data.category === 'Profile Corrections' || data.category === 'Additional Documents' ? 'warning' : 'info',
      '/nurse/notifications'
    );
    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      data.nurse_id,
      'ADMIN_MESSAGE_SENT',
      `[${data.category}] ${data.subject}`,
      { messageId: info.lastInsertRowid, category: data.category, relatedDutyId: data.related_duty_id ?? null }
    );

    return db
      .prepare(
        `SELECT m.*, d.duty_code, d.title as duty_title
         FROM admin_messages m
         LEFT JOIN duties d ON d.id = m.related_duty_id
         WHERE m.id = ?`
      )
      .get(info.lastInsertRowid);
  });

  res.status(201).json({ ok: true, message: created });
});

export const listAdminMessages = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseId = Number(req.query.nurseId || 0);
  const category = String(req.query.category || '').trim();

  const where: string[] = ['1=1'];
  const params: unknown[] = [];

  if (Number.isInteger(nurseId) && nurseId > 0) {
    where.push('m.nurse_id = ?');
    params.push(nurseId);
  }
  if (category && category !== 'All') {
    where.push('m.category = ?');
    params.push(category);
  }

  const messages = db
    .prepare(
      `SELECT m.*, u.full_name as nurse_name, u.mobile as nurse_mobile,
              d.duty_code, d.title as duty_title
       FROM admin_messages m
       JOIN users u ON u.id = m.nurse_id
       LEFT JOIN duties d ON d.id = m.related_duty_id
       WHERE ${where.join(' AND ')}
       ORDER BY m.created_at DESC, m.id DESC
       LIMIT 60`
    )
    .all(...params);

  res.json({ ok: true, messages });
});

export const listAdminSupportTickets = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const tickets = db
    .prepare(
      `SELECT s.*, u.full_name as nurse_name, u.mobile as nurse_mobile, u.email as nurse_email
       FROM support_messages s
       JOIN users u ON u.id = s.user_id
       ORDER BY s.created_at DESC`
    )
    .all();
  res.json({ ok: true, tickets });
});

export const replySupportTicket = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const ticketId = Number(req.params.ticketId);
  if (!Number.isInteger(ticketId) || ticketId <= 0) {
    throw new AppError(400, 'Invalid ticket ID.', 'INVALID_ID');
  }

  const { reply } = parseOrThrow(supportReplySchema, req.body);
  const ticket = db.prepare('SELECT * FROM support_messages WHERE id = ?').get(ticketId) as any;
  if (!ticket) {
    throw new AppError(404, 'Support ticket not found.', 'NOT_FOUND');
  }

  runInTransaction(() => {
    db.prepare("UPDATE support_messages SET admin_reply = ?, status = 'Resolved' WHERE id = ?").run(reply, ticketId);

    addNotification(ticket.user_id, `Support Reply: ${ticket.subject}`, reply, 'info', '/nurse/help');
    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      ticket.user_id,
      'SUPPORT_TICKET_REPLIED',
      reply,
      { ticketId }
    );
  });

  res.json({ ok: true });
});

export const listStaffUsers = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const staff = db
    .prepare(
      `SELECT id, role, full_name, email, mobile, is_active, created_at, last_login_at
       FROM users
       WHERE role IN ('admin', 'clinical_reviewer')
       ORDER BY role ASC, created_at ASC`
    )
    .all();
  res.json({ ok: true, staff });
});

export const createStaffUser = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = parseOrThrow(createStaffSchema, req.body);

  const existing = db.prepare('SELECT id FROM users WHERE email = ? OR mobile = ?').get(data.email, data.mobile);
  if (existing) {
    throw new AppError(409, 'A user with this email or mobile already exists.', 'ACCOUNT_EXISTS');
  }

  const staff = runInTransaction(() => {
    const info = db
      .prepare(
        'INSERT INTO users (role, full_name, email, mobile, password_hash, is_verified_otp, is_active) VALUES (?, ?, ?, ?, ?, 1, 1)'
      )
      .run(data.role, data.fullName, data.email, data.mobile, hashPasswordSync(data.password));

    const created = db
      .prepare('SELECT id, role, full_name, email, mobile, is_active, created_at FROM users WHERE id = ?')
      .get(info.lastInsertRowid);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      null,
      'STAFF_ACCOUNT_CREATED',
      `Created ${data.role} account for ${data.fullName} (${data.email})`,
      { staffUserId: info.lastInsertRowid, role: data.role }
    );

    return created;
  });

  res.status(201).json({ ok: true, staff });
});

export const updateStaffUserRole = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const targetUserId = Number(req.params.userId);
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    throw new AppError(400, 'Invalid user ID.', 'INVALID_ID');
  }

  const data = parseOrThrow(updateRoleSchema, req.body);
  const target = db
    .prepare('SELECT id, role, full_name, email, is_active FROM users WHERE id = ?')
    .get(targetUserId) as any;
  if (!target) {
    throw new AppError(404, 'User not found.', 'NOT_FOUND');
  }

  if (targetUserId === req.user!.id && (data.role !== 'admin' || data.is_active === false)) {
    throw new AppError(
      400,
      'You cannot remove your own Admin privileges or deactivate your own account.',
      'SELF_LOCKOUT_PREVENTED'
    );
  }

  if (target.role === 'admin' && (data.role !== 'admin' || data.is_active === false)) {
    const activeAdmins = db
      .prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin' AND is_active = 1")
      .get() as { c: number };
    if (activeAdmins.c <= 1) {
      throw new AppError(400, 'At least one active Admin account must remain.', 'LAST_ADMIN_PROTECTED');
    }
  }

  const updated = runInTransaction(() => {
    const nextActive = data.is_active === undefined ? target.is_active : data.is_active ? 1 : 0;
    db.prepare('UPDATE users SET role = ?, is_active = ? WHERE id = ?').run(data.role, nextActive, targetUserId);
    if (!nextActive) {
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetUserId);
    }

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      null,
      'USER_ROLE_UPDATED',
      `Updated ${target.email} from ${target.role} to ${data.role} (active=${Boolean(nextActive)})`,
      { targetUserId, fromRole: target.role, toRole: data.role, isActive: Boolean(nextActive) }
    );

    return db
      .prepare('SELECT id, role, full_name, email, mobile, is_active, created_at, last_login_at FROM users WHERE id = ?')
      .get(targetUserId);
  });

  res.json({ ok: true, user: updated });
});

export const listSubscriptionPlansController = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  res.json({ ok: true, plans: getSubscriptionPlans() });
});

export const updateSubscriptionPlanController = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const code = String(req.params.code || '').trim().toLowerCase();
  if (code !== 'free' && code !== 'pro') {
    throw new AppError(400, 'Invalid subscription plan code (expected "free" or "pro").', 'INVALID_PLAN_CODE');
  }

  const data = parseOrThrow(subscriptionPlanUpdateSchema, req.body);

  const updated = runInTransaction(() => {
    db.prepare(
      `UPDATE subscription_plans SET
        name = ?,
        monthly_price_inr = ?,
        monthly_application_limit = ?,
        expanded_opportunity_access = ?,
        priority_alerts = ?,
        description = ?,
        features_json = ?,
        is_active = ?,
        updated_by = ?,
        updated_at = datetime('now')
       WHERE code = ?`
    ).run(
      data.name,
      data.monthly_price_inr,
      data.monthly_application_limit,
      data.expanded_opportunity_access ? 1 : 0,
      data.priority_alerts ? 1 : 0,
      data.description,
      JSON.stringify(data.features),
      data.is_active ? 1 : 0,
      req.user!.id,
      code
    );

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      null,
      'SUBSCRIPTION_PLAN_UPDATED',
      `Updated ${code.toUpperCase()} subscription plan ("${data.name}": ₹${data.monthly_price_inr}/mo, limit=${data.monthly_application_limit === -1 ? 'Unlimited' : data.monthly_application_limit}/mo)`,
      { code, ...data }
    );

    return getSubscriptionPlans().find((p) => p.code === code);
  });

  res.json({ ok: true, plan: updated, plans: getSubscriptionPlans() });
});

export const assignNurseSubscriptionController = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nurseId = Number(req.params.userId);
  if (!Number.isInteger(nurseId) || nurseId <= 0) {
    throw new AppError(400, 'Invalid nurse ID.', 'INVALID_ID');
  }

  const data = parseOrThrow(assignNurseSubscriptionSchema, req.body);
  const nurse = db
    .prepare("SELECT id, full_name FROM users WHERE id = ? AND role = 'nurse'")
    .get(nurseId) as { id: number; full_name: string } | undefined;
  if (!nurse) {
    throw new AppError(404, 'Nurse not found.', 'NOT_FOUND');
  }

  const entitlement = runInTransaction(() => {
    db.prepare(
      `INSERT INTO nurse_subscriptions (user_id, plan_code, status, starts_at, expires_at, assigned_by, notes, updated_at)
       VALUES (?, ?, ?, datetime('now'), ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         plan_code = excluded.plan_code,
         status = excluded.status,
         expires_at = excluded.expires_at,
         assigned_by = excluded.assigned_by,
         notes = excluded.notes,
         updated_at = datetime('now')`
    ).run(nurseId, data.plan_code, data.status, data.expires_at || null, req.user!.id, data.notes);

    // Explicitly update legacy label on nurse_profiles for consistency (never alters any active duty assignments!)
    const nextEntitlement = getNurseSubscriptionEntitlement(nurseId);
    db.prepare("UPDATE nurse_profiles SET subscription_status = ?, updated_at = datetime('now') WHERE user_id = ?").run(
      nextEntitlement.planName,
      nurseId
    );

    addNotification(
      nurseId,
      `Subscription Plan Updated: ${nextEntitlement.planName}`,
      `Your portal plan is now ${nextEntitlement.planName} (${nextEntitlement.monthlyLimit < 0 ? 'Unlimited' : nextEntitlement.monthlyLimit} applications/month). Subscription plans do not bypass clinical verification or guarantee duty assignments, and active confirmed assignments are never affected.`,
      'info',
      '/nurse/duties'
    );
    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      nurseId,
      'NURSE_SUBSCRIPTION_UPDATED',
      `Set ${nurse.full_name} subscription to ${data.plan_code} (${data.status}${data.expires_at ? `, expires ${data.expires_at}` : ''}). ${data.notes || ''}`,
      { nurseId, ...data }
    );

    return nextEntitlement;
  });

  res.json({ ok: true, subscription: entitlement });
});
