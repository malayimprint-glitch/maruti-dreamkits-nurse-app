import type { Response } from 'express';
import { db, runInTransaction } from '../db/connection';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
  assertAssignmentAccess,
  buildFamilyReadyAssignmentPackage,
  formatAssignmentSummaryForRole,
  getAssignmentWorkspacePayload,
  notifyAdminsOfClinicalAlert,
  validateAndFlagVital,
} from '../services/assignment.service';
import { addAuditLog, addNotification } from '../services/audit.service';
import { AppError, asyncHandler } from '../utils/errors';
import { safeJsonParse } from '../utils/helpers';
import {
  amendCareNoteSchema,
  assignmentCarePlanUpdateSchema,
  assignmentStatusUpdateSchema,
  createCareNoteSchema,
  createCareTaskSchema,
  parseOrThrow,
  recordVitalSchema,
  updateCareTaskSchema,
} from '../validation/schemas';

function parsePositiveId(raw: string | undefined, label: string) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, `Invalid ${label}.`, 'INVALID_ID');
  }
  return id;
}

export const listAssignments = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const statusFilter = String(req.query.status || '').trim();
  const searchQuery = String(req.query.q || '').trim().toLowerCase();
  const nurseIdFilter = req.query.nurseId ? Number(req.query.nurseId) : null;

  const whereClauses: string[] = [];
  const params: any[] = [];

  if (user.role === 'nurse') {
    whereClauses.push('a.nurse_id = ?');
    params.push(user.id);
  } else if (nurseIdFilter && Number.isInteger(nurseIdFilter) && nurseIdFilter > 0) {
    whereClauses.push('a.nurse_id = ?');
    params.push(nurseIdFilter);
  }

  if (statusFilter && statusFilter !== 'All') {
    whereClauses.push('a.status = ?');
    params.push(statusFilter);
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT a.*, d.duty_code, d.title as duty_title, d.risk_classification,
              u.full_name as nurse_name, u.mobile as nurse_mobile,
              p.application_id as nurse_application_id,
              COALESCE(b.badge_status, 'Not Available') as nurse_badge_status,
              (SELECT COUNT(*) FROM assignment_care_tasks t WHERE t.assignment_id = a.id AND t.completion_status = 'Pending') as pending_tasks_count,
              (SELECT COUNT(*) FROM assignment_vitals v WHERE v.assignment_id = a.id AND v.is_unusual = 1) as unusual_vitals_count,
              (SELECT COUNT(*) FROM assignment_care_notes n WHERE n.assignment_id = a.id AND (n.is_incident = 1 OR n.requires_admin_attention = 1)) as escalation_notes_count
       FROM assignments a
       JOIN duties d ON d.id = a.duty_id
       JOIN users u ON u.id = a.nurse_id
       LEFT JOIN nurse_profiles p ON p.user_id = a.nurse_id
       LEFT JOIN badge_applications b ON b.user_id = a.nurse_id
       ${whereSql}
       ORDER BY CASE a.status
                  WHEN 'Active' THEN 0
                  WHEN 'Upcoming' THEN 1
                  WHEN 'Confirmed' THEN 2
                  WHEN 'On Hold' THEN 3
                  WHEN 'Disputed' THEN 4
                  WHEN 'Completed' THEN 5
                  ELSE 6
                END,
                a.start_date DESC, a.id DESC`
    )
    .all(...params) as any[];

  const filtered = searchQuery
    ? rows.filter((r) =>
        `${r.assignment_ref} ${r.duty_code} ${r.duty_title} ${r.care_category} ${r.general_location} ${r.city} ${r.nurse_name || ''}`
          .toLowerCase()
          .includes(searchQuery)
      )
    : rows;

  const assignments = filtered.map((r) => ({
    ...formatAssignmentSummaryForRole(r, user.role),
    pending_tasks_count: Number(r.pending_tasks_count || 0),
    unusual_vitals_count: Number(r.unusual_vitals_count || 0),
    escalation_notes_count: Number(r.escalation_notes_count || 0),
  }));

  const counts = {
    total: assignments.length,
    confirmed: assignments.filter((a) => a.status === 'Confirmed').length,
    upcoming: assignments.filter((a) => a.status === 'Upcoming').length,
    active: assignments.filter((a) => a.status === 'Active').length,
    onHold: assignments.filter((a) => a.status === 'On Hold').length,
    completed: assignments.filter((a) => a.status === 'Completed').length,
    cancelled: assignments.filter((a) => a.status === 'Cancelled').length,
    disputed: assignments.filter((a) => a.status === 'Disputed').length,
  };

  res.json({ ok: true, assignments, counts });
});

export const getAssignmentWorkspace = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const assignmentId = parsePositiveId(req.params.assignmentId, 'assignment ID');
  const assignment = assertAssignmentAccess(assignmentId, req.user!, 'workspace_read');
  const taskDate = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
    ? req.query.date
    : undefined;

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    assignment.nurse_id,
    'ASSIGNMENT_WORKSPACE_ACCESSED',
    `Accessed Care Workspace for ${assignment.assignment_ref} (status: ${assignment.status}).`,
    { assignmentId: assignment.id, assignmentRef: assignment.assignment_ref, status: assignment.status }
  );

  const payload = getAssignmentWorkspacePayload(assignment, req.user!, taskDate);
  res.json({ ok: true, ...payload });
});

export const updateAssignmentStatus = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const assignmentId = parsePositiveId(req.params.assignmentId, 'assignment ID');
  const assignment = assertAssignmentAccess(assignmentId, req.user!, 'admin_manage');
  const { status, reason } = parseOrThrow(assignmentStatusUpdateSchema, req.body);

  if (assignment.status === status) {
    throw new AppError(400, `Assignment ${assignment.assignment_ref} is already marked "${status}".`, 'SAME_STATUS');
  }

  const endedStatuses = new Set(['Completed', 'Cancelled', 'On Hold', 'Disputed']);
  const revokingAccess = endedStatuses.has(status);

  runInTransaction(() => {
    db.prepare(
      `UPDATE assignments SET
        status = ?,
        workspace_access_revoked_at = CASE
          WHEN ? = 1 THEN datetime('now')
          WHEN ? = 'Active' THEN NULL
          ELSE workspace_access_revoked_at
        END,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(status, revokingAccess ? 1 : 0, status, assignmentId);

    db.prepare(
      `INSERT INTO assignment_status_history (
        assignment_id, previous_status, new_status, changed_by, changed_by_name, changed_by_role, reason
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      assignmentId,
      assignment.status,
      status,
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      reason
    );

    if (status === 'Completed' || status === 'Cancelled') {
      db.prepare('UPDATE duties SET status = ? WHERE id = ?').run(status, assignment.duty_id);
    } else if (status === 'Active' || status === 'Upcoming' || status === 'Confirmed') {
      db.prepare("UPDATE duties SET status = 'Assigned', assigned_nurse_id = ? WHERE id = ?").run(
        assignment.nurse_id,
        assignment.duty_id
      );
    }

    const notifMessage =
      status === 'Active'
        ? `Your assignment ${assignment.assignment_ref} is now Active. Your Care Workspace is open for shift tasks, vitals, and care notes. Note: ${reason}`
        : revokingAccess
          ? `Assignment ${assignment.assignment_ref} status changed to "${status}". Normal Care Workspace access is now closed; historical assignment details remain in My Assignments. Note: ${reason}`
          : `Assignment ${assignment.assignment_ref} status updated from ${assignment.status} to ${status}. Note: ${reason}`;

    addNotification(
      assignment.nurse_id,
      `Assignment ${assignment.assignment_ref}: ${status}`,
      notifMessage,
      status === 'Active' || status === 'Completed' ? 'success' : status === 'Cancelled' || status === 'Disputed' ? 'warning' : 'info',
      '/nurse/assignments'
    );

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      assignment.nurse_id,
      'ASSIGNMENT_STATUS_UPDATED',
      `${assignment.assignment_ref}: ${assignment.status} -> ${status}. Reason: ${reason}`,
      {
        assignmentId,
        assignmentRef: assignment.assignment_ref,
        previousStatus: assignment.status,
        newStatus: status,
        workspaceAccessRevoked: revokingAccess,
      }
    );
  });

  const refreshed = assertAssignmentAccess(assignmentId, req.user!, 'summary');
  res.json({
    ok: true,
    assignment: formatAssignmentSummaryForRole(refreshed, req.user!.role),
  });
});

export const updateAssignmentCarePlan = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const assignmentId = parsePositiveId(req.params.assignmentId, 'assignment ID');
  const assignment = assertAssignmentAccess(assignmentId, req.user!, 'admin_manage');
  const data = parseOrThrow(assignmentCarePlanUpdateSchema, req.body);

  const existingPlan = safeJsonParse<any>(assignment.care_plan_json, {});
  const updatedPlan = {
    ...existingPlan,
    summary: data.authorised_care_summary,
    shiftInstructions: data.shift_instructions || existingPlan.shiftInstructions || '',
    configuredVitals: data.configured_vitals,
    configuredTasks: data.tasks ? data.tasks.map((t) => t.task_key) : existingPlan.configuredTasks || [],
  };

  runInTransaction(() => {
    db.prepare(
      `UPDATE assignments SET
        authorised_care_summary = ?,
        emergency_escalation_instructions = ?,
        admin_support_contact = COALESCE(?, admin_support_contact),
        care_plan_json = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      data.authorised_care_summary,
      data.emergency_escalation_instructions,
      data.admin_support_contact || null,
      JSON.stringify(updatedPlan),
      assignmentId
    );

    if (data.tasks && data.tasks.length > 0) {
      const targetDate = data.task_date || assignment.start_date || new Date().toISOString().slice(0, 10);
      const insertTask = db.prepare(
        `INSERT INTO assignment_care_tasks (
          assignment_id, patient_ref_code, task_date, task_key, task_label, scheduled_time, is_admin_configured
        ) VALUES (?, ?, ?, ?, ?, ?, 1)`
      );
      for (const task of data.tasks) {
        insertTask.run(
          assignmentId,
          assignment.patient_ref_code,
          targetDate,
          task.task_key,
          task.task_label,
          task.scheduled_time
        );
      }
    }

    addNotification(
      assignment.nurse_id,
      `Care Plan Updated: ${assignment.assignment_ref}`,
      'Maruti Dreamkits Admin updated the authorised care plan or emergency instructions for your confirmed assignment.',
      'info',
      `/nurse/assignments/${assignmentId}`
    );

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      assignment.nurse_id,
      'ASSIGNMENT_CARE_PLAN_UPDATED',
      `Updated authorised care plan and instructions for ${assignment.assignment_ref}.`,
      { assignmentId, assignmentRef: assignment.assignment_ref, addedTasksCount: data.tasks?.length || 0 }
    );
  });

  const refreshed = assertAssignmentAccess(assignmentId, req.user!, 'summary');
  res.json({
    ok: true,
    ...getAssignmentWorkspacePayload(refreshed, req.user!),
  });
});

