import type { StaffLeaveStatus, StaffWorkStatus } from '@cleanhome/contracts';
import { AppHttpError } from '@cleanhome/shared';

const WORK_STATUSES: ReadonlySet<string> = new Set<StaffWorkStatus>([
  'ACTIVE',
  'ON_LEAVE',
  'SUSPENDED',
  'INACTIVE',
]);

const LEAVE_REVIEW_STATUSES: ReadonlySet<string> = new Set<Exclude<StaffLeaveStatus, 'PENDING'>>([
  'APPROVED',
  'REJECTED',
]);

const PROFICIENCY_LEVELS: ReadonlySet<string> = new Set(['BASIC', 'INTERMEDIATE', 'EXPERT']);
const PHONE_PATTERN = /^(?:\+84|0)\d{8,11}$/;
const CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{1,39}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

function assertPlainObject(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }
  return body as Record<string, unknown>;
}

function rejectUnexpectedFields(
  obj: Record<string, unknown>,
  allowedFields: readonly string[],
): void {
  const allowed = new Set<string>(allowedFields);
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        `Field "${key}" is not allowed in this request.`,
      );
    }
  }
}

function validateRequiredText(
  raw: unknown,
  fieldName: string,
  minLength: number,
  maxLength: number,
): string {
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} is required.`);
  }
  const trimmed = raw.trim();
  if (trimmed.length < minLength || trimmed.length > maxLength) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be between ${minLength} and ${maxLength} characters.`,
    );
  }
  return trimmed;
}

function validateOptionalText(raw: unknown, fieldName: string, maxLength: number): string | null {
  if (raw === undefined || raw === null || raw === '') {
    return null;
  }
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} must be a string.`);
  }
  const trimmed = raw.trim();
  if (trimmed.length > maxLength) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be at most ${maxLength} characters.`,
    );
  }
  return trimmed.length === 0 ? null : trimmed;
}

function validatePhone(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'phone is required.');
  }
  const compact = raw.trim().replace(/[\s.-]/g, '');
  if (!PHONE_PATTERN.test(compact)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'phone format is invalid.');
  }
  return compact;
}

