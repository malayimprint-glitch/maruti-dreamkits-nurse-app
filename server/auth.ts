import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { db, hashPasswordSync } from './db';

export interface AuthUser {
  id: number;
  role: 'nurse' | 'admin';
  full_name: string;
  email: string;
  mobile: string;
  is_verified_otp: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  sessionTokenHash?: string;
}

export function verifyPasswordSync(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function createSession(userId: number): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(
    userId,
    tokenHash,
    expiresAt
  );
  return { token, expiresAt };
}

export function revokeSession(tokenHash: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function isAdminClaimed(): boolean {
  const row = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number };
  return row.c > 0;
}

export function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

export function ensureEnvAdminUser(): AuthUser | null {
  const envPass = getEnvAdminPasscode();
  if (!envPass) return null;
  let admin = db.prepare("SELECT id, role, full_name, email, mobile, is_verified_otp FROM users WHERE role = 'admin' LIMIT 1").get() as AuthUser | undefined;
  if (!admin) {
    const info = db
      .prepare(
        "INSERT INTO users (role, full_name, email, mobile, password_hash, is_verified_otp) VALUES ('admin', 'Maruti Dreamkits Admin', 'admin@marutidreamkits.com', '9000000001', ?, 1)"
      )
      .run(hashPasswordSync(envPass));
    admin = db
      .prepare('SELECT id, role, full_name, email, mobile, is_verified_otp FROM users WHERE id = ?')
      .get(info.lastInsertRowid) as AuthUser;
  }
  return admin;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing session token.' });
    return;
  }
  const tokenHash = sha256(token);
  const row = db
    .prepare(
      `SELECT s.expires_at, u.id, u.role, u.full_name, u.email, u.mobile, u.is_verified_otp
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as (AuthUser & { expires_at: string }) | undefined;

  if (!row) {
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
    return;
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }

  req.user = {
    id: row.id,
    role: row.role,
    full_name: row.full_name,
    email: row.email,
    mobile: row.mobile,
    is_verified_otp: row.is_verified_otp,
  };
  req.sessionTokenHash = tokenHash;
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    next();
  });
}

export function requireNurse(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'nurse') {
      res.status(403).json({ error: 'Nurse account required for this action.' });
      return;
    }
    next();
  });
}
