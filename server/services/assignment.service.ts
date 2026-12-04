import {
  type AssignmentStatus,
  CARE_TASK_CATALOG,
  VITAL_TYPES,
} from '../config/constants';
import { db } from '../db/connection';
import type { SessionUser } from '../middleware/auth.middleware';
import { addAuditLog, addNotification } from './audit.service';
import { AppError } from '../utils/errors';
import { safeJsonParse } from '../utils/helpers';

export interface VitalValidationResult {
  vitalLabel: string;
  unit: string;
  systolic: number | null;
  diastolic: number | null;
  numericValue: number | null;
  isUnusual: boolean;
  flagReason: string;
}

export function validateAndFlagVital(
  vitalType: string,
  recordedValue: string,
  requestedLabel?: string,
  requestedUnit?: string
): VitalValidationResult {
  const meta = VITAL_TYPES.find((v) => v.key === vitalType) || VITAL_TYPES[VITAL_TYPES.length - 1];
  const vitalLabel = (requestedLabel || '').trim() || meta.label;
  const unit = (requestedUnit || '').trim() || meta.unit;
  const raw = recordedValue.trim();

  if (!raw) {
    throw new AppError(400, 'Vital measurement value cannot be empty.', 'INVALID_VITAL_VALUE');
  }

  let systolic: number | null = null;
  let diastolic: number | null = null;
  let numericValue: number | null = null;
  let isUnusual = false;
  let flagReason = '';

  if (vitalType === 'blood_pressure') {
    const match = raw.match(/^(\d{2,3})\s*\/\s*(\d{2,3})$/);
    if (!match) {
      throw new AppError(
        400,
        'Blood pressure must be entered in systolic/diastolic format (for example, 120/80).',
        'INVALID_VITAL_VALUE'
      );
    }
    systolic = Number(match[1]);
    diastolic = Number(match[2]);
    if (systolic < 40 || systolic > 280 || diastolic < 20 || diastolic > 180 || systolic <= diastolic) {
      throw new AppError(
        400,
        'Blood pressure reading appears invalid. Please verify systolic and diastolic numbers.',
        'INVALID_VITAL_VALUE'
      );
    }
    if (systolic < 90 || systolic >= 140 || diastolic < 60 || diastolic >= 90) {
      isUnusual = true;
      flagReason =
        'Blood pressure reading is outside the routine reference range (90/60–140/90 mmHg). Flagged for Admin & Clinical Reviewer attention.';
    }
  } else if (vitalType === 'pulse') {
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 20 || val > 240) {
      throw new AppError(400, 'Pulse rate must be a valid number between 20 and 240 bpm.', 'INVALID_VITAL_VALUE');
    }
    numericValue = val;
    if (val < 55 || val > 105) {
      isUnusual = true;
      flagReason =
        'Pulse rate is outside the routine reference range (55–105 bpm). Flagged for Admin & Clinical Reviewer attention.';
    }
  } else if (vitalType === 'temperature') {
    const val = Number(raw);
    if (!Number.isFinite(val)) {
      throw new AppError(400, 'Temperature must be a valid numeric value.', 'INVALID_VITAL_VALUE');
    }
    const isCelsius = unit.toLowerCase().includes('c');
    if (isCelsius) {
      if (val < 32 || val > 43) {
        throw new AppError(400, 'Temperature in °C must be between 32.0 and 43.0.', 'INVALID_VITAL_VALUE');
      }
      numericValue = val;
      if (val < 35.8 || val > 37.7) {
        isUnusual = true;
        flagReason =
          'Temperature reading is outside the routine reference range (35.8–37.7 °C). Flagged for Admin & Clinical Reviewer attention.';
      }
    } else {
      if (val < 90 || val > 110) {
        throw new AppError(400, 'Temperature in °F must be between 90.0 and 110.0.', 'INVALID_VITAL_VALUE');
      }
      numericValue = val;
      if (val < 96.5 || val > 99.8) {
        isUnusual = true;
        flagReason =
          'Temperature reading is outside the routine reference range (96.5–99.8 °F). Flagged for Admin & Clinical Reviewer attention.';
      }
    }
  } else if (vitalType === 'oxygen_saturation') {
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 40 || val > 100) {
      throw new AppError(400, 'Oxygen saturation (SpO2) must be a valid percentage between 40 and 100.', 'INVALID_VITAL_VALUE');
    }
    numericValue = val;
    if (val < 94) {
      isUnusual = true;
      flagReason =
        'SpO2 reading is below the routine reference threshold (94%). Flagged for immediate Admin & Clinical Reviewer review.';
    }
  } else if (vitalType === 'blood_glucose') {
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 20 || val > 700) {
      throw new AppError(400, 'Blood glucose must be a valid number between 20 and 700 mg/dL.', 'INVALID_VITAL_VALUE');
    }
    numericValue = val;
    if (val < 70 || val > 200) {
      isUnusual = true;
      flagReason =
        'Blood glucose reading is outside the routine reference range (70–200 mg/dL). Flagged for Admin & Clinical Reviewer attention.';
    }
  } else if (vitalType === 'respiratory_rate') {
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 5 || val > 60) {
      throw new AppError(400, 'Respiratory rate must be a valid number between 5 and 60 breaths/min.', 'INVALID_VITAL_VALUE');
    }
    numericValue = val;
    if (val < 12 || val > 22) {
      isUnusual = true;
      flagReason =
        'Respiratory rate is outside the routine reference range (12–22 breaths/min). Flagged for Admin & Clinical Reviewer attention.';
    }
  } else {
    const maybeNum = Number(raw);
    if (Number.isFinite(maybeNum)) {
      numericValue = maybeNum;
    }
    if (raw.length < 2 || /\b(incomplete|missing|n\/a|pending)\b/i.test(raw)) {
      isUnusual = true;
      flagReason = 'Entry appears incomplete or marked pending — flagged for Admin & Clinical Reviewer review.';
    }
  }

  return {
    vitalLabel,
    unit,
    systolic,
    diastolic,
    numericValue,
    isUnusual,
    flagReason,
  };
}

