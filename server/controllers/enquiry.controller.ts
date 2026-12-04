import crypto from 'crypto';
import type { Request, Response } from 'express';
import { db } from '../db/connection';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { addAuditLog, addNotification } from '../services/audit.service';
import { AppError, asyncHandler } from '../utils/errors';
import { generateCode } from '../utils/helpers';
import {
  agencyDemoEnquirySchema,
  familyCareEnquirySchema,
  parseOrThrow,
  updateAgencyEnquirySchema,
  updateFamilyEnquirySchema,
} from '../validation/schemas';

function hashClientIp(req: Request): string {
  const raw = req.ip || req.socket.remoteAddress || 'unknown';
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24);
}

function notifyActiveAdmins(title: string, message: string, link: string) {
  const admins = db
    .prepare("SELECT id FROM users WHERE role = 'admin' AND is_active = 1")
    .all() as { id: number }[];
  for (const admin of admins) {
    addNotification(admin.id, title, message, 'info', link);
  }
}

function buildStatusCounts(table: 'agency_demo_enquiries' | 'family_care_enquiries'): Record<string, number> {
  const rows = db
    .prepare(`SELECT status as k, COUNT(*) as c FROM ${table} GROUP BY status`)
    .all() as { k: string; c: number }[];
  const out: Record<string, number> = {};
  for (const r of rows) {
    out[r.k] = Number(r.c || 0);
  }
  return out;
}

/**
 * PUBLIC: POST /api/enquiries/agency-demo
 * Accepts DreamCare OS, White-label Solution, Agency Partnership, or Custom Platform enquiries.
 * Protected by rate limiting, honeypot spam guard, Zod validation, and 15-minute duplicate detection.
 */
export const submitAgencyDemoEnquiry = asyncHandler(async (req: Request, res: Response) => {
  const body = parseOrThrow(agencyDemoEnquirySchema, req.body);

  // Honeypot spam check
  if (body.website && body.website.trim().length > 0) {
    throw new AppError(400, 'Unable to process submission.', 'SPAM_DETECTED');
  }

  // Duplicate submission protection (same work email or mobile + organisation within 15 minutes)
  const existing = db
    .prepare(
      `SELECT id, enquiry_ref, created_at
       FROM agency_demo_enquiries
       WHERE (work_email = ? OR mobile = ?)
         AND lower(organisation_name) = lower(?)
         AND created_at >= datetime('now', '-15 minutes')
       ORDER BY id DESC
       LIMIT 1`
    )
    .get(body.work_email, body.mobile, body.organisation_name) as
    | { id: number; enquiry_ref: string; created_at: string }
    | undefined;

  if (existing) {
    throw new AppError(
      409,
      `We already received your demo enquiry (Reference: ${existing.enquiry_ref}). Our team will reach out shortly—no need to submit again.`,
      'DUPLICATE_ENQUIRY',
      { enquiryRef: existing.enquiry_ref }
    );
  }

  const enquiryRef = generateCode('DCO');
  const ipHash = hashClientIp(req);

  const info = db
    .prepare(
      `INSERT INTO agency_demo_enquiries (
        enquiry_ref, full_name, organisation_name, work_email, mobile, city,
        organisation_type, approx_patients, approx_nurses, interested_in, message,
        status, ip_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', ?)`
    )
    .run(
      enquiryRef,
      body.full_name,
      body.organisation_name,
      body.work_email,
      body.mobile,
      body.city,
      body.organisation_type,
      body.approx_patients,
      body.approx_nurses,
      body.interested_in,
      body.message,
      ipHash
    );

  notifyActiveAdmins(
    `New Agency Enquiry (${enquiryRef})`,
    `${body.organisation_name} (${body.city}) requested information on ${body.interested_in}.`,
    '/admin/enquiries?tab=agency'
  );

  res.status(201).json({
    ok: true,
    enquiryId: Number(info.lastInsertRowid),
    enquiryRef,
    message:
      'Your DreamCare OS demo request has been recorded. Our team will review your requirements and contact you using the details provided.',
  });
});

/**
 * PUBLIC: POST /api/enquiries/family-care
 * Accepts confidential homecare enquiries from families and patients.
 * Stored strictly in SQLite for Admin coordination only—never exposed to public users, nurses, or clinical reviewers.
 */
