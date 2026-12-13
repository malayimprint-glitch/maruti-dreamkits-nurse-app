import { z } from 'zod';
import {
  ADMIN_MESSAGE_CATEGORIES,
  AGENCY_ENQUIRY_STATUSES,
  AGENCY_INTEREST_OPTIONS,
  AGENCY_ORG_TYPES,
  APPLICATION_STATUSES,
  BADGE_STATUSES,
  CLINICAL_RECOMMENDATIONS,
  COMMUNITY_CATEGORIES,
  CONSENT_DEFINITIONS,
  DOCUMENT_TYPES,
  DUTY_RISK_CLASSIFICATIONS,
  DUTY_STATUSES,
  FAMILY_AGREEMENT_STATUSES,
  FAMILY_CARE_CATEGORIES,
  FAMILY_DUTY_TYPES,
  FAMILY_ENQUIRY_STATUSES,
  POLICE_STATUSES,
  PRIVACY_REQUEST_STATUSES,
  PRIVACY_REQUEST_TYPES,
  PROFILE_STATUSES,
  SCREENING_REVIEW_STATUSES,
  SKILL_ASSESSMENT_STATUSES,
  USER_ROLES,
  VERIFICATION_STATUSES,
} from '../config/constants';
import { AppError } from '../utils/errors';

const docTypeKeys = DOCUMENT_TYPES.map((d) => d.key) as [string, ...string[]];

const strongStaffPasswordSchema = z
  .string()
  .min(12, 'Staff / Admin password must be at least 12 characters long.')
  .max(128)
  .refine(
    (v) => /[A-Z]/.test(v) && /[a-z]/.test(v) && /\d/.test(v) && /[^A-Za-z0-9]/.test(v),
    'Staff / Admin password must include uppercase, lowercase, a number, and a special character.'
  );

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full legal name.').max(120),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  mobile: z
    .string()
    .transform((v) => v.replace(/\D/g, '').slice(-10))
    .refine((v) => v.length === 10, 'Please enter a valid 10-digit Indian mobile number.'),
  password: z.string().min(8, 'Password must be at least 8 characters long.').max(128),
  consentTermsPrivacy: z
    .boolean()
    .refine((v) => v === true, 'Please accept the Terms of Use and Privacy Policy to register.'),
  consentDataProcessing: z
    .boolean()
    .refine((v) => v === true, 'Please confirm consent to process your personal and verification data.'),
  consentOptionalComms: z.boolean().optional().default(false),
  referralCode: z.string().trim().max(40).optional().default(''),
  recruitmentSource: z.string().trim().max(80).optional().default(''),
});

export const resendOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
});

export const verifyOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  otp: z.string().trim().regex(/^\d{6}$/, 'Please enter the 6-digit verification code.'),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or mobile number is required.'),
  password: z.string().min(1, 'Password is required.'),
});

export const staffLoginSchema = z.object({
  email: z.string().trim().toLowerCase().optional().default(''),
  password: z.string().min(1, 'Password or passcode is required.'),
});

export const adminClaimSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional().default('Maruti Dreamkits Admin'),
  email: z.string().trim().toLowerCase().email('Please provide a valid Admin email address.'),
  password: strongStaffPasswordSchema,
});

export const createStaffSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  email: z.string().trim().toLowerCase().email('Valid email address is required.'),
  mobile: z
    .string()
    .transform((v) => v.replace(/\D/g, '').slice(-10))
    .refine((v) => v.length === 10, 'Valid 10-digit mobile number is required.'),
  role: z.enum(['clinical_reviewer', 'admin'] as const),
  password: strongStaffPasswordSchema,
});

export const referenceSchema = z.object({
  ref_name: z.string().trim().min(2, 'Reference name is required.').max(120),
  designation: z.string().trim().max(120).optional().default('Supervisor'),
  organization: z.string().trim().min(2, 'Hospital or organization is required.').max(160),
  phone: z.string().trim().min(7, 'Contact phone is required.').max(20),
  relationship: z.string().trim().max(80).optional().default('Professional Reference'),
});

export const documentUploadMetaSchema = z.object({
  docType: z.enum(docTypeKeys, { message: 'Invalid document category.' }),
  expiryDate: z.string().trim().max(30).optional().default(''),
});

