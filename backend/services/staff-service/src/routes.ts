import { Router, type NextFunction, type Request, type Response } from 'express';
import type { ApiSuccessEnvelope, AuthenticatedPrincipal } from '@cleanhome/contracts';
import { AppHttpError, type JwtAuthConfig, requireJwtAuth, requireRoles } from '@cleanhome/shared';
import type { StaffService } from './service.js';
import {
  parsePositiveId,
  validateAssignSkillsInput,
  validateCreateAssignmentInput,
  validateCreateLeaveRequestInput,
  validateCreateSkillInput,
  validateCreateStaffInput,
  validateJobNoteInput,
  validateJobStatusUpdateInput,
  validateListStaffQuery,
  validateReviewLeaveInput,
  validateStaffWorkStatusInput,
  validateUpdateAssignmentInput,
  validateUpdateSkillInput,
  validateUpdateStaffInput,
  validateWeeklyScheduleInput,
} from './validation.js';

function getPrincipal(req: Request): AuthenticatedPrincipal {
  if (!req.authUser) {
    throw new AppHttpError(401, 'AUTH_TOKEN_REQUIRED', 'Authentication is required.');
  }
  return req.authUser;
}

function sendData<T>(
  res: Response,
  statusCode: number,
  data: T,
  meta?: Record<string, unknown>,
): void {
  const body: ApiSuccessEnvelope<T> = meta ? { data, meta } : { data };
  res.status(statusCode).json(body);
}

