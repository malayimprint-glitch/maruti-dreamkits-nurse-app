import type { Response } from 'express';
import { db, runInTransaction } from '../db/connection';
import { type AuthenticatedRequest, ROLE_PERMISSIONS } from '../middleware/auth.middleware';
import { addAuditLog, addNotification } from '../services/audit.service';
import {
  assertAccountNotLocked,
  authenticateStaff,
  clearFailedLoginAttempts,
  createSession,
  getEnvAdminPasscode,
  isAdminClaimed,
  issueOtp,
  recordFailedLoginAttempt,
  revokeAllUserSessions,
  revokeSession,
  sanitizeUser,
  verifyOtpForEmail,
} from '../services/auth.service';
import { appendUserConsent } from './privacy.controller';
import { AppError, asyncHandler } from '../utils/errors';
import { generateCode, hashPasswordSync, verifyPasswordSync } from '../utils/helpers';
import {
  adminClaimSchema,
  loginSchema,
  parseOrThrow,
  registerSchema,
  resendOtpSchema,
  staffLoginSchema,
  verifyOtpSchema,
} from '../validation/schemas';

export const registerNurse = asyncHandler(async (req, res: Response) => {
  const {
    fullName,
    email,
    mobile,
    password,
    consentOptionalComms,
    referralCode,
    recruitmentSource,
  } = parseOrThrow(registerSchema, req.body);

  const existing = db.prepare('SELECT id FROM users WHERE email = ? OR mobile = ?').get(email, mobile);
  if (existing) {
    throw new AppError(
      409,
      'An account with this email or mobile number already exists. Please sign in.',
      'ACCOUNT_EXISTS'
    );
  }

  const cleanRefCode = String(referralCode || '').trim().toUpperCase();
  let matchedReferrer: { user_id: number; email: string; mobile: string } | null = null;
  if (cleanRefCode) {
    const refRow = db
      .prepare(
        `SELECT p.user_id, u.email, u.mobile
         FROM nurse_profiles p
         JOIN users u ON u.id = p.user_id
         WHERE UPPER(COALESCE(p.referral_code, '')) = ? AND p.application_status = 'Approved' AND u.is_active = 1`
      )
      .get(cleanRefCode) as { user_id: number; email: string; mobile: string } | undefined;
    if (refRow && refRow.email.toLowerCase() !== email.toLowerCase() && refRow.mobile !== mobile) {
      matchedReferrer = refRow;
    }
  }

  const finalSource = matchedReferrer
    ? 'Nurse Referral'
    : recruitmentSource || 'Direct Portal';

  const { userId, devOtpPreview } = runInTransaction(() => {
    const info = db
      .prepare(
        "INSERT INTO users (role, full_name, email, mobile, password_hash, is_verified_otp, is_active, last_active_at) VALUES ('nurse', ?, ?, ?, ?, 0, 1, datetime('now'))"
      )
      .run(fullName, email, mobile, hashPasswordSync(password));

    const newUserId = Number(info.lastInsertRowid);
    const appId = generateCode('MDK-RN', 5);
    const pvRef = generateCode('MDK-PV', 5);

    db.prepare(
      `INSERT INTO nurse_profiles (
        user_id, application_id, application_status, verification_status,
        recruitment_source, referred_by_code, availability_status
      ) VALUES (?, ?, 'Draft', 'Not Started', ?, ?, 'Temporarily Unavailable')`
    ).run(newUserId, appId, finalSource, matchedReferrer ? cleanRefCode : '');
    db.prepare(
      "INSERT INTO police_verifications (user_id, reference_id, status, verification_status) VALUES (?, ?, 'Not Started', 'Not Started')"
    ).run(newUserId, pvRef);
    db.prepare('INSERT INTO badge_applications (user_id) VALUES (?)').run(newUserId);
    db.prepare(
      "INSERT OR IGNORE INTO nurse_subscriptions (user_id, plan_code, status, notes) VALUES (?, 'free', 'Active', 'Default Nurse Free entitlement')"
    ).run(newUserId);

    if (matchedReferrer) {
      db.prepare(
        `INSERT OR IGNORE INTO nurse_referrals (
          referrer_user_id, referred_user_id, referral_code, eligibility_status, reward_status
        ) VALUES (?, ?, ?, 'Pending Profile', 'Not Issued')`
      ).run(matchedReferrer.user_id, newUserId, cleanRefCode);

      addNotification(
        matchedReferrer.user_id,
        'New Nurse Signed Up with Your Referral Code',
        `${fullName} registered using your referral code (${cleanRefCode}). Eligibility will be reviewed by Admin once their profile is approved.`,
        'info',
        '/nurse/referrals'
      );
    }

    // Record separate, granular DPDP consents with policy version & timestamp
    const ua = req.headers['user-agent'];
    appendUserConsent({
      userId: newUserId,
      consentType: 'account_registration',
      consentGiven: true,
      action: 'granted',
      ip: req.ip,
      userAgent: ua,
    });
    appendUserConsent({
      userId: newUserId,
      consentType: 'personal_data_processing',
      consentGiven: true,
      action: 'granted',
      ip: req.ip,
      userAgent: ua,
    });
    if (consentOptionalComms) {
      appendUserConsent({
        userId: newUserId,
        consentType: 'optional_communications',
        consentGiven: true,
        action: 'granted',
        ip: req.ip,
        userAgent: ua,
      });
    }

    const otp = issueOtp(email, mobile);

    addNotification(
      newUserId,
      'Welcome to Maruti Dreamkits Nurse Portal',
      'Your nurse account has been created. Complete your profile, upload documents, and take the safety check to begin verification.',
      'info',
      '/nurse/dashboard'
    );
    addAuditLog(newUserId, fullName, 'nurse', newUserId, 'NURSE_REGISTERED', `Registered (${appId})`, {
      email,
      mobile,
      applicationId: appId,
      optionalCommsOptIn: Boolean(consentOptionalComms),
    });

    return { userId: newUserId, devOtpPreview: otp.devOtpPreview };
  });

  res.status(201).json({
    ok: true,
    userId,
    email,
    devOtpPreview,
    message: 'Account created! Enter the 6-digit OTP to verify your account.',
  });
});