export function buildDefaultTasksForDuty(requiredSkills: string[], careType: string) {
  const skillSet = new Set(requiredSkills);
  const selectedKeys: string[] = ['medication_assistance', 'sponge_bath', 'seating', 'mobility_assistance'];
  if (skillSet.has('physiotherapy_assist') || /stroke|rehab|mobility/i.test(careType)) {
    selectedKeys.push('physiotherapy');
  }
  if (skillSet.has('swallow_therapy_assist')) {
    selectedKeys.push('swallow_therapy');
  }
  if (skillSet.has('nebulisation') || skillSet.has('oxygen_therapy') || skillSet.has('tracheostomy_care')) {
    selectedKeys.push('nebulisation');
  }
  if (skillSet.has('bedridden_care') || skillSet.has('elderly_care')) {
    selectedKeys.push('motion', 'laundry');
  }
  const uniqueKeys = Array.from(new Set(selectedKeys));
  return uniqueKeys.map((key) => {
    const item = CARE_TASK_CATALOG.find((c) => c.key === key) || CARE_TASK_CATALOG[CARE_TASK_CATALOG.length - 1];
    return {
      task_key: item.key,
      task_label: item.label,
      scheduled_time: item.defaultTime,
    };
  });
}

export function createConfirmedAssignmentFromOffer(params: {
  offerId: number;
  duty: any;
  nurseId: number;
  confirmedByUser: SessionUser;
  reason: string;
}) {
  const { offerId, duty, nurseId, confirmedByUser, reason } = params;

  const existingByOffer = db.prepare('SELECT id, assignment_ref FROM assignments WHERE offer_id = ?').get(offerId) as
    | { id: number; assignment_ref: string }
    | undefined;
  if (existingByOffer) {
    throw new AppError(
      409,
      `This offer already has a confirmed assignment (${existingByOffer.assignment_ref}). Duplicate assignment confirmation is not permitted.`,
      'DUPLICATE_ASSIGNMENT'
    );
  }

  const existingActiveForDuty = db
    .prepare(
      "SELECT id, assignment_ref, nurse_id FROM assignments WHERE duty_id = ? AND status NOT IN ('Cancelled')"
    )
    .get(duty.id) as { id: number; assignment_ref: string; nurse_id: number } | undefined;
  if (existingActiveForDuty) {
    throw new AppError(
      409,
      `Care opportunity ${duty.duty_code} already has an active/confirmed assignment (${existingActiveForDuty.assignment_ref}). Cancel the existing assignment before confirming another nurse.`,
      'DUPLICATE_ASSIGNMENT'
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const startDate = duty.start_date || todayIso;
  const startMs = Date.parse(startDate);
  const durationDays = Math.max(1, Number(duty.duration_days || 7));
  const endDate = Number.isFinite(startMs)
    ? new Date(startMs + (durationDays - 1) * 86400000).toISOString().slice(0, 10)
    : startDate;

  const year = new Date().getFullYear();
  const assignmentRef = `ASG-${year}-${String(offerId).padStart(4, '0')}`;
  const patientRefCode = `PAT-${year}-${String(duty.id).padStart(4, '0')}`;
  const showComp = Number(duty.show_compensation ?? 1);
  const compensationDisplay =
    showComp === 1
      ? `₹${Number(duty.daily_payout || 0).toLocaleString('en-IN')}/day`
      : 'Confirmed with Admin Desk';

  const requiredSkills = safeJsonParse<string[]>(duty.required_skills_json, []);
  const defaultTasks = buildDefaultTasksForDuty(requiredSkills, duty.care_type || '');
  const carePlan = {
    summary: duty.care_notes || `Authorised ${duty.care_type || 'Home Nursing'} patient-care plan.`,
    shiftInstructions:
      duty.special_instructions ||
      'Follow Maruti Dreamkits home-care hygiene, shift handover, and vital monitoring standards.',
    configuredVitals: ['blood_pressure', 'pulse', 'temperature', 'oxygen_saturation'],
    configuredTasks: defaultTasks.map((t) => t.task_key),
  };

  const info = db
    .prepare(
      `INSERT INTO assignments (
        assignment_ref, duty_id, offer_id, nurse_id, patient_ref_code,
        care_category, care_mode, authorised_care_summary, general_location, city,
        shift_timing, duty_frequency, start_date, end_date,
        compensation_display, show_compensation, status, care_plan_json,
        confirmed_by, confirmed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed', ?, ?, datetime('now'))`
    )
    .run(
      assignmentRef,
      duty.id,
      offerId,
      nurseId,
      patientRefCode,
      duty.care_type || 'Home Nursing Care',
      duty.care_mode || '12-Hour Duty',
      duty.care_notes || duty.title || 'Authorised home-care assignment',
      duty.locality || '',
      duty.city || '',
      duty.shift_type || '12-Hour Day',
      duty.duty_frequency || 'Continuous Shift',
      startDate,
      endDate,
      compensationDisplay,
      showComp,
      JSON.stringify(carePlan),
      confirmedByUser.id
    );

  const assignmentId = Number(info.lastInsertRowid);

  db.prepare(
    `INSERT INTO assignment_status_history (
      assignment_id, previous_status, new_status, changed_by, changed_by_name, changed_by_role, reason
    ) VALUES (?, '', 'Confirmed', ?, ?, ?, ?)`
  ).run(assignmentId, confirmedByUser.id, confirmedByUser.full_name, confirmedByUser.role, reason);

  const insertTask = db.prepare(
    `INSERT INTO assignment_care_tasks (
      assignment_id, patient_ref_code, task_date, task_key, task_label, scheduled_time, is_admin_configured
    ) VALUES (?, ?, ?, ?, ?, ?, 1)`
  );
  for (const t of defaultTasks) {
    insertTask.run(assignmentId, patientRefCode, startDate, t.task_key, t.task_label, t.scheduled_time);
  }

  return db.prepare('SELECT * FROM assignments WHERE id = ?').get(assignmentId) as any;
}

export function assertAssignmentAccess(
  assignmentId: number,
  user: SessionUser,
  mode: 'summary' | 'workspace_read' | 'workspace_write' | 'admin_manage'
) {
  const assignment = db
    .prepare(
      `SELECT a.*, d.duty_code, d.title as duty_title, d.risk_classification,
              u.full_name as nurse_name, u.mobile as nurse_mobile, u.email as nurse_email,
              p.application_id as nurse_application_id,
              COALESCE(b.badge_status, 'Not Available') as nurse_badge_status
       FROM assignments a
       JOIN duties d ON d.id = a.duty_id
       JOIN users u ON u.id = a.nurse_id
       LEFT JOIN nurse_profiles p ON p.user_id = a.nurse_id
       LEFT JOIN badge_applications b ON b.user_id = a.nurse_id
       WHERE a.id = ?`
    )
    .get(assignmentId) as any;

  if (!assignment) {
    throw new AppError(404, 'Assignment not found.', 'NOT_FOUND');
  }

  if (mode === 'admin_manage') {
    if (user.role !== 'admin') {
      throw new AppError(403, 'Only Maruti Dreamkits Admin can manage assignment lifecycle or care plan settings.', 'FORBIDDEN');
    }
    return assignment;
  }

  if (user.role === 'nurse') {
    if (assignment.nurse_id !== user.id) {
      addAuditLog(
        user.id,
        user.full_name,
        user.role,
        assignment.nurse_id,
        'UNAUTHORIZED_ASSIGNMENT_ACCESS_BLOCKED',
        `Nurse #${user.id} attempted to access assignment ${assignment.assignment_ref} belonging to Nurse #${assignment.nurse_id}.`,
        { assignmentId, assignmentRef: assignment.assignment_ref }
      );
      throw new AppError(
        403,
        'Access denied. You can only access your own confirmed assignments.',
        'FORBIDDEN_ASSIGNMENT_ACCESS'
      );
    }

    const endedStatuses: AssignmentStatus[] = ['Completed', 'Cancelled', 'On Hold', 'Disputed'];
    if (mode === 'workspace_read' && endedStatuses.includes(assignment.status as AssignmentStatus)) {
      addAuditLog(
        user.id,
        user.full_name,
        user.role,
        user.id,
        'ENDED_ASSIGNMENT_WORKSPACE_ACCESS_BLOCKED',
        `Blocked workspace clinical access on ${assignment.status} assignment ${assignment.assignment_ref}.`,
        { assignmentId, status: assignment.status }
      );
      throw new AppError(
        403,
        `Normal Care Workspace access is closed because this assignment is marked "${assignment.status}". Historical assignment summary remains visible in My Assignments; clinical records are retained securely under Maruti Dreamkits governance.`,
        'WORKSPACE_ACCESS_ENDED'
      );
    }

    if (mode === 'workspace_write' && assignment.status !== 'Active') {
      throw new AppError(
        403,
        `Care Workspace entries can only be recorded while an assignment is "Active" (current status: ${assignment.status}).`,
        'WORKSPACE_WRITE_NOT_ACTIVE'
      );
    }
  } else if (user.role === 'clinical_reviewer') {
    if (mode === 'workspace_write') {
      throw new AppError(
        403,
        'Clinical Reviewers have read-only clinical oversight on assignments and cannot submit nurse shift entries.',
        'FORBIDDEN'
      );
    }
  } else if (user.role !== 'admin') {
    throw new AppError(403, 'Authorisation required.', 'FORBIDDEN');
  }

  return assignment;
}

export function formatAssignmentSummaryForRole(row: any, role: string) {
  const isNurse = role === 'nurse';
  const isActive = row.status === 'Active';
  const isEnded = ['Completed', 'Cancelled', 'On Hold', 'Disputed'].includes(row.status);
  const carePlan = safeJsonParse<any>(row.care_plan_json, {});

  return {
    id: row.id,
    assignment_ref: row.assignment_ref,
    duty_id: row.duty_id,
    duty_code: row.duty_code,
    duty_title: row.duty_title,
    offer_id: row.offer_id,
    nurse_id: row.nurse_id,
    nurse_name: row.nurse_name,
    nurse_application_id: row.nurse_application_id,
    nurse_badge_status: row.nurse_badge_status,
    patient_ref_code: row.patient_ref_code,
    care_category: row.care_category,
    care_mode: row.care_mode,
    risk_classification: row.risk_classification || 'Basic Assistance',
    // Mask detailed patient-care summary for ended assignments for nurses (retain non-sensitive duty history)
    authorised_care_summary:
      isNurse && isEnded
        ? 'Assignment concluded — detailed patient care plan archived under Maruti Dreamkits record retention.'
        : row.authorised_care_summary,
    general_location: row.general_location,
    city: row.city,
    shift_timing: row.shift_timing,
    duty_frequency: row.duty_frequency,
    start_date: row.start_date,
    end_date: row.end_date,
    compensation_display: Number(row.show_compensation ?? 1) === 1 ? row.compensation_display : 'Confirmed with Admin Desk',
    status: row.status,
    admin_support_contact: row.admin_support_contact,
    workspace_accessible: isNurse ? isActive || ['Confirmed', 'Upcoming'].includes(row.status) : true,
    workspace_writable: isNurse ? isActive : false,
    workspace_access_revoked_at: row.workspace_access_revoked_at,
    confirmed_at: row.confirmed_at,
    updated_at: row.updated_at,
    configured_vitals: Array.isArray(carePlan.configuredVitals)
      ? carePlan.configuredVitals
      : ['blood_pressure', 'pulse', 'temperature', 'oxygen_saturation'],
  };
}

export function getAssignmentWorkspacePayload(assignment: any, user: SessionUser, taskDateFilter?: string) {
  const isNurse = user.role === 'nurse';
  const isActive = assignment.status === 'Active';
  const carePlan = safeJsonParse<any>(assignment.care_plan_json, {});

  // For Confirmed/Upcoming nurse view, do not expose active clinical patient logs yet — show shift overview + activation notice
  const allowPatientClinicalData = !isNurse || isActive;

  const statusHistory = db
    .prepare(
      `SELECT id, previous_status, new_status, changed_by_name, changed_by_role, reason, created_at
       FROM assignment_status_history
       WHERE assignment_id = ?
       ORDER BY created_at DESC, id DESC`
    )
    .all(assignment.id);

  let tasks: any[] = [];
  let vitals: any[] = [];
  let notes: any[] = [];

  if (allowPatientClinicalData) {
    tasks = taskDateFilter
      ? db
          .prepare(
            `SELECT * FROM assignment_care_tasks
             WHERE assignment_id = ? AND task_date = ?
             ORDER BY scheduled_time ASC, id ASC`
          )
          .all(assignment.id, taskDateFilter)
      : db
          .prepare(
            `SELECT * FROM assignment_care_tasks
             WHERE assignment_id = ?
             ORDER BY task_date DESC, scheduled_time ASC, id ASC`
          )
          .all(assignment.id);

    vitals = db
      .prepare(
        `SELECT v.*, u.full_name as nurse_name
         FROM assignment_vitals v
         JOIN users u ON u.id = v.nurse_id
         WHERE v.assignment_id = ?
         ORDER BY v.recorded_date DESC, v.recorded_time DESC, v.id DESC`
      )
      .all(assignment.id);

    const rawNotes = db
      .prepare(
        `SELECT * FROM assignment_care_notes
         WHERE assignment_id = ?
         ORDER BY created_at DESC, id DESC`
      )
      .all(assignment.id) as any[];

    const amendments = db
      .prepare(
        `SELECT * FROM assignment_note_amendments
         WHERE assignment_id = ?
         ORDER BY created_at ASC, id ASC`
      )
      .all(assignment.id) as any[];

    const amendByNote = new Map<number, any[]>();
    for (const a of amendments) {
      const list = amendByNote.get(a.note_id) || [];
      list.push(a);
      amendByNote.set(a.note_id, list);
    }

    notes = rawNotes.map((n) => ({
      ...n,
      amendments: amendByNote.get(n.id) || [],
    }));
  }

  return {
    assignment: {
      ...formatAssignmentSummaryForRole(assignment, user.role),
      care_plan: allowPatientClinicalData
        ? {
            summary: carePlan.summary || assignment.authorised_care_summary,
            shiftInstructions: carePlan.shiftInstructions || '',
            configuredVitals: carePlan.configuredVitals || ['blood_pressure', 'pulse', 'temperature', 'oxygen_saturation'],
            configuredTasks: carePlan.configuredTasks || [],
          }
        : {
            summary: 'Authorised patient-care plan unlocks automatically once Maruti Dreamkits Admin marks this assignment Active.',
            shiftInstructions: carePlan.shiftInstructions || '',
            configuredVitals: [],
            configuredTasks: [],
          },
      emergency_escalation_instructions: assignment.emergency_escalation_instructions,
    },
    accessState: {
      workspaceMode: !isNurse ? 'staff_oversight' : isActive ? 'active_full' : 'preview_pending_activation',
      canRecordEntries: isNurse && isActive,
      canConfigurePlan: user.role === 'admin',
      sensitivePatientDataUnlocked: allowPatientClinicalData,
    },
    statusHistory,
    tasks,
    vitals,
    notes,
  };
}

export function buildFamilyReadyAssignmentPackage(assignmentId: number) {
  const assignment = db
    .prepare(
      `SELECT a.*, d.duty_code, d.title as duty_title, u.full_name as nurse_name,
              COALESCE(b.badge_status, 'Not Available') as nurse_badge_status
       FROM assignments a
       JOIN duties d ON d.id = a.duty_id
       JOIN users u ON u.id = a.nurse_id
       LEFT JOIN badge_applications b ON b.user_id = a.nurse_id
       WHERE a.id = ?`
    )
    .get(assignmentId) as any;

  if (!assignment) {
    throw new AppError(404, 'Assignment not found.', 'NOT_FOUND');
  }

  const carePlan = safeJsonParse<any>(assignment.care_plan_json, {});
  const completedTasks = db
    .prepare(
      `SELECT id, assignment_id, patient_ref_code, task_date, task_key, task_label, scheduled_time,
              completion_status, actual_completion_time, nurse_remarks, exception_reason, updated_at
       FROM assignment_care_tasks
       WHERE assignment_id = ?
       ORDER BY task_date DESC, scheduled_time ASC`
    )
    .all(assignmentId);

  const vitalRecords = db
    .prepare(
      `SELECT id, assignment_id, patient_ref_code, nurse_id, recorded_date, recorded_time,
              vital_type, vital_label, recorded_value, unit, is_unusual, flag_reason, remarks, created_at
       FROM assignment_vitals
       WHERE assignment_id = ?
       ORDER BY recorded_date DESC, recorded_time DESC`
    )
    .all(assignmentId);

  const rawNotes = db
    .prepare(
      `SELECT id, assignment_id, patient_ref_code, nurse_id, author_name, author_role,
              note_type, title, content, requires_admin_attention, is_incident, created_at
       FROM assignment_care_notes
       WHERE assignment_id = ?
       ORDER BY created_at DESC`
    )
    .all(assignmentId) as any[];

  const amendments = db
    .prepare(
      `SELECT id, note_id, assignment_id, amended_by_name, amended_by_role, amendment_reason, amended_content, created_at
       FROM assignment_note_amendments
       WHERE assignment_id = ?
       ORDER BY created_at ASC`
    )
    .all(assignmentId) as any[];

  const amendMap = new Map<number, any[]>();
  for (const am of amendments) {
    const arr = amendMap.get(am.note_id) || [];
    arr.push(am);
    amendMap.set(am.note_id, arr);
  }

  const structuredNotes = rawNotes.map((n) => ({
    ...n,
    amendments: amendMap.get(n.id) || [],
  }));

  const incidentReports = structuredNotes.filter((n) => n.is_incident === 1 || n.note_type === 'Incident');

  return {
    schemaVersion: '1.0-family-portal-ready',
    syncStatus: 'Structured Local Export (No Live Family Sync Active)',
    generatedAt: new Date().toISOString(),
    linkage: {
      assignmentId: assignment.id,
      assignmentRef: assignment.assignment_ref,
      dutyCode: assignment.duty_code,
      patientRefCode: assignment.patient_ref_code,
    },
    assignmentRecord: {
      assignmentRef: assignment.assignment_ref,
      status: assignment.status,
      careCategory: assignment.care_category,
      careMode: assignment.care_mode,
      generalLocation: `${assignment.general_location}, ${assignment.city}`,
      shiftTiming: assignment.shift_timing,
      dutyFrequency: assignment.duty_frequency,
      startDate: assignment.start_date,
      endDate: assignment.end_date,
      assignedNurseFirstName: String(assignment.nurse_name || 'Nurse').split(' ')[0],
      assignedNurseVerifiedBadge: assignment.nurse_badge_status === 'Verified',
      confirmedAt: assignment.confirmed_at,
    },
    carePlan: {
      authorisedSummary: assignment.authorised_care_summary,
      shiftInstructions: carePlan.shiftInstructions || '',
      emergencyEscalationInstructions: assignment.emergency_escalation_instructions,
      configuredVitals: carePlan.configuredVitals || [],
    },
    dailyTasks: completedTasks,
    vitalRecords,
    careNotes: structuredNotes,
    incidentReports,
  };
}

export function notifyAdminsOfClinicalAlert(title: string, message: string, link = '/admin/duties') {
  const admins = db
    .prepare("SELECT id FROM users WHERE role IN ('admin', 'clinical_reviewer') AND is_active = 1")
    .all() as { id: number }[];
  for (const a of admins) {
    addNotification(a.id, title, message, 'warning', link);
  }
}