export function createStaffRouter(service: StaffService, jwtConfig?: JwtAuthConfig): Router {
  const router = Router();
  router.use(requireJwtAuth(jwtConfig));

  // ---------------------------------------------------------------------------
  // STAFF: Self Profile, Schedule, Leave Requests, Assignments & Jobs (`/me/*`)
  // Must be registered BEFORE `/:id`!
  // ---------------------------------------------------------------------------

  router.get(
    '/me',
    requireRoles('STAFF'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const profile = await service.getMyProfile(getPrincipal(req));
        sendData(res, 200, profile);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/me',
    requireRoles('STAFF'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const patch = validateUpdateStaffInput(req.body, true);
        const profile = await service.updateMyProfile(getPrincipal(req), patch);
        sendData(res, 200, profile);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/me/schedule',
    requireRoles('STAFF'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const schedule = await service.getMySchedule(getPrincipal(req));
        sendData(res, 200, schedule);
      } catch (err) {
        next(err);
      }
    },
  );

  router.put(
    '/me/schedule',
    requireRoles('STAFF'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const slots = validateWeeklyScheduleInput(req.body);
        const schedule = await service.replaceMySchedule(getPrincipal(req), slots);
        sendData(res, 200, schedule);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/me/leave-requests',
    requireRoles('STAFF'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { startAt, endAt, reason } = validateCreateLeaveRequestInput(req.body);
        const created = await service.createMyLeaveRequest(
          getPrincipal(req),
          startAt,
          endAt,
          reason,
        );
        sendData(res, 201, created);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/me/leave-requests',
    requireRoles('STAFF'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const list = await service.listMyLeaveRequests(getPrincipal(req));
        sendData(res, 200, list);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/me/assignments',
    requireRoles('STAFF'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const list = await service.listMyAssignments(getPrincipal(req));
        sendData(res, 200, list);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/me/jobs',
    requireRoles('STAFF'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const list = await service.listMyAssignments(getPrincipal(req));
        sendData(res, 200, list);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/me/jobs/:id',
    requireRoles('STAFF'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const scheduleId = parsePositiveId(req.params.id, 'id');
        const job = await service.getMyJobDetail(getPrincipal(req), scheduleId);
        sendData(res, 200, job);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/me/jobs/:id/status',
    requireRoles('STAFF'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const scheduleId = parsePositiveId(req.params.id, 'id');
        const { status, note } = validateJobStatusUpdateInput(req.body);
        const updated = await service.updateMyJobStatus(
          getPrincipal(req),
          scheduleId,
          status,
          note,
        );
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/me/jobs/:id/notes',
    requireRoles('STAFF'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const scheduleId = parsePositiveId(req.params.id, 'id');
        const { note } = validateJobNoteInput(req.body);
        const created = await service.addMyJobNote(getPrincipal(req), scheduleId, note);
        sendData(res, 201, created);
      } catch (err) {
        next(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // Skills (ADMIN)
  // ---------------------------------------------------------------------------

  router.get(
    '/skills',
    requireRoles('ADMIN', 'STAFF'),
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const skills = await service.listSkills();
        sendData(res, 200, skills);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/skills',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = validateCreateSkillInput(req.body);
        const created = await service.createSkill(input);
        sendData(res, 201, created);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/skills/:id',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const skillId = parsePositiveId(req.params.id, 'id');
        const patch = validateUpdateSkillInput(req.body);
        const updated = await service.updateSkill(skillId, patch);
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    '/skills/:id',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const skillId = parsePositiveId(req.params.id, 'id');
        const result = await service.deleteSkill(skillId);
        sendData(res, 200, result);
      } catch (err) {
        next(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // Leave Request Review & Assignments (ADMIN)
  // ---------------------------------------------------------------------------

  router.patch(
    '/leave-requests/:id/review',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const leaveId = parsePositiveId(req.params.id, 'id');
        const { status, reviewNote } = validateReviewLeaveInput(req.body);
        const updated = await service.reviewLeaveRequest(
          leaveId,
          getPrincipal(req),
          status,
          reviewNote,
        );
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/assignments',
    requireRoles('ADMIN'),
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const list = await service.listAssignments();
        sendData(res, 200, list);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/assignments',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = validateCreateAssignmentInput(req.body);
        const authHeader = req.header('authorization') ?? '';
        const created = await service.createAssignment(getPrincipal(req), authHeader, input);
        sendData(res, 201, created);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/assignments/:id',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const assignmentId = parsePositiveId(req.params.id, 'id');
        const input = validateUpdateAssignmentInput(req.body);
        const authHeader = req.header('authorization') ?? '';
        const updated = await service.reassignAssignment(assignmentId, authHeader, input);
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    '/assignments/:id',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const assignmentId = parsePositiveId(req.params.id, 'id');
        const result = await service.cancelAssignment(assignmentId);
        sendData(res, 200, result);
      } catch (err) {
        next(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // ADMIN: Staff Profiles Management (`/`, `/:id`, `/:id/status`, `/:id/skills`, `/:id/schedule`)
  // ---------------------------------------------------------------------------

  router.get(
    '/',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const query = validateListStaffQuery(req.query as Record<string, unknown>);
        const { items, meta } = await service.listStaff(query);
        sendData(res, 200, items, meta as unknown as Record<string, unknown>);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = validateCreateStaffInput(req.body);
        const created = await service.createStaff(input);
        sendData(res, 201, created);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:id',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const staffId = parsePositiveId(req.params.id, 'id');
        const profile = await service.getStaffById(staffId);
        sendData(res, 200, profile);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/:id',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const staffId = parsePositiveId(req.params.id, 'id');
        const patch = validateUpdateStaffInput(req.body, false);
        const updated = await service.updateStaffById(staffId, patch);
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/:id/status',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const staffId = parsePositiveId(req.params.id, 'id');
        const status = validateStaffWorkStatusInput(req.body);
        const updated = await service.updateStaffStatus(staffId, status);
        sendData(res, 200, updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.put(
    '/:id/skills',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const staffId = parsePositiveId(req.params.id, 'id');
        const skills = validateAssignSkillsInput(req.body);
        const assigned = await service.assignSkillsToStaff(staffId, skills);
        sendData(res, 200, assigned);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:id/schedule',
    requireRoles('ADMIN'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const staffId = parsePositiveId(req.params.id, 'id');
        const schedule = await service.getStaffSchedule(staffId);
        sendData(res, 200, schedule);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
