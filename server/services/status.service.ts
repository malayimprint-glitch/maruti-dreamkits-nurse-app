import {
  type ApplicationStatus,
  DOCUMENT_TYPES,
  type ProfileStatus,
  type UserRole,
  type VerificationStatus,
} from '../config/constants';
import { db } from '../db/connection';
import { AppError } from '../utils/errors';

/**
 * Controlled backend state machine for Profile statuses:
 * Draft -> Incomplete -> Submitted -> Under Review -> Correction Required / Approved / Rejected -> Suspended
 */
export const PROFILE_TRANSITIONS: Record<ProfileStatus, readonly ProfileStatus[]> = {
  Draft: ['Draft', 'Incomplete', 'Submitted', 'Under Review'],
  Incomplete: ['Incomplete', 'Draft', 'Submitted', 'Under Review'],
  Submitted: ['Under Review', 'Correction Required', 'Approved', 'Rejected'],
  'Under Review': ['Under Review', 'Correction Required', 'Approved', 'Rejected', 'Suspended'],
  'Correction Required': ['Correction Required', 'Submitted', 'Under Review', 'Approved', 'Rejected', 'Suspended'],
  Approved: ['Approved', 'Correction Required', 'Suspended', 'Under Review'],
  Rejected: ['Rejected', 'Under Review', 'Correction Required', 'Approved'],
  Suspended: ['Suspended', 'Under Review', 'Approved', 'Rejected'],
};

/**
 * Controlled backend state machine for Care Duty Applications / Offers:
 */
export const APPLICATION_TRANSITIONS: Record<string, readonly ApplicationStatus[]> = {
  Submitted: ['Under Admin Review', 'Shortlisted', 'Not Selected', 'Withdrawn', 'Duty Offer Received'],
  'Under Admin Review': ['Under Admin Review', 'Shortlisted', 'Not Selected', 'Withdrawn', 'Duty Offer Received'],
  'Under Review': ['Under Admin Review', 'Shortlisted', 'Not Selected', 'Withdrawn', 'Duty Offer Received'],
  Shortlisted: ['Duty Offer Received', 'Not Selected', 'Withdrawn', 'Under Admin Review'],
  'Not Selected': ['Under Admin Review', 'Shortlisted'],
  Withdrawn: ['Duty Offer Received'],
  'Duty Offer Received': ['Accepted', 'Declined', 'Withdrawn', 'Not Selected'],
  'Offer Received': ['Accepted', 'Declined', 'Withdrawn', 'Duty Offer Received', 'Not Selected'],
  Pending: ['Accepted', 'Declined', 'Withdrawn', 'Duty Offer Received'],
  'Clarification Requested': ['Accepted', 'Declined', 'Withdrawn', 'Duty Offer Received'],
  Accepted: ['Assignment Confirmed', 'Withdrawn', 'Declined', 'Not Selected'],
  Declined: ['Duty Offer Received'],
  'Assignment Confirmed': ['Assignment Confirmed'],
  Confirmed: ['Assignment Confirmed'],
};

export function assertProfileTransition(
  currentStatus: ProfileStatus,
  nextStatus: ProfileStatus,
  actorRole: UserRole
) {
  // General account status transitions (Approve, Reject, Suspend, Reinstate) are Admin operational actions;
  // Clinical Reviewers submit formal Clinical Recommendations & skill/screening assessments.
  if (actorRole === 'clinical_reviewer' && !['Under Review', 'Correction Required'].includes(nextStatus)) {
    throw new AppError(
      403,
      `Clinical Reviewers submit clinical recommendations rather than directly marking accounts "${nextStatus}".`,
      'ROLE_TRANSITION_DENIED'
    );
  }
  if (actorRole === 'nurse' && !['Draft', 'Incomplete', 'Submitted', 'Under Review'].includes(nextStatus)) {
    throw new AppError(403, 'Nurses cannot directly set administrative profile statuses.', 'ROLE_TRANSITION_DENIED');
  }

  const allowed = PROFILE_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) {
    throw new AppError(
      409,
      `Invalid status transition from "${currentStatus}" to "${nextStatus}".`,
      'INVALID_STATUS_TRANSITION'
    );
  }
}