export const policeConsentSchema = z.object({
  consent_given: z.boolean().refine((v) => v === true, 'Explicit police verification consent is required.'),
  current_address: z.string().trim().min(5, 'Current residential address is required.').max(400),
  permanent_address: z.string().trim().min(5, 'Permanent residential address is required.').max(400),
  previous_address: z.string().trim().max(400).optional().default(''),
  residence_duration: z.string().trim().max(80).optional().default(''),
  police_station: z.string().trim().max(120).optional().default(''),
  supporting_evidence: z.string().trim().max(400).optional().default(''),
});

export const submitApplicationSchema = z.object({
  confirmAuthentic: z.boolean().refine((v) => v === true, 'Please confirm document authenticity.'),
  confirmVerificationConsent: z.boolean().refine((v) => v === true, 'Please confirm verification consent.'),
  confirmTerms: z.boolean().refine((v) => v === true, 'Please accept platform guidelines.'),
});

export const badgePaySchema = z.object({
  paymentMethod: z.string().trim().max(80).optional().default('UPI'),
  transactionRef: z.string().trim().min(4, 'Please enter your UPI/bank transaction reference number.').max(120).optional().default(''),
  policyAgreed: z
    .boolean()
    .refine(
      (v) => v === true,
      'Please confirm you understand the assessment fee covers verification & practical assessment and does not automatically guarantee badge approval.'
    ),
});

export const verifyBadgePaymentSchema = z.object({
  approved: z.boolean(),
  note: z.string().trim().min(4, 'Please provide a verification note (at least 4 characters).').max(1000),
});

export const badgeScheduleSchema = z.object({
  slot_date: z.string().trim().min(8, 'Please select an assessment date.'),
  slot_time: z.string().trim().min(3, 'Please select a time slot.'),
  assessment_centre: z.string().trim().min(3, 'Please select a Maruti Dreamkits centre.'),
  assessment_mode: z.string().trim().max(80).optional().default('In-Person Centre Visit'),
});

export const nurseOfferRespondSchema = z.object({
  action: z.enum(['accept', 'decline', 'withdraw', 'clarify']),
  note: z.string().trim().max(500).optional().default(''),
});

export const communityPostSchema = z.object({
  category: z.enum(COMMUNITY_CATEGORIES, { message: 'Select a valid community category.' }),
  title: z.string().trim().min(6, 'Title must be at least 6 characters.').max(180),
  body: z.string().trim().min(15, 'Message must be at least 15 characters.').max(3000),
});

export const communityCommentSchema = z.object({
  body: z.string().trim().min(3, 'Please write a comment before posting.').max(1500),
});

export const supportTicketSchema = z.object({
  subject: z.string().trim().min(4, 'Please provide a clear subject.').max(160),
  category: z.string().trim().min(2).max(80).optional().default('General Help'),
  message: z.string().trim().min(10, 'Please describe how we can help (10+ characters).').max(2000),
});

export const profileDecisionSchema = z.object({
  status: z.enum(PROFILE_STATUSES),
  reason: z.string().trim().min(5, 'A clear written reason (at least 5 characters) is mandatory for every decision.').max(1000),
  isReinstate: z.boolean().optional().default(false),
});

export const clinicalRecommendationSchema = z.object({
  recommendation: z.enum(CLINICAL_RECOMMENDATIONS),
  notes: z.string().trim().min(5, 'Clinical justification notes (at least 5 characters) are required.').max(1500),
});

export const assessSkillSchema = z.object({
  assessment_status: z.enum(SKILL_ASSESSMENT_STATUSES),
  reviewer_remarks: z.string().trim().max(1000).optional().default(''),
});

export const reviewScreeningSchema = z.object({
  reviewer_status: z.enum(SCREENING_REVIEW_STATUSES),
  reviewer_remarks: z.string().trim().min(4, 'Please enter reviewer remarks (4+ characters).').max(1200),
  further_action_required: z.string().trim().max(600).optional().default(''),
});

export const documentReviewSchema = z.object({
  status: z.enum(['Verified', 'Rejected', 'Issue Found', 'Expired', 'In Progress', 'Pending']),
  comment: z.string().trim().max(1000).optional().default(''),
});

export const policeAdminUpdateSchema = z.object({
  status: z.enum(POLICE_STATUSES),
  reviewer_remarks: z.string().trim().max(1000).optional().default(''),
  admin_internal_notes: z.string().trim().max(1000).optional().default(''),
  supporting_evidence: z.string().trim().max(400).optional().default(''),
  reason: z.string().trim().max(1000).optional().default(''),
});

