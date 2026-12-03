import { Router } from 'express';
import {
  assessNurseSkill,
  assignNurseSubscriptionController,
  confirmDutyOffer,
  createDuty,
  createStaffUser,
  decideProfileStatus,
  getAdminMetrics,
  getApplicationDetail,
  getDutyMatches,
  getPlatformSettingsController,
  listAdminDuties,
  listAdminSupportTickets,
  listApplications,
  listMarketplaceApplications,
  listStaffUsers,
  listSubscriptionPlansController,
  listVerificationRulesController,
  recordBadgeAssessment,
  replySupportTicket,
  reviewClinicalScreening,
  reviewDocument,
  sendDutyOffer,
  submitClinicalRecommendation,
  updateDutyOfferStatus,
  updatePlatformSettingsController,
  updatePoliceVerification,
  updateStaffUserRole,
  updateSubscriptionPlanController,
  updateVerificationRuleController,
  verifyBadgePayment,
} from '../controllers/admin.controller';
import { requireAdmin, requireReviewerOrAdmin } from '../middleware/auth.middleware';

export const adminRouter = Router();

// Clinical Review & Competency routes (accessible to both Clinical Reviewers and Admins)
adminRouter.get('/metrics', requireReviewerOrAdmin, getAdminMetrics);
adminRouter.get('/applications', requireReviewerOrAdmin, listApplications);
adminRouter.get('/applications/:userId', requireReviewerOrAdmin, getApplicationDetail);
adminRouter.post('/applications/:userId/clinical-recommendation', requireReviewerOrAdmin, submitClinicalRecommendation);
adminRouter.patch('/applications/:userId/skills/:skillId/assess', requireReviewerOrAdmin, assessNurseSkill);
adminRouter.post('/applications/:userId/screening/review', requireReviewerOrAdmin, reviewClinicalScreening);
adminRouter.post('/badge/:userId/assess', requireReviewerOrAdmin, recordBadgeAssessment);
adminRouter.get('/verification-rules', requireReviewerOrAdmin, listVerificationRulesController);
adminRouter.put('/verification-rules/:id', requireReviewerOrAdmin, updateVerificationRuleController);

// Strictly Admin-only operational, document approval, marketplace, subscription & financial controls
adminRouter.post('/applications/:userId/decision', requireAdmin, decideProfileStatus);
adminRouter.put('/applications/:userId/subscription', requireAdmin, assignNurseSubscriptionController);
adminRouter.post('/documents/:docId/review', requireAdmin, reviewDocument);
adminRouter.post('/police/:userId', requireAdmin, updatePoliceVerification);
adminRouter.post('/badge/:userId/verify-payment', requireAdmin, verifyBadgePayment);
adminRouter.get('/settings', requireAdmin, getPlatformSettingsController);
adminRouter.put('/settings', requireAdmin, updatePlatformSettingsController);
adminRouter.get('/subscription-plans', requireAdmin, listSubscriptionPlansController);
adminRouter.put('/subscription-plans/:code', requireAdmin, updateSubscriptionPlanController);
adminRouter.get('/duties', requireAdmin, listAdminDuties);
adminRouter.post('/duties', requireAdmin, createDuty);
adminRouter.get('/marketplace/applications', requireAdmin, listMarketplaceApplications);
adminRouter.get('/duties/:dutyId/matches', requireAdmin, getDutyMatches);
adminRouter.post('/duties/:dutyId/match', requireAdmin, getDutyMatches);
adminRouter.post('/duties/:dutyId/offer', requireAdmin, sendDutyOffer);
adminRouter.post('/duties/offers/:offerId/status', requireAdmin, updateDutyOfferStatus);
adminRouter.post('/duties/offers/:offerId/confirm', requireAdmin, confirmDutyOffer);
adminRouter.get('/support', requireAdmin, listAdminSupportTickets);
adminRouter.post('/support/:ticketId/reply', requireAdmin, replySupportTicket);
adminRouter.get('/staff', requireAdmin, listStaffUsers);
adminRouter.post('/staff', requireAdmin, createStaffUser);
adminRouter.patch('/staff/:userId/role', requireAdmin, updateStaffUserRole);
