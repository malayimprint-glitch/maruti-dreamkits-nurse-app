import { Router } from 'express';
import {
  adminCreateDatabaseBackup,
  adminDownloadDatabaseBackup,
  adminExportNursesData,
  adminListDatabaseBackups,
  adminListPrivacyRequests,
  adminUpdateLegalConfig,
  adminUpdatePrivacyRequest,
  createMyPrivacyRequest,
  getMyPrivacyCenter,
  getPublicLegalConfig,
  recordMyConsent,
} from '../controllers/privacy.controller';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware';

export const privacyRouter = Router();

// Public non-sensitive legal configuration & policy versions
privacyRouter.get('/legal/config', getPublicLegalConfig);

// Authenticated nurse / user Privacy & Consent Centre
privacyRouter.get('/privacy/me', requireAuth, getMyPrivacyCenter);
privacyRouter.post('/privacy/consents', requireAuth, recordMyConsent);
privacyRouter.post('/privacy/requests', requireAuth, createMyPrivacyRequest);

// Strictly Admin-only Privacy Governance, Data Export & SQLite Backups
privacyRouter.get('/admin/privacy/requests', requireAdmin, adminListPrivacyRequests);
privacyRouter.patch('/admin/privacy/requests/:id', requireAdmin, adminUpdatePrivacyRequest);
privacyRouter.put('/admin/legal/config', requireAdmin, adminUpdateLegalConfig);

privacyRouter.get('/admin/system/export/nurses', requireAdmin, adminExportNursesData);
privacyRouter.post('/admin/system/backup', requireAdmin, adminCreateDatabaseBackup);
privacyRouter.get('/admin/system/backups', requireAdmin, adminListDatabaseBackups);
privacyRouter.get('/admin/system/backups/:filename', requireAdmin, adminDownloadDatabaseBackup);
