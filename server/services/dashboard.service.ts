import { db } from '../db/connection';
import { getRecentAuditLogs } from './audit.service';

export interface AdminDashboardMetrics {
  // Standardized 11 foundation structures (recentAuditActivities returned alongside metrics)
  registeredNurses: number;
  newRegistrations: number;
  profilesUnderReview: number;
  correctionRequests: number;
  approvedNurses: number;
  pendingVerification: number;
  openCareOpportunities: number;
  newApplications: number;
  dutyOffers: number;
  confirmedAssignments: number;

  // Operational secondary counts & legacy UI aliases
  totalNurses: number;
  draftOrIncomplete: number;
  rejectedOrSuspended: number;
  underReview: number;
  pendingReview: number;
  correctionRequired: number;
  approved: number;
  policePending: number;
  badgeInProgress: number;
  pendingAssessments: number;
  highRiskFlags: number;
  verifiedBadges: number;
  verifiedBadgeCount: number;
  openDuties: number;
  openSupportTickets: number;
  staffCounts: {
    admins: number;
    clinicalReviewers: number;
  };
  profileStatusBreakdown: Record<string, number>;
  verificationStatusBreakdown: Record<string, number>;
  applicationStatusBreakdown: Record<string, number>;
}

function scalarCount(sql: string, ...params: unknown[]): number {
  const row = db.prepare(sql).get(...params) as { c: number } | undefined;
  return Number(row?.c || 0);
}

function groupCounts(sql: string): Record<string, number> {
  const rows = db.prepare(sql).all() as { k: string; c: number }[];
  const out: Record<string, number> = {};
  for (const r of rows) {
    if (r.k) out[r.k] = Number(r.c || 0);
  }
  return out;
}

export function getAdminDashboardData() {
  const registeredNurses = scalarCount("SELECT COUNT(*) as c FROM users WHERE role = 'nurse'");
  const newRegistrations = scalarCount(
    "SELECT COUNT(*) as c FROM users WHERE role = 'nurse' AND created_at >= datetime('now', '-7 days')"
  );
  const profilesUnderReview = scalarCount(
    "SELECT COUNT(*) as c FROM nurse_profiles WHERE application_status IN ('Submitted', 'Under Review')"
  );
  const correctionRequests = scalarCount(
    "SELECT COUNT(*) as c FROM nurse_profiles WHERE application_status = 'Correction Required'"
  );
  const approvedNurses = scalarCount(
    "SELECT COUNT(*) as c FROM nurse_profiles WHERE application_status = 'Approved'"
  );
  const draftOrIncomplete = scalarCount(
    "SELECT COUNT(*) as c FROM nurse_profiles WHERE application_status IN ('Draft', 'Incomplete')"
  );
  const rejectedOrSuspended = scalarCount(
    "SELECT COUNT(*) as c FROM nurse_profiles WHERE application_status IN ('Rejected', 'Suspended')"
  );

  const pendingVerification = scalarCount(
    "SELECT COUNT(*) as c FROM nurse_profiles WHERE verification_status IN ('Pending', 'In Progress', 'Issue Found', 'Expired')"
  );

  const openCareOpportunities = scalarCount("SELECT COUNT(*) as c FROM duties WHERE status IN ('Open', 'Offered')");
  const newApplications = scalarCount(
    "SELECT COUNT(*) as c FROM duty_offers WHERE status IN ('Submitted', 'Under Admin Review', 'Under Review', 'Shortlisted')"
  );
  const dutyOffers = scalarCount(
    "SELECT COUNT(*) as c FROM duty_offers WHERE status IN ('Duty Offer Received', 'Offer Received', 'Pending', 'Accepted', 'Clarification Requested')"
  );
  const confirmedAssignments = scalarCount(
    "SELECT COUNT(*) as c FROM duty_offers WHERE status IN ('Assignment Confirmed', 'Confirmed')"
  );

  const policePending = scalarCount(
    "SELECT COUNT(*) as c FROM police_verifications WHERE status IN ('Consent Submitted', 'In Progress', 'Additional Information Required')"
  );
  const badgeInProgress = scalarCount(
    "SELECT COUNT(*) as c FROM badge_applications WHERE badge_status IN ('Payment Pending', 'Assessment Booking Required', 'Assessment Scheduled', 'Under Assessment')"
  );
  const pendingAssessments = scalarCount(
    "SELECT COUNT(*) as c FROM badge_applications WHERE badge_status IN ('Assessment Scheduled', 'Under Assessment') OR assessment_status IN ('Slot Booked', 'Under Assessment')"
  );
  const highRiskFlags = scalarCount(
    "SELECT COUNT(*) as c FROM ai_screenings WHERE risk_level = 'High'"
  );
  const verifiedBadgeCount = scalarCount(
    "SELECT COUNT(*) as c FROM badge_applications WHERE badge_status = 'Verified'"
  );
  const openSupportTickets = scalarCount(
    "SELECT COUNT(*) as c FROM support_messages WHERE status = 'Open'"
  );

  const admins = scalarCount("SELECT COUNT(*) as c FROM users WHERE role = 'admin' AND is_active = 1");
  const clinicalReviewers = scalarCount(
    "SELECT COUNT(*) as c FROM users WHERE role = 'clinical_reviewer' AND is_active = 1"
  );

  const profileStatusBreakdown = groupCounts(
    'SELECT application_status as k, COUNT(*) as c FROM nurse_profiles GROUP BY application_status'
  );
  const verificationStatusBreakdown = groupCounts(
    'SELECT verification_status as k, COUNT(*) as c FROM nurse_profiles GROUP BY verification_status'
  );
  const applicationStatusBreakdown = groupCounts(
    'SELECT status as k, COUNT(*) as c FROM duty_offers GROUP BY status'
  );

  const recentAuditActivities = getRecentAuditLogs(15);

  const recentSupport = db
    .prepare(
      `SELECT s.*, u.full_name as nurse_name, u.mobile as nurse_mobile
       FROM support_messages s
       JOIN users u ON u.id = s.user_id
       ORDER BY s.created_at DESC
       LIMIT 10`
    )
    .all();

  const metrics: AdminDashboardMetrics = {
    registeredNurses,
    newRegistrations,
    profilesUnderReview,
    correctionRequests,
    approvedNurses,
    pendingVerification,
    openCareOpportunities,
    newApplications,
    dutyOffers,
    confirmedAssignments,

    totalNurses: registeredNurses,
    draftOrIncomplete,
    rejectedOrSuspended,
    underReview: profilesUnderReview,
    pendingReview: profilesUnderReview,
    correctionRequired: correctionRequests,
    approved: approvedNurses,
    policePending,
    badgeInProgress,
    pendingAssessments,
    highRiskFlags,
    verifiedBadges: verifiedBadgeCount,
    verifiedBadgeCount,
    openDuties: openCareOpportunities,
    openSupportTickets,
    staffCounts: { admins, clinicalReviewers },
    profileStatusBreakdown,
    verificationStatusBreakdown,
    applicationStatusBreakdown,
  };

  return {
    metrics,
    recentAuditActivities,
    recentAudit: recentAuditActivities,
    recentSupport,
  };
}
