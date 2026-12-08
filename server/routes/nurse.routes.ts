import { Router } from 'express';
import {
  addReference,
  applyToCareOpportunity,
  deleteReference,
  downloadBadgeReceipt,
  downloadDocumentFile,
  getCareOpportunityDetail,
  getNurseOverview,
  getProfilePhoto,
  issueDocumentDownloadToken,
  listCareOpportunities,
  listMyDocuments,
  listMyDuties,
  listNurseMessages,
  markDutyOfferViewed,
  markNurseMessageRead,
  payVerifiedBadgeFee,
  respondToDutyOffer,
  runDocumentOcr,
  scheduleBadgeAssessment,
  submitApplicationForReview,
  submitClinicalScreening,
  submitPoliceConsent,
  updateNurseProfile,
  uploadBadgeReceipt,
  uploadDocument,
  uploadProfilePhoto,
  withdrawOpportunityApplication,
} from '../controllers/nurse.controller';
import { optionalAuth, requireAuth, requireNurse } from '../middleware/auth.middleware';
import { documentUpload, photoUpload } from '../services/upload.service';

export const nurseRouter = Router();

nurseRouter.get('/nurse/overview', requireNurse, getNurseOverview);
nurseRouter.get('/nurse/opportunities', requireNurse, listCareOpportunities);
nurseRouter.get('/nurse/opportunities/:dutyId', requireNurse, getCareOpportunityDetail);
nurseRouter.post('/nurse/opportunities/:dutyId/apply', requireNurse, applyToCareOpportunity);
nurseRouter.get('/nurse/applications', requireNurse, listMyDuties);
nurseRouter.post('/nurse/applications/:applicationId/withdraw', requireNurse, withdrawOpportunityApplication);
nurseRouter.get('/nurse/messages', requireNurse, listNurseMessages);
nurseRouter.post('/nurse/messages/:messageId/read', requireNurse, markNurseMessageRead);

nurseRouter.put('/nurse/profile', requireNurse, updateNurseProfile);
nurseRouter.post('/nurse/photo', requireNurse, photoUpload.single('photo'), uploadProfilePhoto);
nurseRouter.get('/nurse/photo/:userId', requireAuth, getProfilePhoto);

nurseRouter.post('/nurse/references', requireNurse, addReference);
nurseRouter.delete('/nurse/references/:id', requireNurse, deleteReference);

nurseRouter.get('/documents', requireNurse, listMyDocuments);
nurseRouter.post('/documents', requireNurse, documentUpload.single('file'), uploadDocument);
nurseRouter.post('/documents/upload', requireNurse, documentUpload.single('file'), uploadDocument);
nurseRouter.post('/documents/:docId/download-token', requireAuth, issueDocumentDownloadToken);
nurseRouter.get('/documents/:docId/file', optionalAuth, downloadDocumentFile);
nurseRouter.post('/documents/:docId/ocr', requireAuth, runDocumentOcr);

nurseRouter.post('/police', requireNurse, submitPoliceConsent);
nurseRouter.post('/screening', requireNurse, submitClinicalScreening);
nurseRouter.post('/nurse/submit', requireNurse, submitApplicationForReview);

nurseRouter.post('/badge/pay', requireNurse, payVerifiedBadgeFee);
nurseRouter.post('/badge/receipt', requireNurse, documentUpload.single('file'), uploadBadgeReceipt);
nurseRouter.get('/badge/receipt/:userId', requireAuth, downloadBadgeReceipt);
nurseRouter.post('/badge/schedule', requireNurse, scheduleBadgeAssessment);

nurseRouter.get('/duties/my', requireNurse, listMyDuties);
nurseRouter.post('/duties/offers/:offerId/view', requireNurse, markDutyOfferViewed);
nurseRouter.post('/duties/offers/:offerId/respond', requireNurse, respondToDutyOffer);
