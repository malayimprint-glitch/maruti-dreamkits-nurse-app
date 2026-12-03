import { Router } from 'express';
import {
  claimAdmin,
  getCurrentUser,
  loginUser,
  logoutAllSessions,
  logoutCurrentSession,
  registerNurse,
  resendOtp,
  staffLogin,
  testNurseLogin,
  testReviewerLogin,
  verifyOtp,
} from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { authRateLimiter } from '../middleware/rateLimit.middleware';

export const authRouter = Router();

authRouter.post('/register', authRateLimiter, registerNurse);
authRouter.post('/resend-otp', authRateLimiter, resendOtp);
authRouter.post('/verify-otp', authRateLimiter, verifyOtp);
authRouter.post('/login', authRateLimiter, loginUser);
authRouter.post('/admin/claim', authRateLimiter, claimAdmin);
authRouter.post('/admin/login', authRateLimiter, staffLogin);
authRouter.post('/staff/login', authRateLimiter, staffLogin);
authRouter.post('/test-nurse', testNurseLogin);
authRouter.post('/test-reviewer', testReviewerLogin);

authRouter.get('/me', requireAuth, getCurrentUser);
authRouter.post('/logout', requireAuth, logoutCurrentSession);
authRouter.post('/logout-all', requireAuth, logoutAllSessions);