export const createAssignmentTask = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const assignmentId = parsePositiveId(req.params.assignmentId, 'assignment ID');
  const assignment = assertAssignmentAccess(assignmentId, req.user!, 'admin_manage');
  const data = parseOrThrow(createCareTaskSchema, req.body);

  const info = db
    .prepare(
      `INSERT INTO assignment_care_tasks (
        assignment_id, patient_ref_code, task_date, task_key, task_label, scheduled_time, is_admin_configured
      ) VALUES (?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      assignmentId,
      assignment.patient_ref_code,
      data.task_date,
      data.task_key,
      data.task_label,
      data.scheduled_time
    );

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    assignment.nurse_id,
    'CARE_TASK_CONFIGURED',
    `Added daily care task "${data.task_label}" (${data.scheduled_time}) for ${assignment.assignment_ref}.`,
    { assignmentId, taskId: Number(info.lastInsertRowid), taskDate: data.task_date }
  );

  const task = db.prepare('SELECT * FROM assignment_care_tasks WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ ok: true, task });
});

export const updateAssignmentTask = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const assignmentId = parsePositiveId(req.params.assignmentId, 'assignment ID');
  const taskId = parsePositiveId(req.params.taskId, 'task ID');
  const assignment = assertAssignmentAccess(assignmentId, req.user!, 'workspace_write');
  const data = parseOrThrow(updateCareTaskSchema, req.body);

  const existingTask = db
    .prepare('SELECT * FROM assignment_care_tasks WHERE id = ? AND assignment_id = ?')
    .get(taskId, assignmentId) as any;
  if (!existingTask) {
    throw new AppError(404, 'Daily care task not found on this assignment.', 'NOT_FOUND');
  }

  const requiresException = data.completion_status === 'Not Completed' || data.completion_status === 'Skipped - Exception';
  if (requiresException && data.exception_reason.trim().length < 4) {
    throw new AppError(
      400,
      'Please enter an exception reason (4+ characters) explaining why the task was not completed or skipped.',
      'EXCEPTION_REASON_REQUIRED'
    );
  }

  const actualTime =
    data.actual_completion_time ||
    (data.completion_status === 'Completed' || data.completion_status === 'Partially Completed'
      ? new Date().toTimeString().slice(0, 5)
      : '');

  runInTransaction(() => {
    db.prepare(
      `UPDATE assignment_care_tasks SET
        completion_status = ?,
        actual_completion_time = ?,
        nurse_remarks = ?,
        exception_reason = ?,
        completed_by_nurse_id = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      data.completion_status,
      actualTime,
      data.nurse_remarks,
      data.exception_reason,
      req.user!.id,
      taskId
    );

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      req.user!.id,
      requiresException ? 'CARE_TASK_EXCEPTION_RECORDED' : 'CARE_TASK_UPDATED',
      `${assignment.assignment_ref} — Task "${existingTask.task_label}" marked ${data.completion_status}.${requiresException ? ` Exception: ${data.exception_reason}` : ''}`,
      { assignmentId, taskId, status: data.completion_status }
    );

    if (requiresException) {
      notifyAdminsOfClinicalAlert(
        `Care Task Exception: ${assignment.assignment_ref}`,
        `${req.user!.full_name} marked "${existingTask.task_label}" as ${data.completion_status}. Reason: ${data.exception_reason}`,
        '/admin/duties'
      );
    }
  });

  const updated = db.prepare('SELECT * FROM assignment_care_tasks WHERE id = ?').get(taskId);
  res.json({ ok: true, task: updated });
});