export const resendOtp = asyncHandler(async (req, res: Response) => {
  const { email } = parseOrThrow(resendOtpSchema, req.body);

  const user = db.prepare('SELECT id, email, mobile, is_active FROM users WHERE email = ?').get(email) as any;
  if (!user) {
    throw new AppError(404, 'No account found with this email.', 'USER_NOT_FOUND');
  }
  if (!user.is_active) {
    throw new AppError(403, 'Account is deactivated. Contact Maruti Dreamkits Admin.', 'ACCOUNT_INACTIVE');
  }

  const otp = issueOtp(user.email, user.mobile);
  res.json({
    ok: true,
    devOtpPreview: otp.devOtpPreview,
    message: 'A new 6-digit verification code has been generated.',
  });
});

export const verifyOtp = asyncHandler(async (req, res: Response) => {
  const { email, otp } = parseOrThrow(verifyOtpSchema, req.body);
  const verifiedUser = verifyOtpForEmail(email, otp);
  const session = createSession(verifiedUser.id);

  addAuditLog(
    verifiedUser.id,
    verifiedUser.full_name,
    verifiedUser.role,
    verifiedUser.role === 'nurse' ? verifiedUser.id : null,
    'OTP_VERIFIED',
    'Account OTP verified'
  );

  res.json({
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
    user: verifiedUser,
    permissions: ROLE_PERMISSIONS[verifiedUser.role],
  });
});

export const loginUser = asyncHandler(async (req, res: Response) => {
  const { identifier, password } = parseOrThrow(loginSchema, req.body);
  const cleanId = identifier.trim().toLowerCase();
  const digits = cleanId.replace(/\D/g, '').slice(-10);

  const user = db
    .prepare('SELECT * FROM users WHERE email = ? OR (length(?) = 10 AND mobile = ?)')
    .get(cleanId, digits, digits) as any;

  if (user) {
    assertAccountNotLocked(user);
  }

  if (!user || !verifyPasswordSync(password, user.password_hash)) {
    if (user) recordFailedLoginAttempt(user);
    throw new AppError(401, 'Invalid email/mobile or password.', 'INVALID_CREDENTIALS');
  }

  if (!user.is_active) {
    throw new AppError(403, 'This account has been deactivated. Contact Maruti Dreamkits Admin.', 'ACCOUNT_INACTIVE');
  }

  clearFailedLoginAttempts(user.id);

  if (user.role === 'nurse' && !user.is_verified_otp) {
    const otp = issueOtp(user.email, user.mobile);
    res.status(403).json({
      ok: false,
      code: 'OTP_REQUIRED',
      error: 'Please verify your account OTP before signing in.',
      requiresOtp: true,
      email: user.email,
      devOtpPreview: otp.devOtpPreview,
    });
    return;
  }

  const session = createSession(user.id);
  const safeUser = sanitizeUser(user);

  res.json({
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
    user: safeUser,
    permissions: ROLE_PERMISSIONS[safeUser.role],
  });
});