export const badgeAssessSchema = z.object({
  assessment_status: z.enum([
    'Not Started',
    'Slot Booked',
    'Under Assessment',
    'Completed - Passed',
    'Completed - Retest Needed',
    'Failed',
  ]),
  badge_status: z.enum(BADGE_STATUSES),
  score_knowledge: z.coerce.number().min(0).max(100).nullable().optional(),
  score_practical: z.coerce.number().min(0).max(100).nullable().optional(),
  score_communication: z.coerce.number().min(0).max(100).nullable().optional(),
  score_safety: z.coerce.number().min(0).max(100).nullable().optional(),
  assessor_name: z.string().trim().max(120).optional().default(''),
  assessor_notes: z.string().trim().min(5, 'Assessor notes/justification (5+ characters) are required.').max(1500),
  verification_level: z.string().trim().max(120).optional().default('Standard Home Care'),
  approved_services: z.array(z.string().trim()).optional().default([]),
});

export const platformSettingsSchema = z.object({
  verified_badge_fee_inr: z.coerce.number().int().min(0).max(25000),
  verified_badge_validity_days: z.coerce.number().int().min(30).max(1825),
});

export const verificationRuleUpdateSchema = z.object({
  risk_level: z.enum(['Low', 'Medium', 'High']),
  requires_verified_badge: z.boolean(),
  min_qualification: z.string().trim().max(80).optional().default('Any'),
  min_experience_years: z.coerce.number().min(0).max(30).optional().default(0),
  requires_skill_evidence: z.boolean(),
  requires_competency_assessment: z.boolean(),
  requires_council_registration: z.boolean(),
  requires_police_verified: z.boolean(),
  notes: z.string().trim().max(600).optional().default(''),
});

export const createDutySchema = z.object({
  title: z.string().trim().min(4, 'Opportunity title is required.').max(160),
  care_type: z.string().trim().max(80).optional().default('General & Elderly Home Care'),
  care_mode: z.string().trim().max(80).optional().default('12-Hour Duty'),
  duty_frequency: z.string().trim().max(100).optional().default('Continuous 12-Hour Shift'),
  risk_classification: z.enum(DUTY_RISK_CLASSIFICATIONS).optional().default('Basic Assistance'),
  locality: z.string().trim().min(2, 'General locality is required.').max(120),
  city: z.string().trim().min(2, 'City is required.').max(100),
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
  shift_type: z.string().trim().max(80).optional().default('12-Hour Day'),
  start_date: z.string().trim().min(8, 'Expected start date is required.').max(30),
  duration_days: z.coerce.number().int().min(1).max(730).optional().default(7),
  daily_payout: z.coerce.number().int().min(200).max(50000).optional().default(1300),
  show_compensation: z.boolean().optional().default(true),
  status: z.enum(DUTY_STATUSES).optional().default('Open'),
  min_qualification: z.string().trim().max(80).optional().default('Any'),
  min_experience_years: z.coerce.number().min(0).max(30).optional().default(0),
  required_skills: z.array(z.string()).optional().default([]),
  require_skill_evidence: z.boolean().optional().default(false),
  require_competency_assessment: z.boolean().optional().default(false),
  require_verified_badge: z.boolean().optional().default(false),
  require_police_verified: z.boolean().optional().default(false),
  require_council_registration: z.boolean().optional().default(false),
  care_notes: z.string().trim().max(2000).optional().default(''),
  special_instructions: z.string().trim().max(2000).optional().default(''),
  // Admin-only protected family/patient fields (never exposed to nurses)
  family_contact_name: z.string().trim().max(160).optional().default(''),
  family_phone: z.string().trim().max(30).optional().default(''),
  exact_address: z.string().trim().max(400).optional().default(''),
  patient_private_notes: z.string().trim().max(2000).optional().default(''),
});

export const dutyRiskUpdateSchema = z.object({
  risk_classification: z.enum(DUTY_RISK_CLASSIFICATIONS),
  min_qualification: z.string().trim().max(80).optional(),
  min_experience_years: z.coerce.number().min(0).max(30).optional(),
  require_skill_evidence: z.boolean().optional(),
  require_competency_assessment: z.boolean().optional(),
  require_verified_badge: z.boolean().optional(),
  require_police_verified: z.boolean().optional(),
  require_council_registration: z.boolean().optional(),
  clinical_review_status: z
    .enum(['Not Required', 'Pending Clinical Review', 'Clinically Cleared', 'Clinical Changes Requested'])
    .optional(),
  clinical_review_notes: z.string().trim().min(4, 'Please enter a brief clinical/risk review note (4+ chars).').max(1200),
});

