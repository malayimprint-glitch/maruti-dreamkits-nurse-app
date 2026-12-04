import { Router } from 'express';
import {
  adminScheduleBadgeAssessment,
  applyCandidateAction,
  assessNurseSkill,
  assignNurseSubscriptionController,
  confirmDutyOffer,
  createDuty,
  createStaffUser,
  decideProfileStatus,
  getAdminMetrics,
  getApplicationDetail,
  getDutyMatches,
  getMatchingWeightsController,
  getPlatformSettingsController,
  listAdminDuties,
  listAdminMessages,
  listAdminSupportTickets,
  listApplications,
  listMarketplaceApplications,
  listStaffUsers,
  listSubscriptionPlansController,
  listVerificationRulesController,
  recordBadgeAssessment,
  recordFamilyAgreement,
  replySupportTicket,
  reviewClinicalScreening,
  reviewDocument,
  sendAdminMessage,
  sendDutyOffer,
  submitCandidateClinicalReview,
  submitClinicalRecommendation,
  updateDutyOfferStatus,
  updateDutyRiskClassification,
  updateFormalOfferAction,
  updateMatchingWeightsController,
  updateNurseVerificationStatus,
  updatePlatformSettingsController,
  updatePoliceVerification,
  updateStaffUserRole,
  updateSubscriptionPlanController,
  updateVerificationRuleController,
  verifyBadgePayment,
} from '../controllers/admin.controller';
import { listCommunityReports, moderateCommunityPost } from '../controllers/community.controller';
import {
  listAdminAgencyEnquiries,
  listAdminFamilyEnquiries,
  updateAdminAgencyEnquiry,
  updateAdminFamilyEnquiry,
} from '../controllers/enquiry.controller';
import { requireAdmin, requireReviewerOrAdmin } from '../middleware/auth.middleware';

export const adminRouter = Router();

// Clinical Review, Competency & Advisory Matching Inspection routes (accessible to Clinical Reviewers & Admins)
adminRouter.get('/metrics', requireReviewerOrAdmin, getAdminMetrics);
adminRouter.get('/applications', requireReviewerOrAdmin, listApplications);
adminRouter.get('/applications/:userId', requireReviewerOrAdmin, getApplicationDetail);
adminRouter.post('/applications/:userId/clinical-recommendation', requireReviewerOrAdmin, submitClinicalRecommendation);
adminRouter.patch('/applications/:userId/skills/:skillId/assess', requireReviewerOrAdmin, assessNurseSkill);
adminRouter.post('/applications/:userId/screening/review', requireReviewerOrAdmin, reviewClinicalScreening);
adminRouter.post('/badge/:userId/assess', requireReviewerOrAdmin, recordBadgeAssessment);
adminRouter.get('/verification-rules', requireReviewerOrAdmin, listVerificationRulesController);
adminRouter.put('/verification-rules/:id', requireReviewerOrAdmin, updateVerificationRuleController);

// Clinical Reviewers can inspect masked care opportunities, classify risk, inspect matches, and submit clinical candidate reviews
adminRouter.get('/duties', requireReviewerOrAdmin, listAdminDuties);
adminRouter.patch('/duties/:dutyId/risk', requireReviewerOrAdmin, updateDutyRiskClassification);
adminRouter.get('/duties/:dutyId/matches', requireReviewerOrAdmin, getDutyMatches);
adminRouter.post('/duties/:dutyId/match', requireReviewerOrAdmin, getDutyMatches);
adminRouter.post('/duties/:dutyId/clinical-review/:nurseId', requireReviewerOrAdmin, submitCandidateClinicalReview);
adminRouter.get('/matching-weights', requireReviewerOrAdmin, getMatchingWeightsController);
adminRouter.get('/messages', requireReviewerOrAdmin, listAdminMessages);

// Strictly Admin-only operational, document approval, marketplace, offers, family agreement, weights, messaging & financial controls
adminRouter.post('/applications/:userId/decision', requireAdmin, decideProfileStatus);
adminRouter.post('/applications/:userId/verification-status', requireAdmin, updateNurseVerificationStatus);
adminRouter.put('/applications/:userId/subscription', requireAdmin, assignNurseSubscriptionController);
adminRouter.post('/documents/:docId/review', requireAdmin, reviewDocument);
adminRouter.post('/police/:userId', requireAdmin, updatePoliceVerification);
adminRouter.post('/badge/:userId/verify-payment', requireAdmin, verifyBadgePayment);
adminRouter.post('/badge/:userId/schedule', requireAdmin, adminScheduleBadgeAssessment);
adminRouter.get('/settings', requireAdmin, getPlatformSettingsController);
adminRouter.put('/settings', requireAdmin, updatePlatformSettingsController);
adminRouter.put('/matching-weights', requireAdmin, updateMatchingWeightsController);
adminRouter.get('/subscription-plans', requireAdmin, listSubscriptionPlansController);
adminRouter.put('/subscription-plans/:code', requireAdmin, updateSubscriptionPlanController);
adminRouter.post('/duties', requireAdmin, createDuty);
adminRouter.get('/marketplace/applications', requireAdmin, listMarketplaceApplications);
adminRouter.post('/duties/:dutyId/candidates/:nurseId/action', requireAdmin, applyCandidateAction);
adminRouter.post('/duties/:dutyId/offer', requireAdmin, sendDutyOffer);
adminRouter.post('/duties/offers/:offerId/formal-action', requireAdmin, updateFormalOfferAction);
adminRouter.post('/duties/offers/:offerId/family-agreement', requireAdmin, recordFamilyAgreement);
adminRouter.post('/duties/offers/:offerId/status', requireAdmin, updateDutyOfferStatus);
adminRouter.post('/duties/offers/:offerId/confirm', requireAdmin, confirmDutyOffer);
adminRouter.post('/messages', requireAdmin, sendAdminMessage);
adminRouter.get('/community/reports', requireReviewerOrAdmin, listCommunityReports);
adminRouter.post('/community/posts/:postId/moderate', requireAdmin, moderateCommunityPost);
adminRouter.get('/support', requireAdmin, listAdminSupportTickets);
adminRouter.post('/support/:ticketId/reply', requireAdmin, replySupportTicket);
adminRouter.get('/staff', requireAdmin, listStaffUsers);
adminRouter.post('/staff', requireAdmin, createStaffUser);
adminRouter.patch('/staff/:userId/role', requireAdmin, updateStaffUserRole);

// Strictly Admin-only DreamCare OS agency demo & confidential family care enquiries
adminRouter.get('/enquiries/agency-demo', requireAdmin, listAdminAgencyEnquiries);
adminRouter.patch('/enquiries/agency-demo/:id', requireAdmin, updateAdminAgencyEnquiry);
adminRouter.get('/enquiries/family-care', requireAdmin, listAdminFamilyEnquiries);
adminRouter.patch('/enquiries/family-care/:id', requireAdmin, updateAdminFamilyEnquiry);