export const recordAssignmentVital = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const assignmentId = parsePositiveId(req.params.assignmentId, 'assignment ID');
  const assignment = assertAssignmentAccess(assignmentId, req.user!, 'workspace_write');
  const data = parseOrThrow(recordVitalSchema, req.body);

  const check = validateAndFlagVital(data.vital_type, data.recorded_value, data.vital_label, data.unit);

  const vital = runInTransaction(() => {
    const info = db
      .prepare(
        `INSERT INTO assignment_vitals (
          assignment_id, patient_ref_code, nurse_id, recorded_date, recorded_time,
          vital_type, vital_label, recorded_value, unit,
          numeric_value, systolic, diastolic,
          is_unusual, flag_reason, remarks
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        assignmentId,
        assignment.patient_ref_code,
        req.user!.id,
        data.recorded_date,
        data.recorded_time,
        data.vital_type,
        check.vitalLabel,
        data.recorded_value,
        check.unit,
        check.numericValue,
        check.systolic,
        check.diastolic,
        check.isUnusual ? 1 : 0,
        check.flagReason,
        data.remarks
      );

    const vitalId = Number(info.lastInsertRowid);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      req.user!.id,
      check.isUnusual ? 'UNUSUAL_VITAL_FLAGGED' : 'VITAL_RECORDED',
      `${assignment.assignment_ref} — Recorded ${check.vitalLabel}: ${data.recorded_value} ${check.unit}.${check.isUnusual ? ` Flag: ${check.flagReason}` : ''}`,
      { assignmentId, vitalId, vitalType: data.vital_type, isUnusual: check.isUnusual }
    );

    if (check.isUnusual) {
      notifyAdminsOfClinicalAlert(
        `Unusual Vital Flagged: ${assignment.assignment_ref}`,
        `${req.user!.full_name} recorded ${check.vitalLabel} = ${data.recorded_value} ${check.unit} on ${data.recorded_date} ${data.recorded_time}. ${check.flagReason}`,
        '/admin/duties'
      );
    }

    return db
      .prepare(
        `SELECT v.*, u.full_name as nurse_name
         FROM assignment_vitals v
         JOIN users u ON u.id = v.nurse_id
         WHERE v.id = ?`
      )
      .get(vitalId);
  });

  res.status(201).json({
    ok: true,
    vital,
    flaggedForReview: check.isUnusual,
    reviewNotice: check.isUnusual
      ? check.flagReason
      : 'Vital reading recorded cleanly in the assignment log.',
  });
});

export const createAssignmentNote = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const assignmentId = parsePositiveId(req.params.assignmentId, 'assignment ID');
  const assignment = assertAssignmentAccess(assignmentId, req.user!, 'workspace_write');
  const data = parseOrThrow(createCareNoteSchema, req.body);

  const isIncident = data.note_type === 'Incident' ? 1 : 0;
  const requiresAttention =
    data.requires_admin_attention || data.note_type === 'Incident' || data.note_type === 'Admin Attention' ? 1 : 0;

  const created = runInTransaction(() => {
    const info = db
      .prepare(
        `INSERT INTO assignment_care_notes (
          assignment_id, patient_ref_code, nurse_id, author_name, author_role,
          note_type, title, content, requires_admin_attention, is_incident
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        assignmentId,
        assignment.patient_ref_code,
        req.user!.id,
        req.user!.full_name,
        req.user!.role,
        data.note_type,
        data.title,
        data.content,
        requiresAttention,
        isIncident
      );

    const noteId = Number(info.lastInsertRowid);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      req.user!.id,
      requiresAttention ? 'CARE_INCIDENT_OR_ESCALATION_LOGGED' : 'CARE_NOTE_RECORDED',
      `${assignment.assignment_ref} — [${data.note_type}] ${data.title}`,
      { assignmentId, noteId, noteType: data.note_type, isIncident: Boolean(isIncident) }
    );

    if (requiresAttention) {
      notifyAdminsOfClinicalAlert(
        `${data.note_type}: ${assignment.assignment_ref}`,
        `${req.user!.full_name} logged "${data.title}" requiring Admin & Clinical Reviewer attention.`,
        '/admin/duties'
      );
    }

    const row = db.prepare('SELECT * FROM assignment_care_notes WHERE id = ?').get(noteId) as any;
    return { ...row, amendments: [] };
  });

  res.status(201).json({ ok: true, note: created });
});