export const matchingWeightsSchema = z
  .object({
    experience: z.coerce.number().int().min(0).max(100),
    skill_evidence: z.coerce.number().int().min(0).max(100),
    qualifications: z.coerce.number().int().min(0).max(100),
    location: z.coerce.number().int().min(0).max(100),
    availability: z.coerce.number().int().min(0).max(100),
    performance: z.coerce.number().int().min(0).max(100),
  })
  .refine(
    (w) => w.experience + w.skill_evidence + w.qualifications + w.location + w.availability + w.performance === 100,
    'Matching weights must sum to exactly 100%.'
  );

export const candidateActionSchema = z.object({
  action: z.enum(['shortlist', 'exclude', 'request_evidence', 'refer_clinical_review', 'add_remark']),
  reason: z.string().trim().min(4, 'Please enter a written reason / remark (at least 4 characters).').max(1200),
  isOverride: z.boolean().optional().default(false),
});

export const clinicalDutyReviewSchema = z.object({
  decision: z.enum(['Recommend Approval', 'Further Assessment Needed', 'Pending Clinical Review', 'Not Cleared']),
  remarks: z.string().trim().min(5, 'Clinical review justification (at least 5 characters) is mandatory.').max(1500),
});

export const applyOpportunitySchema = z.object({
  note: z.string().trim().max(800).optional().default(''),
});

export const withdrawApplicationSchema = z.object({
  note: z.string().trim().max(500).optional().default(''),
});

export const subscriptionPlanUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  monthly_price_inr: z.coerce.number().int().min(0).max(50000),
  monthly_application_limit: z.coerce.number().int().min(-1).max(500),
  expanded_opportunity_access: z.boolean(),
  priority_alerts: z.boolean(),
  description: z.string().trim().max(600).optional().default(''),
  features: z.array(z.string().trim().min(2).max(200)).optional().default([]),
  is_active: z.boolean().optional().default(true),
});

export const assignNurseSubscriptionSchema = z.object({
  plan_code: z.enum(['free', 'pro']),
  status: z.enum(['Active', 'Expired', 'Paused']).optional().default('Active'),
  expires_at: z.string().trim().max(30).nullable().optional(),
  notes: z.string().trim().max(500).optional().default(''),
});

export const sendOfferSchema = z.object({
  nurseId: z.coerce.number().int().positive('Valid nurseId is required.'),
  mode: z.enum(['draft', 'send']).optional().default('send'),
  distanceKm: z.coerce.number().nullable().optional(),
  matchScore: z.coerce.number().min(0).max(100).nullable().optional(),
  matchReason: z.string().trim().max(1000).optional().default(''),
  offerConditions: z.string().trim().max(2000).optional().default(''),
  expiresAt: z.string().trim().max(30).nullable().optional(),
  adminNote: z.string().trim().max(1000).optional().default(''),
});

export const formalOfferActionSchema = z.object({
  action: z.enum(['send', 'expire', 'cancel']),
  reason: z.string().trim().min(4, 'Please enter a brief audit reason (4+ characters).').max(1000),
  offerConditions: z.string().trim().max(2000).optional(),
  expiresAt: z.string().trim().max(30).nullable().optional(),
});

export const familyAgreementSchema = z.object({
  status: z.enum(FAMILY_AGREEMENT_STATUSES),
  notes: z.string().trim().min(4, 'Please record family agreement details/remarks (4+ characters).').max(1200),
});

export const updateApplicationStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  reason: z.string().trim().min(4, 'Please provide a brief audit note (4+ characters).').max(1000),
});

export const confirmOfferSchema = z.object({
  reason: z.string().trim().min(4, 'Please add a short confirmation note for the assignment audit log.').max(1000),
  familyAgreed: z.boolean().optional(),
  familyAgreementNotes: z.string().trim().max(1200).optional().default(''),
});

export const adminScheduleAssessmentSchema = z.object({
  slot_date: z.string().trim().min(8, 'Assessment date is required.').max(20),
  slot_time: z.string().trim().min(3, 'Assessment time slot is required.').max(60),
  assessment_centre: z.string().trim().min(3, 'Assessment centre is required.').max(160),
  assessment_mode: z.string().trim().max(80).optional().default('In-Person Centre Visit'),
  reason: z.string().trim().min(4, 'Please enter a scheduling note (4+ characters).').max(600),
});

export const adminMessageSchema = z.object({
  nurse_id: z.coerce.number().int().positive('Valid nurse ID is required.'),
  category: z.enum(ADMIN_MESSAGE_CATEGORIES),
  subject: z.string().trim().min(4, 'Message subject must be at least 4 characters.').max(180),
  body: z.string().trim().min(8, 'Message body must be at least 8 characters.').max(3000),
  related_duty_id: z.coerce.number().int().positive().nullable().optional(),
});