export const submitFamilyCareEnquiry = asyncHandler(async (req: Request, res: Response) => {
  const body = parseOrThrow(familyCareEnquirySchema, req.body);

  // Honeypot spam check
  if (body.website && body.website.trim().length > 0) {
    throw new AppError(400, 'Unable to process submission.', 'SPAM_DETECTED');
  }

  // Duplicate submission protection (same mobile + care category within 15 minutes)
  const existing = db
    .prepare(
      `SELECT id, enquiry_ref, created_at
       FROM family_care_enquiries
       WHERE mobile = ?
         AND required_care_category = ?
         AND created_at >= datetime('now', '-15 minutes')
       ORDER BY id DESC
       LIMIT 1`
    )
    .get(body.mobile, body.required_care_category) as
    | { id: number; enquiry_ref: string; created_at: string }
    | undefined;

  if (existing) {
    throw new AppError(
      409,
      `We already received your care enquiry (Reference: ${existing.enquiry_ref}). Our care coordination team will reach out shortly.`,
      'DUPLICATE_ENQUIRY',
      { enquiryRef: existing.enquiry_ref }
    );
  }

  const enquiryRef = generateCode('FCE');
  const ipHash = hashClientIp(req);

  const info = db
    .prepare(
      `INSERT INTO family_care_enquiries (
        enquiry_ref, full_name, mobile, email, city_locality,
        patient_care_requirement, required_care_category, expected_start_date,
        preferred_duty_type, message, status, ip_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', ?)`
    )
    .run(
      enquiryRef,
      body.full_name,
      body.mobile,
      body.email,
      body.city_locality,
      body.patient_care_requirement,
      body.required_care_category,
      body.expected_start_date,
      body.preferred_duty_type,
      body.message,
      ipHash
    );

  // Notify Admins with non-identifying reference, city, and care category only
  notifyActiveAdmins(
    `New Confidential Care Enquiry (${enquiryRef})`,
    `A family care enquiry for ${body.required_care_category} (${body.city_locality}) was submitted for Admin review.`,
    '/admin/enquiries?tab=family'
  );

  res.status(201).json({
    ok: true,
    enquiryId: Number(info.lastInsertRowid),
    enquiryRef,
    message:
      'Your homecare enquiry has been submitted confidentially. Our Admin care coordination desk will review your requirements and contact you to discuss availability and next steps.',
  });
});

/**
 * ADMIN ONLY: GET /api/admin/enquiries/agency-demo
 */
export const listAdminAgencyEnquiries = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const status = String(req.query.status || '').trim();
  const interestedIn = String(req.query.interestedIn || '').trim();
  const q = String(req.query.q || '').trim().toLowerCase();

  let sql = `
    SELECT e.*, u.full_name as assigned_admin_name
    FROM agency_demo_enquiries e
    LEFT JOIN users u ON u.id = e.assigned_admin_id
    WHERE 1=1
  `;
  const params: unknown[] = [];

  if (status && status !== 'All') {
    sql += ' AND e.status = ?';
    params.push(status);
  }
  if (interestedIn && interestedIn !== 'All') {
    sql += ' AND e.interested_in = ?';
    params.push(interestedIn);
  }
  if (q) {
    sql +=
      ' AND (lower(e.enquiry_ref) LIKE ? OR lower(e.full_name) LIKE ? OR lower(e.organisation_name) LIKE ? OR lower(e.work_email) LIKE ? OR e.mobile LIKE ? OR lower(e.city) LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }

  sql += ' ORDER BY e.created_at DESC, e.id DESC';
  const enquiries = db.prepare(sql).all(...params);
  const statusCounts = buildStatusCounts('agency_demo_enquiries');
  const totalCount = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  res.json({
    ok: true,
    enquiries,
    summary: {
      total: totalCount,
      byStatus: statusCounts,
      converted: statusCounts.Converted || 0,
      newCount: statusCounts.New || 0,
      demosScheduled: statusCounts['Demo Scheduled'] || 0,
    },
  });
});

/**
 * ADMIN ONLY: PATCH /api/admin/enquiries/agency-demo/:id
 */
