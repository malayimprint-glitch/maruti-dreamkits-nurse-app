import crypto from 'crypto';
import { db, runInTransaction } from '../db/connection';
import type { AuthUser } from '../middleware/auth.middleware';
import { addAuditLog } from './audit.service';
import { AppError } from '../utils/errors';
import { hashPasswordSync, sha256, verifyPasswordSync } from '../utils/helpers';

const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_OTP_ATTEMPTS = 5;
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function assertAccountNotLocked(user: any): void {
  if (!user?.locked_until) return;
  const lockExpiry = new Date(user.locked_until).getTime();
  if (Number.isFinite(lockExpiry) && lockExpiry > Date.now()) {
    const minsRemaining = Math.max(1, Math.ceil((lockExpiry - Date.now()) / 60000));
    throw new AppError(
      429,
      `Account temporarily locked due to repeated failed sign-in attempts. Please try again in ${minsRemaining} minute(s).`,
      'ACCOUNT_LOCKED'
    );
  }
}

export function recordFailedLoginAttempt(user: any): void {
  if (!user?.id) return;
  const nextCount = Number(user.failed_login_attempts || 0) + 1;
  if (nextCount >= MAX_FAILED_LOGIN_ATTEMPTS) {
    const lockedUntil = new Date(Date.now() + LOGIN_LOCKOUT_MS).toISOString();
    db.prepare('UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?').run(
      nextCount,
      lockedUntil,
      user.id
    );
    addAuditLog(
      user.id,
      user.full_name || 'Unknown',
      user.role || 'nurse',
      user.role === 'nurse' ? user.id : null,
      'ACCOUNT_TEMP_LOCKED',
      `Locked account for 15 minutes after ${nextCount} failed sign-in attempts`,
      { failedAttempts: nextCount, lockedUntil }
    );
  } else {
    db.prepare('UPDATE users SET failed_login_attempts = ? WHERE id = ?').run(nextCount, user.id);
  }
}

export function clearFailedLoginAttempts(userId: number): void {
  db.prepare('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?').run(userId);
}

export function createSession(userId: number): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  runInTransaction(() => {
    db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
    db.prepare(
      "INSERT INTO sessions (user_id, token_hash, expires_at, last_seen_at) VALUES (?, ?, ?, datetime('now'))"
    ).run(userId, tokenHash, expiresAt);
    db.prepare("UPDATE users SET last_login_at = datetime('now'), failed_login_attempts = 0, locked_until = NULL WHERE id = ?").run(
      userId
    );
  });

  return { token, expiresAt };
}