export const supportReplySchema = z.object({
  reply: z.string().trim().min(3, 'Please write a response.').max(2000),
});

export const updateRoleSchema = z.object({
  role: z.enum(USER_ROLES),
  is_active: z.boolean().optional(),
});

export const verificationStatusUpdateSchema = z.object({
  verification_status: z.enum(VERIFICATION_STATUSES),
  reason: z.string().trim().min(4).max(1000),
});

export const assignmentStatusUpdateSchema = z.object({
  status: z.enum(['Confirmed', 'Upcoming', 'Active', 'On Hold', 'Completed', 'Cancelled', 'Disputed']),
  reason: z.string().trim().min(4, 'A written reason (4+ characters) is mandatory for assignment status updates.').max(1000),
});

export const assignmentCarePlanUpdateSchema = z.object({
  authorised_care_summary: z.string().trim().min(5, 'Authorised care summary is required.').max(2000),
  shift_instructions: z.string().trim().max(2000).optional().default(''),
  emergency_escalation_instructions: z.string().trim().min(10, 'Emergency escalation instructions are required.').max(2000),
  admin_support_contact: z.string().trim().min(4).max(300).optional(),
  configured_vitals: z.array(z.string().trim().min(2).max(60)).optional().default(['blood_pressure', 'pulse', 'temperature', 'oxygen_saturation']),
  tasks: z
    .array(
      z.object({
        task_key: z.string().trim().min(2).max(60),
        task_label: z.string().trim().min(2).max(160),
        scheduled_time: z.string().trim().min(3).max(20),
      })
    )
    .optional(),
  task_date: z.string().trim().max(20).optional(),
});

export const createCareTaskSchema = z.object({
  task_date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Task date must be YYYY-MM-DD.'),
  task_key: z.string().trim().min(2).max(60).optional().default('other_care'),
  task_label: z.string().trim().min(2, 'Task label is required.').max(160),
  scheduled_time: z.string().trim().min(3, 'Scheduled time is required.').max(20),
});

export const updateCareTaskSchema = z.object({
  completion_status: z.enum(['Pending', 'Completed', 'Partially Completed', 'Not Completed', 'Skipped - Exception']),
  actual_completion_time: z.string().trim().max(20).optional().default(''),
  nurse_remarks: z.string().trim().max(1000).optional().default(''),
  exception_reason: z.string().trim().max(1000).optional().default(''),
});

export const recordVitalSchema = z.object({
  recorded_date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.'),
  recorded_time: z.string().trim().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Time must be HH:MM.'),
  vital_type: z.enum(['blood_pressure', 'pulse', 'temperature', 'oxygen_saturation', 'blood_glucose', 'respiratory_rate', 'other_vital']),
  vital_label: z.string().trim().max(100).optional().default(''),
  recorded_value: z.string().trim().min(1, 'Recorded value is required.').max(80),
  unit: z.string().trim().max(30).optional().default(''),
  remarks: z.string().trim().max(800).optional().default(''),
});

export const createCareNoteSchema = z.object({
  note_type: z.enum(['Daily Observation', 'Care Update', 'Shift Handover', 'Incident', 'Admin Attention']),
  title: z.string().trim().min(3, 'Note title must be at least 3 characters.').max(180),
  content: z.string().trim().min(6, 'Note content must be at least 6 characters.').max(3000),
  requires_admin_attention: z.boolean().optional().default(false),
});

export const amendCareNoteSchema = z.object({
  amendment_reason: z.string().trim().min(4, 'Amendment reason (4+ characters) is mandatory.').max(500),
  amended_content: z.string().trim().min(6, 'Amended clinical entry must be at least 6 characters.').max(3000),
});

export const reportCommunityPostSchema = z.object({
  reason: z.string().trim().min(4, 'Please select a report reason.').max(200),
  details: z.string().trim().max(1000).optional().default(''),
});

export const moderateCommunityPostSchema = z.object({
  action: z.enum(['approve', 'hide', 'dismiss_reports']),
  notes: z.string().trim().min(4, 'Moderation notes (4+ characters) are required.').max(1000),
});

