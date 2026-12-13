import { Router } from 'express';
import {
  addNurseCrmNote,
  completeLearningModule,
  createAdminLearningModule,
  createAdminRewardCycle,
  createAdminRewardEntry,
  decideAdminRewardEntry,
  disputeReliabilityRecord,
  exportAdminNetworkCsv,
  getAdminNetworkAnalytics,
  getAdminRewardsOverview,
  getMyAvailability,
  getMyLearningCentre,
  getMyReferrals,
  getMyReliabilityRecords,
  getMyRewards,
  listAdminAnnouncements,
  listAdminLearningModules,
  listAdminNetworkNurses,
  listAdminReferrals,
  listAdminReliabilityRecords,
  listNurseCrmNotes,
  reviewAdminReferral,
  sendTargetedAnnouncement,
  updateAdminRewardCycle,
  updateAdminRewardRule,
  updateMyAvailability,
  updateNurseCrmNoteStatus,
  upsertAdminReliabilityRecord,
} from '../controllers/network.controller';
import { requireAdmin, requireNurse, requireReviewerOrAdmin } from '../middleware/auth.middleware';

export const networkRouter = Router();

// Nurse-facing Phase 7 routes (strictly self-scoped via req.user!.id)
networkRouter.get('/nurse/availability', requireNurse, getMyAvailability);
networkRouter.put('/nurse/availability', requireNurse, updateMyAvailability);
networkRouter.get('/nurse/rewards', requireNurse, getMyRewards);
networkRouter.get('/nurse/referrals', requireNurse, getMyReferrals);
networkRouter.get('/nurse/learning', requireNurse, getMyLearningCentre);
networkRouter.post('/nurse/learning/:moduleId/complete', requireNurse, completeLearningModule);
networkRouter.get('/nurse/reliability', requireNurse, getMyReliabilityRecords);
networkRouter.post('/nurse/reliability/:recordId/dispute', requireNurse, disputeReliabilityRecord);

// Admin & Clinical Reviewer Network CRM, Analytics, Rewards, Referrals, Learning, Engagement & Reliability routes
networkRouter.get('/admin/network/nurses', requireReviewerOrAdmin, listAdminNetworkNurses);
networkRouter.get('/admin/network/export.csv', requireAdmin, exportAdminNetworkCsv);
networkRouter.get('/admin/network/nurses/:userId/notes', requireReviewerOrAdmin, listNurseCrmNotes);
networkRouter.post('/admin/network/nurses/:userId/notes', requireAdmin, addNurseCrmNote);
networkRouter.patch('/admin/network/notes/:noteId', requireAdmin, updateNurseCrmNoteStatus);
networkRouter.get('/admin/network/analytics', requireReviewerOrAdmin, getAdminNetworkAnalytics);

networkRouter.get('/admin/rewards', requireReviewerOrAdmin, getAdminRewardsOverview);
networkRouter.put('/admin/rewards/rules/:id', requireAdmin, updateAdminRewardRule);
networkRouter.post('/admin/rewards/cycles', requireAdmin, createAdminRewardCycle);
networkRouter.patch('/admin/rewards/cycles/:id', requireAdmin, updateAdminRewardCycle);
networkRouter.post('/admin/rewards/ledger', requireAdmin, createAdminRewardEntry);
networkRouter.patch('/admin/rewards/ledger/:id', requireAdmin, decideAdminRewardEntry);

networkRouter.get('/admin/referrals', requireReviewerOrAdmin, listAdminReferrals);
networkRouter.patch('/admin/referrals/:id/review', requireAdmin, reviewAdminReferral);

networkRouter.get('/admin/learning', requireReviewerOrAdmin, listAdminLearningModules);
networkRouter.post('/admin/learning/modules', requireAdmin, createAdminLearningModule);

networkRouter.get('/admin/engagement/announcements', requireReviewerOrAdmin, listAdminAnnouncements);
networkRouter.post('/admin/engagement/announcements', requireAdmin, sendTargetedAnnouncement);

networkRouter.get('/admin/reliability', requireReviewerOrAdmin, listAdminReliabilityRecords);
networkRouter.put('/admin/reliability/:assignmentId', requireAdmin, upsertAdminReliabilityRecord);