function validatePositiveInt(raw: unknown, fieldName: string): number {
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw <= 0 || !Number.isSafeInteger(raw)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} must be a positive integer.`);
  }
  return raw;
}

function validateTimeString(raw: unknown, fieldName: string): string {
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} is required.`);
  }
  const match = TIME_PATTERN.exec(raw.trim());
  if (!match) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} must match HH:mm or HH:mm:ss.`);
  }
  return `${match[1]}:${match[2]}:${match[3] ?? '00'}`;
}

export function parsePositiveId(raw: unknown, paramName = 'id'): number {
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      `Parameter "${paramName}" must be a positive integer.`,
    );
  }
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `Parameter "${paramName}" is out of range.`);
  }
  return id;
}

export interface ListStaffQuery {
  page: number;
  limit: number;
  search?: string;
  workStatus?: StaffWorkStatus;
  skillCode?: string;
}

export function validateListStaffQuery(query: Record<string, unknown>): ListStaffQuery {
  let page = 1;
  if (typeof query.page === 'string' && query.page.trim().length > 0) {
    page = parsePositiveId(query.page.trim(), 'page');
  }
  let limit = 20;
  if (typeof query.limit === 'string' && query.limit.trim().length > 0) {
    limit = parsePositiveId(query.limit.trim(), 'limit');
    if (limit > 100) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'limit cannot exceed 100.');
    }
  }
  let workStatus: StaffWorkStatus | undefined;
  if (typeof query.status === 'string' && query.status.trim().length > 0) {
    const upper = query.status.trim().toUpperCase();
    if (!WORK_STATUSES.has(upper)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid staff work status filter.');
    }
    workStatus = upper as StaffWorkStatus;
  }
  const search =
    typeof query.search === 'string' && query.search.trim().length > 0
      ? query.search.trim().slice(0, 120)
      : undefined;
  const skillCode =
    typeof query.skillCode === 'string' && query.skillCode.trim().length > 0
      ? query.skillCode.trim().toUpperCase().slice(0, 40)
      : undefined;

  return { page, limit, search, workStatus, skillCode };
}

export interface CreateStaffInput {
  userId: number;
  staffCode: string;
  fullName: string;
  phone: string;
  email: string | null;
  serviceZone: string;
  bio: string | null;
  avatarUrl: string | null;
  experienceYears: number;
  workStatus: StaffWorkStatus;
  isAcceptingJobs: boolean;
  joinedAt: string;
}

export function validateCreateStaffInput(body: unknown): CreateStaffInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, [
    'userId',
    'staffCode',
    'fullName',
    'phone',
    'email',
    'serviceZone',
    'bio',
    'avatarUrl',
    'experienceYears',
    'workStatus',
    'isAcceptingJobs',
    'joinedAt',
  ]);

  const userId = validatePositiveInt(obj.userId, 'userId');
  const fullName = validateRequiredText(obj.fullName, 'fullName', 2, 120);
  const phone = validatePhone(obj.phone);
  const serviceZone = validateRequiredText(obj.serviceZone, 'serviceZone', 2, 150);

  let staffCode: string;
  if ('staffCode' in obj && obj.staffCode !== undefined && obj.staffCode !== '') {
    if (
      typeof obj.staffCode !== 'string' ||
      !CODE_PATTERN.test(obj.staffCode.trim().toUpperCase())
    ) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'staffCode format is invalid.');
    }
    staffCode = obj.staffCode.trim().toUpperCase();
  } else {
    staffCode = `STF-${String(userId).padStart(4, '0')}`;
  }

  let workStatus: StaffWorkStatus = 'ACTIVE';
  if ('workStatus' in obj && obj.workStatus !== undefined) {
    if (typeof obj.workStatus !== 'string' || !WORK_STATUSES.has(obj.workStatus)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid workStatus.');
    }
    workStatus = obj.workStatus as StaffWorkStatus;
  }

  const experienceYears =
    'experienceYears' in obj && obj.experienceYears !== undefined
      ? validatePositiveInt(Number(obj.experienceYears) + 1, 'experienceYears') - 1
      : 0;

  const joinedAt =
    typeof obj.joinedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.joinedAt.trim())
      ? obj.joinedAt.trim()
      : new Date().toISOString().slice(0, 10);

  return {
    userId,
    staffCode,
    fullName,
    phone,
    email: validateOptionalText(obj.email, 'email', 191),
    serviceZone,
    bio: validateOptionalText(obj.bio, 'bio', 2000),
    avatarUrl: validateOptionalText(obj.avatarUrl, 'avatarUrl', 500),
    experienceYears,
    workStatus,
    isAcceptingJobs: obj.isAcceptingJobs !== false,
    joinedAt,
  };
}

export interface UpdateStaffInput {
  fullName?: string;
  phone?: string;
  email?: string | null;
  serviceZone?: string;
  bio?: string | null;
  avatarUrl?: string | null;
  experienceYears?: number;
  isAcceptingJobs?: boolean;
}

export function validateUpdateStaffInput(body: unknown, isSelfUpdate: boolean): UpdateStaffInput {
  const obj = assertPlainObject(body);
  const allowed = isSelfUpdate
    ? (['fullName', 'phone', 'bio', 'avatarUrl', 'isAcceptingJobs'] as const)
    : ([
        'fullName',
        'phone',
        'email',
        'serviceZone',
        'bio',
        'avatarUrl',
        'experienceYears',
        'isAcceptingJobs',
      ] as const);
  rejectUnexpectedFields(obj, allowed);

  const patch: UpdateStaffInput = {};
  let hasField = false;

  if ('fullName' in obj && obj.fullName !== undefined) {
    patch.fullName = validateRequiredText(obj.fullName, 'fullName', 2, 120);
    hasField = true;
  }
  if ('phone' in obj && obj.phone !== undefined) {
    patch.phone = validatePhone(obj.phone);
    hasField = true;
  }
  if ('email' in obj && obj.email !== undefined) {
    patch.email = validateOptionalText(obj.email, 'email', 191);
    hasField = true;
  }
  if ('serviceZone' in obj && obj.serviceZone !== undefined) {
    patch.serviceZone = validateRequiredText(obj.serviceZone, 'serviceZone', 2, 150);
    hasField = true;
  }
  if ('bio' in obj && obj.bio !== undefined) {
    patch.bio = validateOptionalText(obj.bio, 'bio', 2000);
    hasField = true;
  }
  if ('avatarUrl' in obj && obj.avatarUrl !== undefined) {
    patch.avatarUrl = validateOptionalText(obj.avatarUrl, 'avatarUrl', 500);
    hasField = true;
  }
  if ('experienceYears' in obj && obj.experienceYears !== undefined) {
    if (
      typeof obj.experienceYears !== 'number' ||
      !Number.isInteger(obj.experienceYears) ||
      obj.experienceYears < 0 ||
      obj.experienceYears > 60
    ) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'experienceYears must be between 0 and 60.');
    }
    patch.experienceYears = obj.experienceYears;
    hasField = true;
  }
  if ('isAcceptingJobs' in obj && obj.isAcceptingJobs !== undefined) {
    if (typeof obj.isAcceptingJobs !== 'boolean') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'isAcceptingJobs must be a boolean.');
    }
    patch.isAcceptingJobs = obj.isAcceptingJobs;
    hasField = true;
  }

  if (!hasField) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'At least one field must be provided.');
  }
  return patch;
}

export function validateStaffWorkStatusInput(body: unknown): StaffWorkStatus {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['workStatus', 'status']);
  const raw = obj.workStatus ?? obj.status;
  if (typeof raw !== 'string' || !WORK_STATUSES.has(raw.trim().toUpperCase())) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'workStatus must be ACTIVE, ON_LEAVE, SUSPENDED, or INACTIVE.',
    );
  }
  return raw.trim().toUpperCase() as StaffWorkStatus;
}

export interface CreateSkillInput {
  code: string;
  name: string;
  description: string | null;
  serviceCode: string | null;
  isActive: boolean;
}

export function validateCreateSkillInput(body: unknown): CreateSkillInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['code', 'name', 'description', 'serviceCode', 'isActive']);
  if (typeof obj.code !== 'string' || !CODE_PATTERN.test(obj.code.trim().toUpperCase())) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'code must be 2-40 uppercase chars.');
  }
  return {
    code: obj.code.trim().toUpperCase(),
    name: validateRequiredText(obj.name, 'name', 2, 120),
    description: validateOptionalText(obj.description, 'description', 500),
    serviceCode:
      typeof obj.serviceCode === 'string' && obj.serviceCode.trim().length > 0
        ? obj.serviceCode.trim().toUpperCase()
        : null,
    isActive: obj.isActive !== false,
  };
}

export interface UpdateSkillInput {
  name?: string;
  description?: string | null;
  serviceCode?: string | null;
  isActive?: boolean;
}

export function validateUpdateSkillInput(body: unknown): UpdateSkillInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['name', 'description', 'serviceCode', 'isActive']);
  const patch: UpdateSkillInput = {};
  let hasField = false;
  if ('name' in obj && obj.name !== undefined) {
    patch.name = validateRequiredText(obj.name, 'name', 2, 120);
    hasField = true;
  }
  if ('description' in obj && obj.description !== undefined) {
    patch.description = validateOptionalText(obj.description, 'description', 500);
    hasField = true;
  }
  if ('serviceCode' in obj && obj.serviceCode !== undefined) {
    patch.serviceCode =
      obj.serviceCode === null || obj.serviceCode === ''
        ? null
        : String(obj.serviceCode).trim().toUpperCase();
    hasField = true;
  }
  if ('isActive' in obj && obj.isActive !== undefined) {
    if (typeof obj.isActive !== 'boolean') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'isActive must be a boolean.');
    }
    patch.isActive = obj.isActive;
    hasField = true;
  }
  if (!hasField) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'At least one skill field is required.');
  }
  return patch;
}

export function validateAssignSkillsInput(
  body: unknown,
): Array<{ skillId: number; proficiencyLevel: 'BASIC' | 'INTERMEDIATE' | 'EXPERT' }> {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['skills']);
  if (!Array.isArray(obj.skills)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'skills must be an array.');
  }
  const seen = new Set<number>();
  return obj.skills.map((item, idx) => {
    if (typeof item === 'number') {
      const skillId = validatePositiveInt(item, `skills[${idx}]`);
      if (seen.has(skillId)) {
        throw new AppHttpError(400, 'VALIDATION_ERROR', 'Duplicate skillId.');
      }
      seen.add(skillId);
      return { skillId, proficiencyLevel: 'INTERMEDIATE' };
    }
    const itemObj = assertPlainObject(item);
    rejectUnexpectedFields(itemObj, ['skillId', 'proficiencyLevel']);
    const skillId = validatePositiveInt(itemObj.skillId, `skills[${idx}].skillId`);
    if (seen.has(skillId)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'Duplicate skillId.');
    }
    seen.add(skillId);
    const level =
      typeof itemObj.proficiencyLevel === 'string' &&
      PROFICIENCY_LEVELS.has(itemObj.proficiencyLevel.toUpperCase())
        ? (itemObj.proficiencyLevel.toUpperCase() as 'BASIC' | 'INTERMEDIATE' | 'EXPERT')
        : 'INTERMEDIATE';
    return { skillId, proficiencyLevel: level };
  });
}

export interface AvailabilitySlotInput {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  availabilityStatus: 'AVAILABLE' | 'UNAVAILABLE';
  note: string | null;
}

export function validateWeeklyScheduleInput(body: unknown): AvailabilitySlotInput[] {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['slots']);
  if (!Array.isArray(obj.slots)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'slots must be an array.');
  }

  const slots: AvailabilitySlotInput[] = obj.slots.map((raw, idx) => {
    const slot = assertPlainObject(raw);
    rejectUnexpectedFields(slot, [
      'dayOfWeek',
      'startTime',
      'endTime',
      'availabilityStatus',
      'note',
    ]);
    if (
      typeof slot.dayOfWeek !== 'number' ||
      !Number.isInteger(slot.dayOfWeek) ||
      slot.dayOfWeek < 0 ||
      slot.dayOfWeek > 6
    ) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        `slots[${idx}].dayOfWeek must be an integer between 0 and 6.`,
      );
    }
    const startTime = validateTimeString(slot.startTime, `slots[${idx}].startTime`);
    const endTime = validateTimeString(slot.endTime, `slots[${idx}].endTime`);
    if (endTime <= startTime) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        `slots[${idx}].endTime must be after startTime.`,
      );
    }
    const status =
      slot.availabilityStatus === 'UNAVAILABLE' ? ('UNAVAILABLE' as const) : ('AVAILABLE' as const);
    return {
      dayOfWeek: slot.dayOfWeek,
      startTime,
      endTime,
      availabilityStatus: status,
      note: validateOptionalText(slot.note, `slots[${idx}].note`, 255),
    };
  });

  // Check overlapping slots on the same dayOfWeek
  for (let i = 0; i < slots.length; i += 1) {
    for (let j = i + 1; j < slots.length; j += 1) {
      if (
        slots[i].dayOfWeek === slots[j].dayOfWeek &&
        slots[i].startTime < slots[j].endTime &&
        slots[i].endTime > slots[j].startTime
      ) {
        throw new AppHttpError(
          400,
          'OVERLAPPING_SCHEDULE',
          `Overlapping schedule slots on dayOfWeek ${slots[i].dayOfWeek}.`,
        );
      }
    }
  }

  return slots;
}

export function validateCreateLeaveRequestInput(body: unknown): {
  startAt: Date;
  endAt: Date;
  reason: string;
} {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['startAt', 'endAt', 'reason']);
  if (typeof obj.startAt !== 'string' || typeof obj.endAt !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'startAt and endAt ISO strings are required.');
  }
  const startAt = new Date(obj.startAt);
  const endAt = new Date(obj.endAt);
  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || endAt <= startAt) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'endAt must be a valid date after startAt.');
  }
  return {
    startAt,
    endAt,
    reason: validateRequiredText(obj.reason, 'reason', 2, 500),
  };
}

export function validateReviewLeaveInput(body: unknown): {
  status: 'APPROVED' | 'REJECTED';
  reviewNote: string | null;
} {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['status', 'reviewNote']);
  if (typeof obj.status !== 'string' || !LEAVE_REVIEW_STATUSES.has(obj.status.toUpperCase())) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'status must be APPROVED or REJECTED.');
  }
  return {
    status: obj.status.toUpperCase() as 'APPROVED' | 'REJECTED',
    reviewNote: validateOptionalText(obj.reviewNote, 'reviewNote', 500),
  };
}

export function validateCreateAssignmentInput(body: unknown): {
  serviceOrderId: number;
  staffId: number;
  orderType?: string;
  note: string | null;
} {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['serviceOrderId', 'staffId', 'orderType', 'note']);
  if (typeof obj.orderType === 'string' && obj.orderType.trim().toUpperCase() === 'PRODUCT_ORDER') {
    throw new AppHttpError(
      400,
      'PRODUCT_ORDER_NOT_ASSIGNABLE',
      'Staff can only be assigned to SERVICE_ORDER, never PRODUCT_ORDER.',
    );
  }
  return {
    serviceOrderId: validatePositiveInt(obj.serviceOrderId, 'serviceOrderId'),
    staffId: validatePositiveInt(obj.staffId, 'staffId'),
    orderType: typeof obj.orderType === 'string' ? obj.orderType.trim().toUpperCase() : undefined,
    note: validateOptionalText(obj.note, 'note', 500),
  };
}

export function validateUpdateAssignmentInput(body: unknown): {
  staffId: number;
  note: string | null;
} {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['staffId', 'note']);
  return {
    staffId: validatePositiveInt(obj.staffId, 'staffId'),
    note: validateOptionalText(obj.note, 'note', 500),
  };
}

export function validateJobStatusUpdateInput(body: unknown): {
  status: 'ACCEPTED' | 'IN_PROGRESS' | 'COMPLETED';
  note: string | null;
} {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['status', 'note']);
  if (
    typeof obj.status !== 'string' ||
    !['ACCEPTED', 'IN_PROGRESS', 'COMPLETED'].includes(obj.status.trim().toUpperCase())
  ) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'status must be ACCEPTED, IN_PROGRESS, or COMPLETED.',
    );
  }
  return {
    status: obj.status.trim().toUpperCase() as 'ACCEPTED' | 'IN_PROGRESS' | 'COMPLETED',
    note: validateOptionalText(obj.note, 'note', 500),
  };
}

export function validateJobNoteInput(body: unknown): { note: string } {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['note']);
  return {
    note: validateRequiredText(obj.note, 'note', 1, 2000),
  };
}
