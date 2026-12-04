import { Router } from 'express';
import {
  amendAssignmentNote,
  createAssignmentNote,
  createAssignmentTask,
  getAssignmentWorkspace,
  getFamilyReadyExport,
  listAssignments,
  recordAssignmentVital,
  updateAssignmentCarePlan,
  updateAssignmentStatus,
  updateAssignmentTask,
} from '../controllers/assignment.controller';
import { requireAdmin, requireAuth, requireNurse, requireReviewerOrAdmin } from '../middleware/auth.middleware';

export const assignmentRouter = Router();

// Confirmed assignments listing & resource-level guarded Care Workspace
assignmentRouter.get('/assignments', requireAuth, listAssignments);
assignmentRouter.get('/assignments/:assignmentId', requireAuth, getAssignmentWorkspace);

// Nurse active-assignment Care Workspace write endpoints
assignmentRouter.patch('/assignments/:assignmentId/tasks/:taskId', requireNurse, updateAssignmentTask);
assignmentRouter.post('/assignments/:assignmentId/vitals', requireNurse, recordAssignmentVital);
assignmentRouter.post('/assignments/:assignmentId/notes', requireNurse, createAssignmentNote);
assignmentRouter.post('/assignments/:assignmentId/notes/:noteId/amend', requireAuth, amendAssignmentNote);

// Admin lifecycle & care plan / task configuration endpoints
assignmentRouter.patch('/assignments/:assignmentId/status', requireAdmin, updateAssignmentStatus);
assignmentRouter.put('/assignments/:assignmentId/care-plan', requireAdmin, updateAssignmentCarePlan);
assignmentRouter.post('/assignments/:assignmentId/tasks', requireAdmin, createAssignmentTask);

// Family-facing structured data preparation package (Admin & Clinical Reviewer oversight only)
assignmentRouter.get('/assignments/:assignmentId/family-export', requireReviewerOrAdmin, getFamilyReadyExport);
