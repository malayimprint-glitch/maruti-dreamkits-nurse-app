import { db } from '../db/connection';

export interface AdminDashboardFilters {
  dateRange?: string; // '7d' | '30d' | '90d' | 'all'
  fromDate?: string;  // YYYY-MM-DD
  toDate?: string;    // YYYY-MM-DD
  q?: string;
  auditRole?: string;
  auditAction?: string;
  includeEnquiries?: boolean;
}

export interface AdminDashboardMetrics {
  // Complete 16 Prompt 4 dynamic metrics (recentAuditActivities returned alongside metrics)
  registeredNurses: number;
  newRegistrations: number;
  profilesUnderReview: number;
  correctionRequests: number;
  approvedNurses: number;
  rejectedOrSuspended: number;
  documentsPendingReview: number;
  policePending: number;
  badgePaymentPending: number;
  assessmentsScheduled: number;
  openCareOpportunities: number;
  newApplications: number;
  shortlistedNurses: number;
  pendingDutyOffers: number;
  confirmedAssignments: number;

  // Secondary counts & legacy UI aliases
  pendingVerification: number;
  dutyOffers: number;
  totalNurses: number;
  draftOrIncomplete: number;
  underReview: number;
  pendingReview: number;
  correctionRequired: number;
  approved: number;
  badgeInProgress: number;
  pendingAssessments: number;
  highRiskFlags: number;
  verifiedBadges: number;
  verifiedBadgeCount: number;
  openDuties: number;
  openSupportTickets: number;
  highRiskOpportunities: number;
  clinicalReviewsPending: number;
  agencyEnquiriesNew?: number;
  agencyEnquiriesTotal?: number;
  familyEnquiriesNew?: number;
  familyEnquiriesTotal?: number;
  staffCounts: {
    admins: number;
    clinicalReviewers: number;
  };
  profileStatusBreakdown: Record<string, number>;
  verificationStatusBreakdown: Record<string, number>;
  applicationStatusBreakdown: Record<string, number>;
  offerStatusBreakdown: Record<string, number>;
}

function scalarCount(sql: string, ...params: unknown[]): number {
  const row = db.prepare(sql).get(...params) as { c: number } | undefined;
  return Number(row?.c || 0);
}

function groupCounts(sql: string, ...params: unknown[]): Record<string, number> {
  const rows = db.prepare(sql).all(...params) as { k: string; c: number }[];
  const out: Record<string, number> = {};
  for (const r of rows) {
    if (r.k) out[r.k] = Number(r.c || 0);
  }
  return out;
}

function resolveDateWindow(filters: AdminDashboardFilters): {
  fromIso: string | null;
  toIso: string | null;
  activeRange: string;
} {
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  const rawFrom = String(filters.fromDate || '').trim();
  const rawTo = String(filters.toDate || '').trim();

  if (dateRegex.test(rawFrom) || dateRegex.test(rawTo)) {
    return {
      fromIso: dateRegex.test(rawFrom) ? `${rawFrom} 00:00:00` : null,
      toIso: dateRegex.test(rawTo) ? `${rawTo} 23:59:59` : null,
      activeRange: 'custom',
    };
  }

  const range = String(filters.dateRange || 'all').trim().toLowerCase();
  if (range === '7d' || range === '30d' || range === '90d') {
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const iso = cutoff.toISOString().slice(0, 19).replace('T', ' ');
    return { fromIso: iso, toIso: null, activeRange: range };
  }

  return { fromIso: null, toIso: null, activeRange: 'all' };
}

function buildDateClause(column: string, fromIso: string | null, toIso: string | null) {
  const parts: string[] = [];
  const params: unknown[] = [];
  if (fromIso) {
    parts.push(`${column} >= ?`);
    params.push(fromIso);
  }
  if (toIso) {
    parts.push(`${column} <= ?`);
    params.push(toIso);
  }
  return {
    clause: parts.length ? ` AND ${parts.join(' AND ')}` : '',
    params,
  };
}