export const agencyDemoEnquirySchema = z.object({
  full_name: z.string().trim().min(2, 'Please enter your full name.').max(120),
  organisation_name: z.string().trim().min(2, 'Please enter your organisation or agency name.').max(160),
  work_email: z.string().trim().toLowerCase().email('Please enter a valid work email address.').max(160),
  mobile: z
    .string()
    .transform((v) => v.replace(/\D/g, '').slice(-10))
    .refine((v) => v.length === 10, 'Please enter a valid 10-digit mobile number.'),
  city: z.string().trim().min(2, 'Please enter your city.').max(100),
  organisation_type: z.enum(AGENCY_ORG_TYPES, { message: 'Please select a valid organisation type.' }),
  approx_patients: z.string().trim().min(1, 'Please select approximate patients managed.').max(60),
  approx_nurses: z.string().trim().min(1, 'Please select approximate nurses / caregivers.').max(60),
  interested_in: z.enum(AGENCY_INTEREST_OPTIONS, { message: 'Please select what you are interested in.' }),
  message: z.string().trim().max(2000).optional().default(''),
  website: z.string().max(200).optional().default(''), // Hidden honeypot field
});

export const updateAgencyEnquirySchema = z.object({
  status: z.enum(AGENCY_ENQUIRY_STATUSES).optional(),
  demo_scheduled_date: z
    .string()
    .trim()
    .max(30)
    .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(v), 'Demo date must be YYYY-MM-DD.')
    .optional(),
  internal_notes: z.string().trim().max(3000).optional(),
});

export const familyCareEnquirySchema = z.object({
  full_name: z.string().trim().min(2, 'Please enter your full name.').max(120),
  mobile: z
    .string()
    .transform((v) => v.replace(/\D/g, '').slice(-10))
    .refine((v) => v.length === 10, 'Please enter a valid 10-digit mobile number.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(160)
    .optional()
    .default('')
    .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Please enter a valid email address.'),
  city_locality: z.string().trim().min(2, 'Please enter your city and locality.').max(160),
  patient_care_requirement: z
    .string()
    .trim()
    .min(10, 'Please briefly describe the patient care requirement (at least 10 characters).')
    .max(2000),
  required_care_category: z.enum(FAMILY_CARE_CATEGORIES, { message: 'Please select a care category.' }),
  expected_start_date: z
    .string()
    .trim()
    .max(30)
    .optional()
    .default('')
    .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Expected start date must be YYYY-MM-DD.'),
  preferred_duty_type: z.enum(FAMILY_DUTY_TYPES, { message: 'Please select a preferred duty type.' }),
  message: z.string().trim().max(2000).optional().default(''),
  website: z.string().max(200).optional().default(''), // Hidden honeypot field
});

export const updateFamilyEnquirySchema = z.object({
  status: z.enum(FAMILY_ENQUIRY_STATUSES).optional(),
  internal_notes: z.string().trim().max(3000).optional(),
});

const consentKeys = CONSENT_DEFINITIONS.map((c) => c.key) as [string, ...string[]];

export const recordConsentSchema = z.object({
  consent_type: z.enum(consentKeys, { message: 'Invalid consent category.' }),
  consent_given: z.boolean(),
});

export const createPrivacyRequestSchema = z.object({
  request_type: z.enum(PRIVACY_REQUEST_TYPES, { message: 'Please select a valid request type.' }),
  subject: z.string().trim().min(5, 'Please provide a clear subject (5+ characters).').max(160),
  details: z.string().trim().min(15, 'Please describe your request or grievance in detail (15+ characters).').max(2500),
});

export const updatePrivacyRequestSchema = z.object({
  status: z.enum(PRIVACY_REQUEST_STATUSES),
  admin_response: z.string().trim().min(4, 'Please enter a response note (4+ characters).').max(2000),
});

export const updateLegalConfigSchema = z.object({
  legal_entity_name: z.string().trim().min(2).max(200).optional(),
  registered_address: z.string().trim().min(5).max(400).optional(),
  privacy_contact_email: z.string().trim().min(4).max(200).optional(),
  grievance_officer_name: z.string().trim().min(2).max(160).optional(),
  grievance_officer_contact: z.string().trim().min(4).max(200).optional(),
  grievance_response_timeline: z.string().trim().min(4).max(300).optional(),
  retention_period_summary: z.string().trim().min(4).max(500).optional(),
  refund_terms_summary: z.string().trim().min(4).max(500).optional(),
  legal_effective_date: z.string().trim().min(4).max(120).optional(),
});

export function parseOrThrow<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new AppError(
      400,
      firstIssue?.message || 'Invalid request data.',
      'VALIDATION_ERROR',
      result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    );
  }
  return result.data;
}
