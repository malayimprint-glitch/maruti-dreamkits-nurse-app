import fs from 'fs';
import path from 'path';
import type { Request, Response } from 'express';
import {
  CONSENT_DEFINITIONS,
  LEGAL_CONFIG_DEFAULTS,
  POLICY_VERSIONS,
  PRIVACY_REQUEST_STATUSES,
  PRIVACY_REQUEST_TYPES,
} from '../config/constants';
import { db, runInTransaction } from '../db/connection';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { addAuditLog, addNotification } from '../services/audit.service';
import { AppError, asyncHandler } from '../utils/errors';
import { generateCode, sha256 } from '../utils/helpers';
import {
  createPrivacyRequestSchema,
  parseOrThrow,
  recordConsentSchema,
  updateLegalConfigSchema,
  updatePrivacyRequestSchema,
} from '../validation/schemas';

const BACKUP_DIR = path.resolve(process.cwd(), 'private_backups');
const BACKUP_FILENAME_RE = /^mdk-backup-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-\d{3}\.sqlite$/;

function ensureBackupDir(): string {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });
  }
  return BACKUP_DIR;
}

export function getLegalConfigMap(): Record<string, string> {
  const keys = Object.keys(LEGAL_CONFIG_DEFAULTS);
  const placeholders = keys.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT key, value FROM platform_settings WHERE key IN (${placeholders})`)
    .all(...keys) as { key: string; value: string }[];

  const config: Record<string, string> = { ...LEGAL_CONFIG_DEFAULTS };
  for (const row of rows) {
    if (row.value) config[row.key] = row.value;
  }
  return config;
}

export function appendUserConsent(params: {
  userId: number;
  consentType: string;
  consentGiven: boolean;
  action: 'granted' | 'withdrawn' | 'renewed';
  ip?: string;
  userAgent?: string;
}) {
  const def = CONSENT_DEFINITIONS.find((c) => c.key === params.consentType);
  if (!def) {
    throw new AppError(400, 'Unknown consent category.', 'INVALID_CONSENT_TYPE');
  }
  const policyVersion = POLICY_VERSIONS[def.policyKey];
  const ipHash = params.ip ? sha256(params.ip).slice(0, 24) : '';
  const ua = String(params.userAgent || '').slice(0, 220);

  db.prepare(
    `INSERT INTO user_consents (
      user_id, consent_type, policy_version, consent_given, is_optional, action, ip_hash, user_agent
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.userId,
    def.key,
    policyVersion,
    params.consentGiven ? 1 : 0,
    def.isOptional ? 1 : 0,
    params.action,
    ipHash,
    ua
  );
}

// Public non-sensitive legal configuration & policy versions
export const getPublicLegalConfig = asyncHandler(async (_req: Request, res: Response) => {
  res.json({
    ok: true,
    draftNotice:
      'These documents are structured business drafts prepared for review by a qualified legal professional under applicable Indian laws (including the Digital Personal Data Protection framework). Bracketed fields indicate business/legal details awaiting formal approval.',
    policyVersions: POLICY_VERSIONS,
    consentDefinitions: CONSENT_DEFINITIONS,
    privacyRequestTypes: PRIVACY_REQUEST_TYPES,
    legalConfig: getLegalConfigMap(),
  });
});

// Authenticated nurse/user: view own consents, renewal status, and privacy/grievance requests
export const getMyPrivacyCenter = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;

  const history = db
    .prepare('SELECT * FROM user_consents WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100')
    .all(userId) as any[];

  const latestByType: Record<string, any> = {};
  for (const row of history) {
    if (!latestByType[row.consent_type]) {
      latestByType[row.consent_type] = row;
    }
  }

  const consents = CONSENT_DEFINITIONS.map((def) => {
    const latest = latestByType[def.key] || null;
    const currentPolicyVersion = POLICY_VERSIONS[def.policyKey];
    const needsRenewal = Boolean(latest && latest.consent_given === 1 && latest.policy_version !== currentPolicyVersion);
    return {
      key: def.key,
      label: def.label,
      description: def.description,
      isOptional: def.isOptional,
      policyKey: def.policyKey,
      currentPolicyVersion,
      consentGiven: latest ? Boolean(latest.consent_given) : false,
      acceptedPolicyVersion: latest?.policy_version || null,
      lastAction: latest?.action || null,
      lastUpdatedAt: latest?.created_at || null,
      needsRenewal,
    };
  });

  const requests = db
    .prepare(
      `SELECT r.*, u.full_name as handler_name
       FROM privacy_requests r
       LEFT JOIN users u ON u.id = r.handled_by
       WHERE r.user_id = ?
       ORDER BY r.created_at DESC, r.id DESC`
    )
    .all(userId);

  res.json({
    ok: true,
    policyVersions: POLICY_VERSIONS,
    legalConfig: getLegalConfigMap(),
    consents,
    consentHistory: history,
    requests,
    requestTypes: PRIVACY_REQUEST_TYPES,
  });
});