export function assertApplicationTransition(
  currentStatus: string,
  nextStatus: ApplicationStatus,
  actorRole: UserRole
) {
  if (actorRole === 'nurse') {
    const nurseAllowed: ApplicationStatus[] = ['Accepted', 'Declined', 'Withdrawn'];
    if (!nurseAllowed.includes(nextStatus)) {
      throw new AppError(
        403,
        'Nurses may only accept or decline duty offers, or withdraw an active application.',
        'ROLE_TRANSITION_DENIED'
      );
    }
    if (['Assignment Confirmed', 'Confirmed', 'Not Selected', 'Withdrawn'].includes(currentStatus)) {
      throw new AppError(
        409,
        `Cannot change status once application is "${currentStatus}". Contact Maruti Dreamkits coordinator.`,
        'LOCKED_APPLICATION_STATUS'
      );
    }
    if ((nextStatus === 'Accepted' || nextStatus === 'Declined') && !['Duty Offer Received', 'Offer Received', 'Pending', 'Clarification Requested'].includes(currentStatus)) {
      throw new AppError(
        409,
        `You can only ${nextStatus === 'Accepted' ? 'accept' : 'decline'} once Maruti Dreamkits sends a Duty Offer.`,
        'OFFER_NOT_RECEIVED'
      );
    }
  }

  const allowed = APPLICATION_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) {
    throw new AppError(
      409,
      `Invalid application transition from "${currentStatus}" to "${nextStatus}".`,
      'INVALID_STATUS_TRANSITION'
    );
  }
}

export function mapDocumentStatusToVerification(status: string): VerificationStatus {
  switch (status) {
    case 'Verified':
      return 'Verified';
    case 'Expired':
      return 'Expired';
    case 'Rejected':
    case 'Issue Found':
      return 'Issue Found';
    case 'In Progress':
      return 'In Progress';
    case 'Uploaded':
    case 'Pending':
      return 'Pending';
    default:
      return 'Not Started';
  }
}

export function mapPoliceStatusToVerification(status: string): VerificationStatus {
  switch (status) {
    case 'Verified':
      return 'Verified';
    case 'Failed':
    case 'Issue Found':
    case 'Additional Information Required':
      return 'Issue Found';
    case 'Initiated':
    case 'Pending Clearance':
    case 'In Progress':
      return 'In Progress';
    case 'Consent Submitted':
      return 'Pending';
    default:
      return 'Not Started';
  }
}

export function computeProfileCompletion(
  profile: any,
  refsCount: number,
  docs: any[],
  police: any,
  screening: any,
  nurseSkillsCount?: number
) {
  const step1Done = Boolean(
    profile?.dob && profile?.gender && profile?.current_address && profile?.city && profile?.state
  );
  const step2Done = Boolean(profile?.qualification);
  const skillsTotal = nurseSkillsCount !== undefined ? nurseSkillsCount : profile?.skills?.length || 0;
  const step3Done = skillsTotal > 0;
  const step4Done = Boolean(
    profile?.availability_type && profile?.travel_radius_km && (profile?.shift_preferences?.length || 0) > 0
  );
  const step5Done = Boolean(refsCount > 0 && profile?.health_declaration && profile?.conduct_declaration);

  const requiredDocKeys = DOCUMENT_TYPES.filter((d) => d.required).map((d) => d.key);
  const uploadedRequiredCount = requiredDocKeys.filter((k) =>
    docs.some((d) => d.doc_type === k && !['Rejected', 'Issue Found', 'Expired'].includes(d.status))
  ).length;
  const docsDone = uploadedRequiredCount === requiredDocKeys.length;
  const policeDone = Boolean(police?.consent_given && police?.status !== 'Not Started');
  const screeningDone = Boolean(screening?.completed_at);

  const steps = [step1Done, step2Done, step3Done, step4Done, step5Done, docsDone, policeDone, screeningDone];
  const percent = Math.round((steps.filter(Boolean).length / steps.length) * 100);
  const submissionStatus = profile?.application_status || 'Draft';

  return {
    percent,
    // Detailed 6-section onboarding breakdown
    personalDone: step1Done,
    professionalDone: step2Done && step5Done,
    skillsDone: step3Done,
    workPrefsDone: step4Done,
    documentsDone: docsDone,
    screeningDone,
    submissionStatus,
    // Legacy aliases preserved for existing components
    step1Done,
    step2Done,
    step3Done,
    step4Done,
    step5Done,
    docsDone,
    uploadedRequiredCount,
    totalRequiredDocs: requiredDocKeys.length,
    policeDone,
    readyToSubmit:
      step1Done && step2Done && step3Done && step4Done && step5Done && docsDone && policeDone && screeningDone,
  };
}