export function getAdminDashboardData(filters: AdminDashboardFilters = {}) {
  const { fromIso, toIso, activeRange } = resolveDateWindow(filters);
  const q = String(filters.q || '').trim().toLowerCase();
  const auditRole = String(filters.auditRole || '').trim().toLowerCase();
  const auditAction = String(filters.auditAction || '').trim().toUpperCase();

  const userDate = buildDateClause('created_at', fromIso, toIso);
  const offerDate = buildDateClause('created_at', fromIso, toIso);

  const registeredNurses = scalarCount("SELECT COUNT(*) as c FROM users WHERE role = 'nurse'");
  const newRegistrations =
    fromIso || toIso
      ? scalarCount(`SELECT COUNT(*) as c FROM users WHERE role = 'nurse'${userDate.clause}`, ...userDate.params)
      : scalarCount("SELECT COUNT(*) as c FROM users WHERE role = 'nurse' AND created_at >= datetime('now', '-7 days')");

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
  const documentsPendingReview = scalarCount(
    "SELECT COUNT(*) as c FROM nurse_documents WHERE status IN ('Uploaded', 'Pending', 'In Progress') OR verification_status IN ('Pending', 'In Progress')"
  );
  const policePending = scalarCount(
    "SELECT COUNT(*) as c FROM police_verifications WHERE status IN ('Consent Submitted', 'In Progress', 'Additional Information Required')"
  );
  const badgePaymentPending = scalarCount(
    "SELECT COUNT(*) as c FROM badge_applications WHERE badge_status = 'Payment Pending' OR (payment_status IN ('Pending Verification', 'Paid') AND payment_verified = 0)"
  );
  const assessmentsScheduled = scalarCount(
    "SELECT COUNT(*) as c FROM badge_applications WHERE badge_status IN ('Assessment Scheduled', 'Under Assessment') OR assessment_status IN ('Slot Booked', 'Under Assessment')"
  );
  const badgeInProgress = scalarCount(
    "SELECT COUNT(*) as c FROM badge_applications WHERE badge_status IN ('Payment Pending', 'Assessment Booking Required', 'Assessment Scheduled', 'Under Assessment')"
  );
  const verifiedBadgeCount = scalarCount(
    "SELECT COUNT(*) as c FROM badge_applications WHERE badge_status = 'Verified'"
  );
  const highRiskFlags = scalarCount(
    "SELECT COUNT(*) as c FROM ai_screenings WHERE risk_level = 'High'"
  );

  const openCareOpportunities = scalarCount("SELECT COUNT(*) as c FROM duties WHERE status IN ('Open', 'Offered')");
  const highRiskOpportunities = scalarCount(
    "SELECT COUNT(*) as c FROM duties WHERE status IN ('Open', 'Offered') AND risk_classification = 'High-Risk Clinical Care'"
  );
  const clinicalReviewsPending = scalarCount(
    "SELECT COUNT(*) as c FROM duty_candidate_decisions WHERE clinical_review_status IN ('Pending Clinical Review', 'Further Assessment Needed')"
  );

  const newApplications = scalarCount(
    `SELECT COUNT(*) as c FROM duty_offers WHERE status IN ('Submitted', 'Under Admin Review', 'Under Review')${offerDate.clause}`,
    ...offerDate.params
  );
  const shortlistedNurses = scalarCount(
    `SELECT COUNT(*) as c FROM duty_offers WHERE status = 'Shortlisted'${offerDate.clause}`,
    ...offerDate.params
  );
  const pendingDutyOffers = scalarCount(
    `SELECT COUNT(*) as c FROM duty_offers
     WHERE (offer_status IN ('Draft', 'Sent', 'Viewed', 'Accepted') OR status IN ('Duty Offer Received', 'Offer Received', 'Pending', 'Accepted', 'Clarification Requested'))
       AND status NOT IN ('Assignment Confirmed', 'Confirmed', 'Declined', 'Withdrawn', 'Not Selected')
       AND COALESCE(offer_status, '') NOT IN ('Expired', 'Cancelled', 'Declined', 'Assignment Confirmed')${offerDate.clause}`,
    ...offerDate.params
  );
  const confirmedAssignments = scalarCount(
    `SELECT COUNT(*) as c FROM duty_offers WHERE (status IN ('Assignment Confirmed', 'Confirmed') OR offer_status = 'Assignment Confirmed')${offerDate.clause}`,
    ...offerDate.params
  );

  const openSupportTickets = scalarCount("SELECT COUNT(*) as c FROM support_messages WHERE status = 'Open'");

  const agencyEnquiriesNew = filters.includeEnquiries
    ? scalarCount("SELECT COUNT(*) as c FROM agency_demo_enquiries WHERE status = 'New'")
    : undefined;
  const agencyEnquiriesTotal = filters.includeEnquiries
    ? scalarCount('SELECT COUNT(*) as c FROM agency_demo_enquiries')
    : undefined;
  const familyEnquiriesNew = filters.includeEnquiries
    ? scalarCount("SELECT COUNT(*) as c FROM family_care_enquiries WHERE status = 'New'")
    : undefined;
  const familyEnquiriesTotal = filters.includeEnquiries
    ? scalarCount('SELECT COUNT(*) as c FROM family_care_enquiries')
    : undefined;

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
  const offerStatusBreakdown = groupCounts(
    "SELECT offer_status as k, COUNT(*) as c FROM duty_offers WHERE COALESCE(offer_status, '') != '' GROUP BY offer_status"
  );

  // Filtered recent audit activities
  const auditWhere: string[] = ['1=1'];
  const auditParams: unknown[] = [];
  if (fromIso) {
    auditWhere.push('a.created_at >= ?');
    auditParams.push(fromIso);
  }
  if (toIso) {
    auditWhere.push('a.created_at <= ?');
    auditParams.push(toIso);
  }
  if (auditRole && auditRole !== 'all') {
    auditWhere.push('lower(a.actor_role) = ?');
    auditParams.push(auditRole);
  }
  if (auditAction && auditAction !== 'ALL') {
    auditWhere.push('upper(a.action) LIKE ?');
    auditParams.push(`%${auditAction}%`);
  }
  if (q) {
    auditWhere.push(
      "(lower(a.action) LIKE ? OR lower(a.actor_name) LIKE ? OR lower(COALESCE(a.reason, '')) LIKE ? OR lower(COALESCE(u.full_name, '')) LIKE ?)"
    );
    auditParams.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }

  const recentAuditActivities = db
    .prepare(
      `SELECT a.*, u.full_name as target_nurse_name
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.target_nurse_id
       WHERE ${auditWhere.join(' AND ')}
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT 30`
    )
    .all(...auditParams);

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
    rejectedOrSuspended,
    documentsPendingReview,
    policePending,
    badgePaymentPending,
    assessmentsScheduled,
    openCareOpportunities,
    newApplications,
    shortlistedNurses,
    pendingDutyOffers,
    confirmedAssignments,

    pendingVerification,
    dutyOffers: pendingDutyOffers,
    totalNurses: registeredNurses,
    draftOrIncomplete,
    underReview: profilesUnderReview,
    pendingReview: profilesUnderReview,
    correctionRequired: correctionRequests,
    approved: approvedNurses,
    badgeInProgress,
    pendingAssessments: assessmentsScheduled,
    highRiskFlags,
    verifiedBadges: verifiedBadgeCount,
    verifiedBadgeCount,
    openDuties: openCareOpportunities,
    openSupportTickets,
    highRiskOpportunities,
    clinicalReviewsPending,
    ...(filters.includeEnquiries
      ? {
          agencyEnquiriesNew,
          agencyEnquiriesTotal,
          familyEnquiriesNew,
          familyEnquiriesTotal,
        }
      : {}),
    staffCounts: { admins, clinicalReviewers },
    profileStatusBreakdown,
    verificationStatusBreakdown,
    applicationStatusBreakdown,
    offerStatusBreakdown,
  };

  return {
    metrics,
    appliedFilters: {
      dateRange: activeRange,
      fromDate: filters.fromDate || '',
      toDate: filters.toDate || '',
      q: filters.q || '',
      auditRole: filters.auditRole || 'all',
      auditAction: filters.auditAction || '',
    },
    recentAuditActivities,
    recentAudit: recentAuditActivities,
    recentSupport,
  };
}