// Append-only explicit consent grant, renewal, or optional withdrawal
export const recordMyConsent = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const data = parseOrThrow(recordConsentSchema, req.body);
  const def = CONSENT_DEFINITIONS.find((c) => c.key === data.consent_type);
  if (!def) {
    throw new AppError(400, 'Invalid consent category.', 'INVALID_CONSENT_TYPE');
  }

  // Mandatory consents cannot be silently withdrawn without an Account Closure / Deletion request
  if (!def.isOptional && !data.consent_given) {
    throw new AppError(
      400,
      'This consent is required to operate your active portal account. To withdraw mandatory data processing consent, please submit an Account Closure / Deletion request below.',
      'MANDATORY_CONSENT_REQUIRED'
    );
  }

  const previous = db
    .prepare('SELECT * FROM user_consents WHERE user_id = ? AND consent_type = ? ORDER BY id DESC LIMIT 1')
    .get(user.id, def.key) as any;

  const action: 'granted' | 'withdrawn' | 'renewed' = !data.consent_given
    ? 'withdrawn'
    : previous && previous.consent_given === 1
      ? 'renewed'
      : 'granted';

  runInTransaction(() => {
    appendUserConsent({
      userId: user.id,
      consentType: def.key,
      consentGiven: data.consent_given,
      action,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    addAuditLog(
      user.id,
      user.full_name,
      user.role,
      user.role === 'nurse' ? user.id : null,
      'USER_CONSENT_RECORDED',
      `${action.toUpperCase()} consent for ${def.label} (v${POLICY_VERSIONS[def.policyKey]})`,
      { consentType: def.key, action, policyVersion: POLICY_VERSIONS[def.policyKey], consentGiven: data.consent_given }
    );
  });

  res.status(201).json({
    ok: true,
    action,
    consentType: def.key,
    policyVersion: POLICY_VERSIONS[def.policyKey],
    message:
      action === 'withdrawn'
        ? `Optional consent for "${def.label}" has been withdrawn and logged.`
        : `Consent for "${def.label}" has been ${action} and recorded with timestamp.`,
  });
});

// Submit tracked privacy request / account closure / grievance
export const createMyPrivacyRequest = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const data = parseOrThrow(createPrivacyRequestSchema, req.body);
  const requestRef = generateCode('PRV', 6);

  const created = runInTransaction(() => {
    const info = db
      .prepare(
        `INSERT INTO privacy_requests (request_ref, user_id, request_type, subject, details, status)
         VALUES (?, ?, ?, ?, ?, 'Submitted')`
      )
      .run(requestRef, user.id, data.request_type, data.subject, data.details);

    addNotification(
      user.id,
      `Privacy Request Logged (${requestRef})`,
      `Your ${data.request_type} has been logged under reference ${requestRef}. Maruti Dreamkits Admin will review and update its status here.`,
      'info',
      '/nurse/privacy-settings'
    );

    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin' AND is_active = 1").all() as { id: number }[];
    for (const admin of admins) {
      addNotification(
        admin.id,
        `New ${data.request_type} (${requestRef})`,
        `${user.full_name} submitted a ${data.request_type}: "${data.subject}".`,
        data.request_type === 'Privacy Grievance / Complaint' ? 'warning' : 'info',
        '/admin/enquiries'
      );
    }

    addAuditLog(
      user.id,
      user.full_name,
      user.role,
      user.role === 'nurse' ? user.id : null,
      'PRIVACY_REQUEST_CREATED',
      `Submitted ${data.request_type} (${requestRef}): ${data.subject}`,
      { requestRef, requestType: data.request_type }
    );

    return db.prepare('SELECT * FROM privacy_requests WHERE id = ?').get(info.lastInsertRowid);
  });

  res.status(201).json({
    ok: true,
    request: created,
    message: `Request submitted successfully under reference ${requestRef}.`,
  });
});

