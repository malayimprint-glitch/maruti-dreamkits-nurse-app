import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { PRIVATE_UPLOAD_DIR } from '../db/connection';

export function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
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

export function generateCode(prefix: string, length = 6): string {
  const num = crypto.randomInt(10 ** (length - 1), 10 ** length);
  return `${prefix}-${num}`;
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function haversineKm(
  lat1: number | null,
  lng1: number | null,
  lat2: number | null,
  lng2: number | null
): number | null {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const km = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(km * 10) / 10;
}

export function resolvePrivateFilePath(storedName: string): string | null {
  if (!storedName || storedName.includes('/') || storedName.includes('\\') || storedName.includes('..')) {
    return null;
  }
  const root = path.resolve(PRIVATE_UPLOAD_DIR);
  const full = path.resolve(root, storedName);
  if (!full.startsWith(root + path.sep)) return null;
  if (!fs.existsSync(full)) return null;
  return full;
}

export function formatProfileRow(row: any) {
  if (!row) return null;
  return {
    ...row,
    languages: safeJsonParse<string[]>(row.languages_json, []),
    skills: safeJsonParse<any[]>(row.skills_json, []),
    preferred_services: safeJsonParse<string[]>(row.preferred_services_json, []),
    shift_preferences: safeJsonParse<string[]>(row.shift_preferences_json, []),
    preferred_working_days: safeJsonParse<string[]>(
      row.preferred_working_days_json,
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    ),
  };
}

export function formatDocRow(row: any, history?: any[]) {
  return {
    id: row.id,
    user_id: row.user_id,
    doc_type: row.doc_type,
    file_reference: row.file_reference || `MDK-DOC-${10000 + Number(row.id || 0)}`,
    original_name: row.original_name,
    mime_type: row.mime_type,
    file_size: row.file_size,
    expiry_date: row.expiry_date || '',
    status: row.status,
    verification_status: row.verification_status || mapLegacyDocToVerificationStatus(row.status),
    admin_comment: row.admin_comment || '',
    ai_ocr: safeJsonParse(row.ai_ocr_json, null),
    uploaded_at: row.uploaded_at,
    updated_at: row.updated_at,
    reupload_history: history || [],
  };
}

export function mapLegacyDocToVerificationStatus(status: string): string {
  switch (status) {
    case 'Verified':
      return 'Verified';
    case 'Expired':
      return 'Expired';
    case 'Rejected':
    case 'Issue Found':
      return 'Issue Found';
    case 'In Progress':
      return 'In Progress';
    case 'Uploaded':
    case 'Pending':
      return 'Pending';
    default:
      return 'Not Started';
  }
}
