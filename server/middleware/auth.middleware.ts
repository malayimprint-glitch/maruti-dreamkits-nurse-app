import type { NextFunction, Request, Response } from 'express';
import { type UserRole } from '../config/constants';
import { db } from '../db/connection';
import { AppError } from '../utils/errors';
import { sha256 } from '../utils/helpers';

export interface AuthUser {
  id: number;
  role: UserRole;
  full_name: string;
  email: string;
  mobile: string;
  is_verified_otp: number;
  is_active: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  sessionTokenHash?: string;
}

export type Permission =
  | 'nurse:self'
  | 'clinical:review_dossiers'
  | 'clinical:assess_competency'
  | 'clinical:review_screening'
  | 'clinical:recommend_status'
  | 'clinical:manage_risk_rules'
  | 'admin:approve_documents'
  | 'admin:manage_profiles'
  | 'admin:verify_payments'
  | 'admin:manage_settings'
  | 'admin:manage_police'
  | 'admin:manage_duties'
  | 'admin:manage_users'
  | 'admin:manage_support'
  | 'community:participate'
  | 'dashboard:view_metrics';

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  nurse: ['nurse:self', 'community:participate'],
  clinical_reviewer: [
    'clinical:review_dossiers',
    'clinical:assess_competency',
    'clinical:review_screening',
    'clinical:recommend_status',
    'clinical:manage_risk_rules',
    'community:participate',
    'dashboard:view_metrics',
  ],
  admin: [
    'clinical:review_dossiers',
    'clinical:assess_competency',
    'clinical:review_screening',
    'clinical:recommend_status',
    'clinical:manage_risk_rules',
    'admin:approve_documents',
    'admin:manage_profiles',
    'admin:verify_payments',
    'admin:manage_settings',
    'admin:manage_police',
    'admin:manage_duties',
    'admin:manage_users',
    'admin:manage_support',
    'community:participate',
    'dashboard:view_metrics',
  ],
};

export function hasPermission(role: UserRole | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    next(new AppError(401, 'Authentication required. Please sign in.', 'AUTH_REQUIRED'));
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token || token.length < 32) {
    next(new AppError(401, 'Missing or malformed session token.', 'INVALID_TOKEN'));
    return;
  }

  const tokenHash = sha256(token);
  const row = db
    .prepare(
      `SELECT s.expires_at, u.id, u.role, u.full_name, u.email, u.mobile, u.is_verified_otp, u.is_active
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as (AuthUser & { expires_at: string }) | undefined;

  if (!row) {
    next(new AppError(401, 'Invalid or expired session. Please sign in again.', 'SESSION_INVALID'));
    return;
  }

  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    next(new AppError(401, 'Session expired. Please sign in again.', 'SESSION_EXPIRED'));
    return;
  }

  if (!row.is_active) {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.id);
    next(new AppError(403, 'This account has been deactivated. Contact Maruti Dreamkits Admin.', 'ACCOUNT_INACTIVE'));
    return;
  }

  // Update sliding last_seen_at and user last_active_at softly
  db.prepare("UPDATE sessions SET last_seen_at = datetime('now') WHERE token_hash = ?").run(tokenHash);
  db.prepare("UPDATE users SET last_active_at = datetime('now') WHERE id = ?").run(row.id);

  req.user = {
    id: row.id,
    role: row.role,
    full_name: row.full_name,
    email: row.email,
    mobile: row.mobile,
    is_verified_otp: row.is_verified_otp,
    is_active: row.is_active,
  };
  req.sessionTokenHash = tokenHash;
  next();
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  requireAuth(req, _res, next);
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    requireAuth(req, res, (err) => {
      if (err) {
        next(err);
        return;
      }
      if (!req.user || !roles.includes(req.user.role)) {
        next(
          new AppError(
            403,
            `Access denied. Permitted roles: ${roles.join(', ')}.`,
            'FORBIDDEN_ROLE'
          )
        );
        return;
      }
      next();
    });
  };
}

export function requirePermission(permission: Permission) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    requireAuth(req, res, (err) => {
      if (err) {
        next(err);
        return;
      }
      if (!hasPermission(req.user?.role, permission)) {
        next(
          new AppError(
            403,
            'You do not have permission to perform this action.',
            'FORBIDDEN_PERMISSION'
          )
        );
        return;
      }
      next();
    });
  };
}

export const requireNurse = requireRole('nurse');
export const requireAdmin = requireRole('admin');
export const requireReviewerOrAdmin = requireRole('admin', 'clinical_reviewer');