export const claimAdmin = asyncHandler(async (req, res: Response) => {
  if (isAdminClaimed() || Boolean(getEnvAdminPasscode())) {
    throw new AppError(
      403,
      'Admin account is already initialized. Please use Staff / Admin Sign In.',
      'ADMIN_ALREADY_INITIALIZED'
    );
  }

  const { fullName, email, password } = parseOrThrow(adminClaimSchema, req.body);
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    throw new AppError(409, 'Email is already registered.', 'EMAIL_EXISTS');
  }

  const admin = runInTransaction(() => {
    const info = db
      .prepare(
        "INSERT INTO users (role, full_name, email, mobile, password_hash, is_verified_otp, is_active) VALUES ('admin', ?, ?, '9000000001', ?, 1, 1)"
      )
      .run(fullName, email, hashPasswordSync(password));

    const userRow = db
      .prepare('SELECT id, role, full_name, email, mobile, is_verified_otp, is_active FROM users WHERE id = ?')
      .get(info.lastInsertRowid) as any;

    addAuditLog(userRow.id, userRow.full_name, 'admin', null, 'ADMIN_INITIALIZED', 'First-run admin account created');
    return sanitizeUser(userRow);
  });

  const session = createSession(admin.id);
  res.status(201).json({
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
    user: admin,
    permissions: ROLE_PERMISSIONS[admin.role],
  });
});

export const staffLogin = asyncHandler(async (req, res: Response) => {
  const { email, password } = parseOrThrow(staffLoginSchema, req.body);
  const staff = authenticateStaff(email, password);
  const session = createSession(staff.id);

  addAuditLog(staff.id, staff.full_name, staff.role, null, 'STAFF_LOGIN', `${staff.role} signed in`);

  res.json({
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
    user: staff,
    permissions: ROLE_PERMISSIONS[staff.role],
  });
});

export const testNurseLogin = asyncHandler(async (req, res: Response) => {
  if (process.env.NODE_ENV === 'production') {
    throw new AppError(404, 'Not available in production.', 'NOT_FOUND');
  }

  const requestedEmail = String(req.body?.email || '').trim().toLowerCase();
  const nurse = requestedEmail
    ? (db
        .prepare(
          "SELECT id, role, full_name, email, mobile, is_verified_otp, is_active FROM users WHERE email = ? AND role = 'nurse' AND is_active = 1 LIMIT 1"
        )
        .get(requestedEmail) as any)
    : (db
        .prepare(
          "SELECT id, role, full_name, email, mobile, is_verified_otp, is_active FROM users WHERE email = 'ananya.sharma@marutidreamkits.in' AND role = 'nurse' AND is_active = 1 LIMIT 1"
        )
        .get() as any);

  const fallbackNurse =
    nurse ||
    (db
      .prepare(
        "SELECT id, role, full_name, email, mobile, is_verified_otp, is_active FROM users WHERE role = 'nurse' AND is_active = 1 ORDER BY id ASC LIMIT 1"
      )
      .get() as any);

  if (!fallbackNurse) {
    throw new AppError(404, 'No sample nurse account found.', 'NOT_FOUND');
  }

  const safeUser = sanitizeUser(fallbackNurse);
  const session = createSession(safeUser.id);

  res.json({
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
    user: safeUser,
    permissions: ROLE_PERMISSIONS[safeUser.role],
  });
});

export const testReviewerLogin = asyncHandler(async (_req, res: Response) => {
  if (process.env.NODE_ENV === 'production') {
    throw new AppError(404, 'Not available in production.', 'NOT_FOUND');
  }

  const reviewer = db
    .prepare(
      "SELECT id, role, full_name, email, mobile, is_verified_otp, is_active FROM users WHERE role = 'clinical_reviewer' AND is_active = 1 ORDER BY id ASC LIMIT 1"
    )
    .get() as any;

  if (!reviewer) {
    throw new AppError(404, 'No Clinical Reviewer account found.', 'NOT_FOUND');
  }

  const safeUser = sanitizeUser(reviewer);
  const session = createSession(safeUser.id);

  res.json({
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
    user: safeUser,
    permissions: ROLE_PERMISSIONS[safeUser.role],
  });
});

export const getCurrentUser = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  res.json({
    ok: true,
    user: req.user,
    permissions: req.user ? ROLE_PERMISSIONS[req.user.role] : [],
  });
});

export const logoutCurrentSession = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (req.sessionTokenHash) {
    revokeSession(req.sessionTokenHash);
  }
  res.json({ ok: true });
});

export const logoutAllSessions = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (req.user) {
    revokeAllUserSessions(req.user.id);
    addAuditLog(req.user.id, req.user.full_name, req.user.role, null, 'LOGOUT_ALL_SESSIONS', 'Revoked all active sessions');
  }
  res.json({ ok: true });
});
