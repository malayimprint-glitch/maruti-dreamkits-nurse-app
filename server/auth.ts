export {
  type AuthUser,
  type AuthenticatedRequest,
  type Permission,
  ROLE_PERMISSIONS,
  hasPermission,
  requireAuth,
  requireRole,
  requirePermission,
  requireNurse,
  requireAdmin,
  requireReviewerOrAdmin,
} from './middleware/auth.middleware';

export {
  createSession,
  revokeSession,
  revokeAllUserSessions,
  issueOtp,
  verifyOtpForEmail,
  isAdminClaimed,
  getEnvAdminPasscode,
  ensureEnvAdminUser,
  authenticateStaff,
  sanitizeUser,
} from './services/auth.service';

export { sha256, verifyPasswordSync } from './utils/helpers';