/**
 * Recomputes and persists the nurse's canonical verification_status
 * (Not Started | Pending | In Progress | Verified | Issue Found | Expired)
 * from live documents, police clearance, badge assessment, and profile state.
 */
export function recomputeNurseVerificationStatus(userId: number): VerificationStatus {
  const profile = db
    .prepare('SELECT application_status, registration_expiry FROM nurse_profiles WHERE user_id = ?')
    .get(userId) as { application_status: string; registration_expiry: string } | undefined;
  if (!profile) return 'Not Started';

  const docs = db
    .prepare('SELECT status, verification_status, expiry_date FROM nurse_documents WHERE user_id = ?')
    .all(userId) as { status: string; verification_status: string; expiry_date: string }[];
  const police = db
    .prepare('SELECT status, verification_status FROM police_verifications WHERE user_id = ?')
    .get(userId) as { status: string; verification_status: string } | undefined;
  const badge = db
    .prepare('SELECT badge_status, assessment_status, badge_expires_at FROM badge_applications WHERE user_id = ?')
    .get(userId) as { badge_status: string; assessment_status: string; badge_expires_at: string | null } | undefined;

  const today = new Date().toISOString().slice(0, 10);

  const hasExpiredDoc = docs.some(
    (d) =>
      d.verification_status === 'Expired' ||
      d.status === 'Expired' ||
      (d.expiry_date && d.expiry_date < today)
  );
  const badgeExpired = Boolean(badge?.badge_status === 'Expired' || (badge?.badge_expires_at && badge.badge_expires_at < today));
  const hasIssue =
    profile.application_status === 'Correction Required' ||
    docs.some((d) => ['Rejected', 'Issue Found'].includes(d.status) || d.verification_status === 'Issue Found') ||
    police?.status === 'Issue Found' ||
    police?.status === 'Additional Information Required' ||
    badge?.assessment_status === 'Failed' ||
    badge?.badge_status === 'Not Approved' ||
    badge?.badge_status === 'Suspended';

  let derived: VerificationStatus = 'Not Started';

  if (hasExpiredDoc || badgeExpired) {
    derived = 'Expired';
  } else if (hasIssue) {
    derived = 'Issue Found';
  } else if (
    profile.application_status === 'Approved' &&
    (badge?.badge_status === 'Verified' ||
      (docs.length > 0 && docs.every((d) => d.verification_status === 'Verified' || d.status === 'Verified')))
  ) {
    derived = 'Verified';
  } else if (
    profile.application_status === 'Under Review' ||
    ['Payment Pending', 'Assessment Booking Required', 'Assessment Scheduled', 'Under Assessment'].includes(
      badge?.badge_status || ''
    ) ||
    police?.status === 'In Progress'
  ) {
    derived = 'In Progress';
  } else if (
    profile.application_status === 'Submitted' ||
    docs.length > 0 ||
    (police && police.status !== 'Not Started')
  ) {
    derived = 'Pending';
  } else {
    derived = 'Not Started';
  }

  db.prepare("UPDATE nurse_profiles SET verification_status = ?, updated_at = datetime('now') WHERE user_id = ?").run(
    derived,
    userId
  );

  return derived;
}