// Admin: list all privacy & grievance requests
export const adminListPrivacyRequests = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const status = String(req.query.status || '').trim();
  const type = String(req.query.type || '').trim();
  const q = String(req.query.q || '').trim().toLowerCase();

  const where: string[] = [];
  const params: any[] = [];
  if (status && status !== 'All') {
    where.push('r.status = ?');
    params.push(status);
  }
  if (type && type !== 'All') {
    where.push('r.request_type = ?');
    params.push(type);
  }

  const sqlWhere = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT r.*, u.full_name as user_name, u.email as user_email, u.mobile as user_mobile,
              u.role as user_role, h.full_name as handler_name
       FROM privacy_requests r
       JOIN users u ON u.id = r.user_id
       LEFT JOIN users h ON h.id = r.handled_by
       ${sqlWhere}
       ORDER BY r.created_at DESC, r.id DESC`
    )
    .all(...params) as any[];

  const filtered = q
    ? rows.filter((r) =>
        `${r.request_ref} ${r.user_name} ${r.user_email} ${r.request_type} ${r.subject} ${r.details}`
          .toLowerCase()
          .includes(q)
      )
    : rows;

  res.json({
    ok: true,
    requests: filtered,
    statuses: PRIVACY_REQUEST_STATUSES,
    types: PRIVACY_REQUEST_TYPES,
  });
});

// Admin: update privacy / grievance request status & response
export const adminUpdatePrivacyRequest = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'Invalid privacy request ID.', 'INVALID_ID');
  }

  const data = parseOrThrow(updatePrivacyRequestSchema, req.body);
  const existing = db.prepare('SELECT * FROM privacy_requests WHERE id = ?').get(id) as any;
  if (!existing) {
    throw new AppError(404, 'Privacy request not found.', 'NOT_FOUND');
  }

  const updated = runInTransaction(() => {
    db.prepare(
      `UPDATE privacy_requests
       SET status = ?, admin_response = ?, handled_by = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(data.status, data.admin_response, req.user!.id, id);

    addNotification(
      existing.user_id,
      `Privacy Request Updated (${existing.request_ref})`,
      `Status changed to "${data.status}". Response: ${data.admin_response}`,
      'info',
      '/nurse/privacy-settings'
    );

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      existing.user_id,
      'PRIVACY_REQUEST_UPDATED',
      `Updated ${existing.request_ref} (${existing.request_type}) from ${existing.status} to ${data.status}`,
      { requestId: id, requestRef: existing.request_ref, from: existing.status, to: data.status }
    );

    return db.prepare('SELECT * FROM privacy_requests WHERE id = ?').get(id);
  });

  res.json({ ok: true, request: updated });
});

// Admin: update configurable legal/business placeholder fields
export const adminUpdateLegalConfig = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = parseOrThrow(updateLegalConfigSchema, req.body);
  const entries = Object.entries(data).filter(([, val]) => val !== undefined);
  if (entries.length === 0) {
    throw new AppError(400, 'No legal configuration fields provided.', 'VALIDATION_ERROR');
  }

  runInTransaction(() => {
    const upsert = db.prepare(
      `INSERT INTO platform_settings (key, value, updated_by, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = datetime('now')`
    );
    for (const [k, v] of entries) {
      upsert.run(k, String(v), req.user!.id);
    }

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      null,
      'LEGAL_CONFIG_UPDATED',
      `Updated legal configuration fields: ${entries.map(([k]) => k).join(', ')}`,
      { updatedKeys: entries.map(([k]) => k) }
    );
  });

  res.json({ ok: true, legalConfig: getLegalConfigMap() });
});