export const updateAdminAgencyEnquiry = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'Invalid enquiry ID.', 'INVALID_ID');
  }

  const existing = db.prepare('SELECT * FROM agency_demo_enquiries WHERE id = ?').get(id) as any;
  if (!existing) {
    throw new AppError(404, 'Agency demo enquiry not found.', 'NOT_FOUND');
  }

  const body = parseOrThrow(updateAgencyEnquirySchema, req.body);
  const nextStatus = body.status ?? existing.status;
  const nextDemoDate = body.demo_scheduled_date !== undefined ? body.demo_scheduled_date : existing.demo_scheduled_date;
  const nextNotes = body.internal_notes !== undefined ? body.internal_notes : existing.internal_notes;

  db.prepare(
    `UPDATE agency_demo_enquiries
     SET status = ?, demo_scheduled_date = ?, internal_notes = ?, assigned_admin_id = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(nextStatus, nextDemoDate, nextNotes, req.user!.id, id);

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    null,
    'AGENCY_ENQUIRY_UPDATED',
    `Updated agency enquiry ${existing.enquiry_ref} (${existing.organisation_name}): ${existing.status} -> ${nextStatus}`,
    {
      enquiryId: id,
      enquiryRef: existing.enquiry_ref,
      previousStatus: existing.status,
      newStatus: nextStatus,
      demoScheduledDate: nextDemoDate,
    }
  );

  const updated = db
    .prepare(
      `SELECT e.*, u.full_name as assigned_admin_name
       FROM agency_demo_enquiries e
       LEFT JOIN users u ON u.id = e.assigned_admin_id
       WHERE e.id = ?`
    )
    .get(id);

  res.json({ ok: true, enquiry: updated });
});

/**
 * ADMIN ONLY: GET /api/admin/enquiries/family-care
 * Confidential patient/family care requirements — strictly restricted to Admin role.
 */
export const listAdminFamilyEnquiries = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const status = String(req.query.status || '').trim();
  const category = String(req.query.category || '').trim();
  const city = String(req.query.city || '').trim().toLowerCase();
  const q = String(req.query.q || '').trim().toLowerCase();

  let sql = `
    SELECT e.*, u.full_name as assigned_admin_name
    FROM family_care_enquiries e
    LEFT JOIN users u ON u.id = e.assigned_admin_id
    WHERE 1=1
  `;
  const params: unknown[] = [];

  if (status && status !== 'All') {
    sql += ' AND e.status = ?';
    params.push(status);
  }
  if (category && category !== 'All') {
    sql += ' AND e.required_care_category = ?';
    params.push(category);
  }
  if (city) {
    sql += ' AND lower(e.city_locality) LIKE ?';
    params.push(`%${city}%`);
  }
  if (q) {
    sql +=
      ' AND (lower(e.enquiry_ref) LIKE ? OR lower(e.full_name) LIKE ? OR e.mobile LIKE ? OR lower(e.city_locality) LIKE ? OR lower(e.required_care_category) LIKE ? OR lower(e.patient_care_requirement) LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }

  sql += ' ORDER BY e.created_at DESC, e.id DESC';
  const enquiries = db.prepare(sql).all(...params);
  const statusCounts = buildStatusCounts('family_care_enquiries');
  const totalCount = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  res.json({
    ok: true,
    enquiries,
    summary: {
      total: totalCount,
      byStatus: statusCounts,
      newCount: statusCounts.New || 0,
      inProgress:
        (statusCounts['Requirement Under Review'] || 0) +
        (statusCounts['Professional Search'] || 0) +
        (statusCounts['Coordination in Progress'] || 0),
    },
  });
});

/**
 * ADMIN ONLY: PATCH /api/admin/enquiries/family-care/:id
 */
export const updateAdminFamilyEnquiry = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'Invalid enquiry ID.', 'INVALID_ID');
  }

  const existing = db.prepare('SELECT * FROM family_care_enquiries WHERE id = ?').get(id) as any;
  if (!existing) {
    throw new AppError(404, 'Family care enquiry not found.', 'NOT_FOUND');
  }

  const body = parseOrThrow(updateFamilyEnquirySchema, req.body);
  const nextStatus = body.status ?? existing.status;
  const nextNotes = body.internal_notes !== undefined ? body.internal_notes : existing.internal_notes;

  db.prepare(
    `UPDATE family_care_enquiries
     SET status = ?, internal_notes = ?, assigned_admin_id = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(nextStatus, nextNotes, req.user!.id, id);

  // Record audit trail using only non-identifying reference ID and status transition
  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    null,
    'FAMILY_ENQUIRY_UPDATED',
    `Updated confidential family enquiry ${existing.enquiry_ref}: ${existing.status} -> ${nextStatus}`,
    {
      enquiryId: id,
      enquiryRef: existing.enquiry_ref,
      previousStatus: existing.status,
      newStatus: nextStatus,
      careCategory: existing.required_care_category,
    }
  );

  const updated = db
    .prepare(
      `SELECT e.*, u.full_name as assigned_admin_name
       FROM family_care_enquiries e
       LEFT JOIN users u ON u.id = e.assigned_admin_id
       WHERE e.id = ?`
    )
    .get(id);

  res.json({ ok: true, enquiry: updated });
});
