import { Router } from 'express';
import {
  ADMIN_MESSAGE_CATEGORIES,
  AGENCY_ENQUIRY_STATUSES,
  AGENCY_INTEREST_OPTIONS,
  AGENCY_ORG_TYPES,
  ANNOUNCEMENT_TYPES,
  APPLICATION_STATUSES,
  ASSESSMENT_CENTRES,
  ASSESSMENT_SLOTS,
  ASSIGNMENT_STATUSES,
  AVAILABILITY_STATUSES,
  BADGE_STATUSES,
  BUSINESS_TIMEZONE,
  CARE_MODES,
  CARE_NOTE_TYPES,
  CARE_TASK_CATALOG,
  CARE_TASK_STATUSES,
  CLINICAL_RECOMMENDATIONS,
  COMMUNITY_CATEGORIES,
  COMMUNITY_REPORT_REASONS,
  CRM_NOTE_TYPES,
  DOCUMENT_TYPES,
  DUTY_FREQUENCIES,
  DUTY_RISK_CLASSIFICATIONS,
  FAMILY_AGREEMENT_STATUSES,
  FAMILY_CARE_CATEGORIES,
  FAMILY_DUTY_TYPES,
  FAMILY_ENQUIRY_STATUSES,
  FORMAL_OFFER_STATUSES,
  INDIAN_STATES,
  LEARNING_CATEGORIES,
  LEGACY_SKILL_LABELS,
  MATCH_CLASSIFICATIONS,
  POLICE_STATUSES,
  POLICY_VERSIONS,
  PRIVACY_REQUEST_STATUSES,
  PRIVACY_REQUEST_TYPES,
  PROFILE_STATUSES,
  RECRUITMENT_SOURCES,
  REFERRAL_ELIGIBILITY_STATUSES,
  REMINDER_TEMPLATES,
  REWARD_APPROVAL_STATUSES,
  REWARD_CATEGORIES,
  REWARD_CYCLE_STATUSES,
  SCREENING_QUESTIONS,
  SCREENING_REVIEW_STATUSES,
  SKILL_ASSESSMENT_STATUSES,
  SKILL_CATALOG,
  USER_ROLES,
  VERIFICATION_STATUSES,
  VITAL_TYPES,
  WORKING_DAYS,
} from '../config/constants';
import { listVerificationRulesController } from '../controllers/admin.controller';
import { getAppliedMigrations } from '../db/migrations';
import { ROLE_PERMISSIONS, requireAuth } from '../middleware/auth.middleware';
import { getEnvAdminPasscode, isAdminClaimed } from '../services/auth.service';
import { getSubscriptionPlans } from '../services/marketplace.service';
import { getMatchingWeights, getPlatformSettings } from '../services/settings.service';
import { adminRouter } from './admin.routes';
import { assignmentRouter } from './assignment.routes';
import { authRouter } from './auth.routes';
import { communityRouter } from './community.routes';
import { enquiryRouter } from './enquiry.routes';
import { networkRouter } from './network.routes';
import { nurseRouter } from './nurse.routes';
import { privacyRouter } from './privacy.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'Maruti Dreamkits Nurse Portal',
    database: 'sqlite',
    migrations: getAppliedMigrations().map((m) => m.id),
    geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    googleMapsConfigured: Boolean((process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim()),
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get('/meta', (_req, res) => {
  const envAdminConfigured = Boolean(getEnvAdminPasscode());
  const previewMode = process.env.NODE_ENV !== 'production';
  const settings = getPlatformSettings();
  const subscriptionPlans = getSubscriptionPlans();
  const matchingWeights = getMatchingWeights();
  res.json({
    ok: true,
    adminClaimed: isAdminClaimed() || envAdminConfigured,
    envAdminConfigured,
    envAdminMode: envAdminConfigured,
    geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    googleMapsApiKey: (process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim(),
    previewMode,
    previewTestLoginEnabled: previewMode,
    businessTimezone: BUSINESS_TIMEZONE,
    roles: USER_ROLES,
    rolePermissions: ROLE_PERMISSIONS,
    platformSettings: settings,
    matchingWeights,
    subscriptionPlans,
    careModes: CARE_MODES,
    dutyFrequencies: DUTY_FREQUENCIES,
    dutyRiskClassifications: DUTY_RISK_CLASSIFICATIONS,
    matchClassifications: MATCH_CLASSIFICATIONS,
    formalOfferStatuses: FORMAL_OFFER_STATUSES,
    familyAgreementStatuses: FAMILY_AGREEMENT_STATUSES,
    adminMessageCategories: ADMIN_MESSAGE_CATEGORIES,
    statuses: {
      profile: PROFILE_STATUSES,
      verification: VERIFICATION_STATUSES,
      application: APPLICATION_STATUSES,
      formalOffer: FORMAL_OFFER_STATUSES,
      familyAgreement: FAMILY_AGREEMENT_STATUSES,
      assignment: ASSIGNMENT_STATUSES,
      careTask: CARE_TASK_STATUSES,
      police: POLICE_STATUSES,
      badge: BADGE_STATUSES,
      skillAssessment: SKILL_ASSESSMENT_STATUSES,
      screeningReview: SCREENING_REVIEW_STATUSES,
      clinicalRecommendations: CLINICAL_RECOMMENDATIONS,
    },
    assignmentStatuses: ASSIGNMENT_STATUSES,
    careTaskCatalog: CARE_TASK_CATALOG,
    careTaskStatuses: CARE_TASK_STATUSES,
    vitalTypes: VITAL_TYPES,
    careNoteTypes: CARE_NOTE_TYPES,
    communityReportReasons: COMMUNITY_REPORT_REASONS,
    workingDays: WORKING_DAYS,
    documentTypes: DOCUMENT_TYPES,
    skills: SKILL_CATALOG,
    skillCatalog: SKILL_CATALOG,
    legacySkillLabels: LEGACY_SKILL_LABELS,
    states: INDIAN_STATES,
    indianStates: INDIAN_STATES,
    communityCategories: COMMUNITY_CATEGORIES,
    screeningQuestions: SCREENING_QUESTIONS,
    assessmentCentres: ASSESSMENT_CENTRES,
    assessmentSlots: ASSESSMENT_SLOTS,
    agencyOrgTypes: AGENCY_ORG_TYPES,
    agencyInterestOptions: AGENCY_INTEREST_OPTIONS,
    agencyEnquiryStatuses: AGENCY_ENQUIRY_STATUSES,
    familyCareCategories: FAMILY_CARE_CATEGORIES,
    familyDutyTypes: FAMILY_DUTY_TYPES,
    familyEnquiryStatuses: FAMILY_ENQUIRY_STATUSES,
    policyVersions: POLICY_VERSIONS,
    privacyRequestTypes: PRIVACY_REQUEST_TYPES,
    privacyRequestStatuses: PRIVACY_REQUEST_STATUSES,
    availabilityStatuses: AVAILABILITY_STATUSES,
    recruitmentSources: RECRUITMENT_SOURCES,
    crmNoteTypes: CRM_NOTE_TYPES,
    rewardCategories: REWARD_CATEGORIES,
    rewardCycleStatuses: REWARD_CYCLE_STATUSES,
    rewardApprovalStatuses: REWARD_APPROVAL_STATUSES,
    referralEligibilityStatuses: REFERRAL_ELIGIBILITY_STATUSES,
    learningCategories: LEARNING_CATEGORIES,
    announcementTypes: ANNOUNCEMENT_TYPES,
    reminderTemplates: REMINDER_TEMPLATES,
  });
});

apiRouter.get('/verification-rules', requireAuth, listVerificationRulesController);

apiRouter.use('/auth', authRouter);
apiRouter.use('/enquiries', enquiryRouter);
apiRouter.use('/', privacyRouter);
apiRouter.use('/', networkRouter);
apiRouter.use('/', nurseRouter);
apiRouter.use('/', assignmentRouter);
apiRouter.use('/', communityRouter);
apiRouter.use('/admin', adminRouter);