// Admin-only: Sanitized Nurse Data Export (JSON or CSV) — audited, never exposes password hashes or session tokens
export const adminExportNursesData = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const format = String(req.query.format || 'json').toLowerCase() === 'csv' ? 'csv' : 'json';

  const rows = db
    .prepare(
      `SELECT u.id as user_id, u.full_name, u.email, u.mobile, u.is_active, u.is_verified_otp, u.created_at,
              p.application_id, p.city, p.state, p.qualification, p.experience_years,
              p.council_name, p.registration_number, p.application_status, p.verification_status,
              COALESCE(pv.status, 'Not Started') as police_status,
              COALESCE(b.badge_status, 'Not Available') as badge_status,
              COALESCE(ns.plan_code, 'free') as subscription_plan,
              (SELECT COUNT(*) FROM nurse_documents d WHERE d.user_id = u.id) as uploaded_docs_count,
              (SELECT COUNT(*) FROM nurse_skills s WHERE s.user_id = u.id) as skills_count,
              (SELECT COUNT(*) FROM user_consents c WHERE c.user_id = u.id AND c.consent_given = 1) as consents_recorded
       FROM users u
       LEFT JOIN nurse_profiles p ON p.user_id = u.id
       LEFT JOIN police_verifications pv ON pv.user_id = u.id
       LEFT JOIN badge_applications b ON b.user_id = u.id
       LEFT JOIN nurse_subscriptions ns ON ns.user_id = u.id
       WHERE u.role = 'nurse'
       ORDER BY u.created_at DESC`
    )
    .all() as any[];

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    null,
    'ADMIN_NURSE_DATA_EXPORT',
    `Exported ${rows.length} nurse records as ${format.toUpperCase()}`,
    { format, recordCount: rows.length }
  );

  const stamp = new Date().toISOString().slice(0, 10);
  if (format === 'csv') {
    const headers = [
      'user_id',
      'application_id',
      'full_name',
      'email',
      'mobile',
      'city',
      'state',
      'qualification',
      'experience_years',
      'council_name',
      'registration_number',
      'application_status',
      'verification_status',
      'police_status',
      'badge_status',
      'subscription_plan',
      'uploaded_docs_count',
      'skills_count',
      'consents_recorded',
      'is_active',
      'created_at',
    ];
    const escapeCsv = (val: any) => {
      const s = String(val ?? '');
      // Prevent CSV formula injection
      const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const csvLines = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => escapeCsv(r[h])).join(',')),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="mdk-nurses-export-${stamp}.csv"`);
    res.send(csvLines.join('\n'));
    return;
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="mdk-nurses-export-${stamp}.json"`);
  res.json({
    ok: true,
    exportedAt: new Date().toISOString(),
    exportedBy: req.user!.email,
    recordCount: rows.length,
    nurses: rows,
  });
});

// Admin-only: Create safe live SQLite backup into private_backups/
export const adminCreateDatabaseBackup = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const dir = ensureBackupDir();
  const now = new Date();
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  const fileName = `mdk-backup-${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}_${pad(now.getUTCHours())}-${pad(now.getUTCMinutes())}-${pad(now.getUTCSeconds())}-${pad(now.getUTCMilliseconds(), 3)}.sqlite`;
  const destPath = path.resolve(dir, fileName);

  if (!destPath.startsWith(dir + path.sep)) {
    throw new AppError(400, 'Invalid backup path.', 'INVALID_PATH');
  }

  await db.backup(destPath);
  const stat = fs.statSync(destPath);

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    null,
    'ADMIN_DB_BACKUP_CREATED',
    `Created SQLite database backup (${fileName}, ${stat.size} bytes)`,
    { fileName, sizeBytes: stat.size }
  );

  res.status(201).json({
    ok: true,
    backup: {
      fileName,
      sizeBytes: stat.size,
      createdAt: stat.mtime.toISOString(),
    },
    message: 'Database backup created successfully in private server storage.',
  });
});

// Admin-only: List existing SQLite backups
export const adminListDatabaseBackups = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const dir = ensureBackupDir();
  const files = fs
    .readdirSync(dir)
    .filter((f) => BACKUP_FILENAME_RE.test(f))
    .map((f) => {
      const full = path.resolve(dir, f);
      const st = fs.statSync(full);
      return {
        fileName: f,
        sizeBytes: st.size,
        createdAt: st.mtime.toISOString(),
      };
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  res.json({ ok: true, backups: files });
});

// Admin-only: Download a specific SQLite backup file (strict path-traversal confinement + audit log)
export const adminDownloadDatabaseBackup = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const fileName = String(req.params.filename || '').trim();
  if (!BACKUP_FILENAME_RE.test(fileName)) {
    throw new AppError(400, 'Invalid backup filename.', 'INVALID_FILENAME');
  }

  const dir = ensureBackupDir();
  const fullPath = path.resolve(dir, fileName);
  if (!fullPath.startsWith(dir + path.sep) || !fs.existsSync(fullPath)) {
    throw new AppError(404, 'Backup file not found.', 'NOT_FOUND');
  }

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    null,
    'ADMIN_DB_BACKUP_DOWNLOADED',
    `Downloaded SQLite backup ${fileName}`,
    { fileName }
  );

  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(fullPath);
});