export const amendAssignmentNote = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const assignmentId = parsePositiveId(req.params.assignmentId, 'assignment ID');
  const noteId = parsePositiveId(req.params.noteId, 'note ID');
  const user = req.user!;

  const assignment = assertAssignmentAccess(
    assignmentId,
    user,
    user.role === 'admin' ? 'admin_manage' : 'workspace_write'
  );
  const data = parseOrThrow(amendCareNoteSchema, req.body);

  const note = db
    .prepare('SELECT * FROM assignment_care_notes WHERE id = ? AND assignment_id = ?')
    .get(noteId, assignmentId) as any;
  if (!note) {
    throw new AppError(404, 'Care note not found on this assignment.', 'NOT_FOUND');
  }

  if (user.role === 'nurse' && note.nurse_id !== user.id) {
    throw new AppError(403, 'You can only append amendments to your own clinical care notes.', 'FORBIDDEN');
  }

  const amendment = runInTransaction(() => {
    const info = db
      .prepare(
        `INSERT INTO assignment_note_amendments (
          note_id, assignment_id, amended_by, amended_by_name, amended_by_role,
          amendment_reason, amended_content
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        noteId,
        assignmentId,
        user.id,
        user.full_name,
        user.role,
        data.amendment_reason,
        data.amended_content
      );

    addAuditLog(
      user.id,
      user.full_name,
      user.role,
      assignment.nurse_id,
      'CARE_NOTE_AMENDED',
      `${assignment.assignment_ref} — Appended amendment to note #${noteId} ("${note.title}"). Reason: ${data.amendment_reason}`,
      { assignmentId, noteId, amendmentId: Number(info.lastInsertRowid) }
    );

    return db.prepare('SELECT * FROM assignment_note_amendments WHERE id = ?').get(Number(info.lastInsertRowid));
  });

  res.status(201).json({
    ok: true,
    amendment,
    notePreservedImmutable: true,
  });
});

export const getFamilyReadyExport = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const assignmentId = parsePositiveId(req.params.assignmentId, 'assignment ID');
  if (req.user!.role !== 'admin' && req.user!.role !== 'clinical_reviewer') {
    throw new AppError(
      403,
      'Only authorised Maruti Dreamkits Admin or Clinical Reviewer staff can export family-ready care packages.',
      'FORBIDDEN'
    );
  }

  const pkg = buildFamilyReadyAssignmentPackage(assignmentId);

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    null,
    'FAMILY_DATA_PACKAGE_ACCESSED',
    `Generated family-portal-ready structured care package for ${pkg.linkage.assignmentRef} (${pkg.linkage.patientRefCode}).`,
    { assignmentId, assignmentRef: pkg.linkage.assignmentRef, patientRefCode: pkg.linkage.patientRefCode }
  );

  res.json({ ok: true, familyPackage: pkg });
});