export function revokeSession(tokenHash: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function revokeAllUserSessions(userId: number): void {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export function issueOtp(email: string, mobile: string): { code: string; devOtpPreview?: string } {
  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = sha256(code);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();

  db.prepare('UPDATE otp_codes SET consumed = 1 WHERE email = ? AND consumed = 0').run(email);
  db.prepare(
    'INSERT INTO otp_codes (email, mobile, code_hash, expires_at, consumed, attempts) VALUES (?, ?, ?, ?, 0, 0)'
  ).run(email, mobile, codeHash, expiresAt);

  return {
    code,
    devOtpPreview: process.env.NODE_ENV === 'production' ? undefined : code,
  };
}

export function verifyOtpForEmail(email: string, otp: string): AuthUser {
  const user = db
    .prepare('SELECT id, role, full_name, email, mobile, is_verified_otp, is_active FROM users WHERE email = ?')
    .get(email) as AuthUser | undefined;

  if (!user) {
    throw new AppError(404, 'Account not found.', 'USER_NOT_FOUND');
  }
  if (!user.is_active) {
    throw new AppError(403, 'Account is deactivated. Contact Maruti Dreamkits Admin.', 'ACCOUNT_INACTIVE');
  }

  const latestOtp = db
    .prepare('SELECT * FROM otp_codes WHERE email = ? AND consumed = 0 ORDER BY id DESC LIMIT 1')
    .get(email) as any;

  if (!latestOtp) {
    throw new AppError(400, 'No active verification code found. Please request a new OTP.', 'OTP_MISSING');
  }

  if ((latestOtp.attempts || 0) >= MAX_OTP_ATTEMPTS) {
    db.prepare('UPDATE otp_codes SET consumed = 1 WHERE id = ?').run(latestOtp.id);
    throw new AppError(
      429,
      'Too many incorrect OTP attempts. Please request a new verification code.',
      'OTP_MAX_ATTEMPTS'
    );
  }

  if (new Date(latestOtp.expires_at).getTime() < Date.now()) {
    db.prepare('UPDATE otp_codes SET consumed = 1 WHERE id = ?').run(latestOtp.id);
    throw new AppError(400, 'Verification code has expired. Please resend a new code.', 'OTP_EXPIRED');
  }

  if (!timingSafeStringEqual(String(latestOtp.code_hash), sha256(String(otp).trim()))) {
    db.prepare('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?').run(latestOtp.id);
    throw new AppError(400, 'Invalid verification code. Please check and try again.', 'OTP_INVALID');
  }

  runInTransaction(() => {
    db.prepare('UPDATE otp_codes SET consumed = 1 WHERE id = ?').run(latestOtp.id);
    db.prepare('UPDATE users SET is_verified_otp = 1 WHERE id = ?').run(user.id);
  });

  return { ...user, is_verified_otp: 1 };
}

export function isAdminClaimed(): boolean {
  const row = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin' AND is_active = 1").get() as {
    c: number;
  };
  return row.c > 0;
}

export function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

export function ensureEnvAdminUser(): AuthUser | null {
  const envPass = getEnvAdminPasscode();
  if (!envPass) return null;

  let admin = db
    .prepare(
      "SELECT id, role, full_name, email, mobile, is_verified_otp, is_active FROM users WHERE role = 'admin' AND is_active = 1 LIMIT 1"
    )
    .get() as AuthUser | undefined;

  if (!admin) {
    const info = db
      .prepare(
        "INSERT INTO users (role, full_name, email, mobile, password_hash, is_verified_otp, is_active) VALUES ('admin', 'Maruti Dreamkits Admin', 'admin@marutidreamkits.com', '9000000001', ?, 1, 1)"
      )
      .run(hashPasswordSync(envPass));
    admin = db
      .prepare('SELECT id, role, full_name, email, mobile, is_verified_otp, is_active FROM users WHERE id = ?')
      .get(info.lastInsertRowid) as AuthUser;
  }

  return admin;
}

export function authenticateStaff(email: string, password: string): AuthUser {
  const envPass = getEnvAdminPasscode();
  const normalizedEmail = email.trim().toLowerCase();

  if (
    envPass &&
    timingSafeStringEqual(password, envPass) &&
    (!normalizedEmail || normalizedEmail === 'admin@marutidreamkits.com')
  ) {
    const admin = ensureEnvAdminUser();
    if (admin) return admin;
  }

  const staff = normalizedEmail
    ? (db
        .prepare("SELECT * FROM users WHERE email = ? AND role IN ('admin', 'clinical_reviewer')")
        .get(normalizedEmail) as any)
    : (db.prepare("SELECT * FROM users WHERE role = 'admin' AND is_active = 1 LIMIT 1").get() as any);

  if (staff) {
    assertAccountNotLocked(staff);
  }

  if (!staff || !verifyPasswordSync(password, staff.password_hash)) {
    if (staff) recordFailedLoginAttempt(staff);
    throw new AppError(401, 'Invalid Staff / Admin credentials.', 'INVALID_CREDENTIALS');
  }

  if (!staff.is_active) {
    throw new AppError(403, 'This staff account is deactivated. Contact Maruti Dreamkits Admin.', 'ACCOUNT_INACTIVE');
  }

  clearFailedLoginAttempts(staff.id);

  return {
    id: staff.id,
    role: staff.role,
    full_name: staff.full_name,
    email: staff.email,
    mobile: staff.mobile,
    is_verified_otp: staff.is_verified_otp,
    is_active: staff.is_active,
  };
}

export function sanitizeUser(user: any): AuthUser {
  return {
    id: user.id,
    role: user.role,
    full_name: user.full_name,
    email: user.email,
    mobile: user.mobile,
    is_verified_otp: user.is_verified_otp,
    is_active: user.is_active ?? 1,
  };
}
