import { Router } from 'express';
import {
  APPLICATION_STATUSES,
  ASSESSMENT_CENTRES,
  ASSESSMENT_SLOTS,
  BADGE_STATUSES,
  BUSINESS_TIMEZONE,
  CARE_MODES,
  CLINICAL_RECOMMENDATIONS,
  COMMUNITY_CATEGORIES,
  DOCUMENT_TYPES,
  DUTY_FREQUENCIES,
  INDIAN_STATES,
  LEGACY_SKILL_LABELS,
  POLICE_STATUSES,
  PROFILE_STATUSES,
  SCREENING_QUESTIONS,
  SCREENING_REVIEW_STATUSES,
  SKILL_ASSESSMENT_STATUSES,
  SKILL_CATALOG,
  USER_ROLES,
  VERIFICATION_STATUSES,
  WORKING_DAYS,
} from '../config/constants';
import { listVerificationRulesController } from '../controllers/admin.controller';
import { getAppliedMigrations } from '../db/migrations';
import { ROLE_PERMISSIONS, requireAuth } from '../middleware/auth.middleware';
import { getEnvAdminPasscode, isAdminClaimed } from '../services/auth.service';
import { getSubscriptionPlans } from '../services/marketplace.service';
import { getPlatformSettings } from '../services/settings.service';
import { adminRouter } from './admin.routes';
import { authRouter } from './auth.routes';
import { communityRouter } from './community.routes';
import { nurseRouter } from './nurse.routes';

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
    subscriptionPlans,
    careModes: CARE_MODES,
    dutyFrequencies: DUTY_FREQUENCIES,
    statuses: {
      profile: PROFILE_STATUSES,
      verification: VERIFICATION_STATUSES,
      application: APPLICATION_STATUSES,
      police: POLICE_STATUSES,
      badge: BADGE_STATUSES,
      skillAssessment: SKILL_ASSESSMENT_STATUSES,
      screeningReview: SCREENING_REVIEW_STATUSES,
      clinicalRecommendations: CLINICAL_RECOMMENDATIONS,
    },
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
  });
});

apiRouter.get('/verification-rules', requireAuth, listVerificationRulesController);

apiRouter.use('/auth', authRouter);
apiRouter.use('/', nurseRouter);
apiRouter.use('/', communityRouter);
apiRouter.use('/admin', adminRouter);
