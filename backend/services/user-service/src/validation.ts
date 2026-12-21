import type { UserGender } from '@cleanhome/contracts';
import { AppHttpError } from '@cleanhome/shared';

const PHONE_PATTERN = /^(?:\+84|0)\d{8,11}$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const VALID_GENDERS: ReadonlySet<string> = new Set<UserGender>([
  'MALE',
  'FEMALE',
  'OTHER',
  'UNSPECIFIED',
]);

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

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) {
      return true;
    }
  }
  return false;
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
  if (trimmed.length < minLength || trimmed.length > maxLength || hasControlChars(trimmed)) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be between ${minLength} and ${maxLength} characters.`,
    );
  }
  return trimmed;
}

function validatePhone(raw: unknown, fieldName = 'phone'): string {
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} is required.`);
  }
  const compact = raw.trim().replace(/[\s.-]/g, '');
  if (!PHONE_PATTERN.test(compact)) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} format is invalid (expected 0xxxxxxxxx or +84xxxxxxxxx).`,
    );
  }
  return compact;
}

function validateDateOfBirth(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'dateOfBirth must be a string in YYYY-MM-DD format.',
    );
  }
  const trimmed = raw.trim();
  const match = DATE_PATTERN.exec(trimmed);
  if (!match) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'dateOfBirth must match YYYY-MM-DD format.');
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    year < 1900 ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day ||
    parsed.getTime() > Date.now()
  ) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'dateOfBirth must be a valid past calendar date.',
    );
  }
  return trimmed;
}

function validateAvatarUrl(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'avatarUrl must be a string.');
  }
  const trimmed = raw.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 500 ||
    /\s/.test(trimmed) ||
    hasControlChars(trimmed)
  ) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'avatarUrl must be a valid URL or path up to 500 characters.',
    );
  }
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('..')) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'avatarUrl relative path is invalid.');
    }
    return trimmed;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'avatarUrl must be a valid HTTP/HTTPS URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'avatarUrl must use http or https.');
  }
  return trimmed;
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

export interface UpdateProfileInput {
  fullName?: string;
  phone?: string | null;
  dateOfBirth?: string | null;
  gender?: UserGender;
  avatarUrl?: string | null;
}

const PROFILE_PATCH_FIELDS = ['fullName', 'phone', 'dateOfBirth', 'gender', 'avatarUrl'] as const;

export function validateUpdateProfileInput(body: unknown): UpdateProfileInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, PROFILE_PATCH_FIELDS);

  const patch: UpdateProfileInput = {};
  let hasField = false;

  if ('fullName' in obj && obj.fullName !== undefined) {
    patch.fullName = validateRequiredText(obj.fullName, 'fullName', 2, 120);
    hasField = true;
  }

  if ('phone' in obj && obj.phone !== undefined) {
    patch.phone = obj.phone === null ? null : validatePhone(obj.phone, 'phone');
    hasField = true;
  }

  if ('dateOfBirth' in obj && obj.dateOfBirth !== undefined) {
    patch.dateOfBirth = obj.dateOfBirth === null ? null : validateDateOfBirth(obj.dateOfBirth);
    hasField = true;
  }

  if ('gender' in obj && obj.gender !== undefined) {
    if (typeof obj.gender !== 'string' || !VALID_GENDERS.has(obj.gender)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'gender must be one of MALE, FEMALE, OTHER, UNSPECIFIED.',
      );
    }
    patch.gender = obj.gender as UserGender;
    hasField = true;
  }

  if ('avatarUrl' in obj && obj.avatarUrl !== undefined) {
    patch.avatarUrl = obj.avatarUrl === null ? null : validateAvatarUrl(obj.avatarUrl);
    hasField = true;
  }

  if (!hasField) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'At least one profile field must be provided for update.',
    );
  }

  return patch;
}

export interface CreateAddressInput {
  recipientName: string;
  phone: string;
  province: string;
  district: string;
  ward: string;
  streetAddress: string;
  note: string | null;
  isDefault: boolean;
  label: string | null;
}

const ADDRESS_FIELDS = [
  'recipientName',
  'phone',
  'province',
  'district',
  'ward',
  'streetAddress',
  'note',
  'isDefault',
  'label',
] as const;

function validateOptionalNote(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') {
    return null;
  }
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'note must be a string.');
  }
  const trimmed = raw.trim();
  if (trimmed.length > 500 || hasControlChars(trimmed)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'note must be at most 500 characters.');
  }
  return trimmed.length === 0 ? null : trimmed;
}

function validateOptionalLabel(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') {
    return null;
  }
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'label must be a string.');
  }
  const trimmed = raw.trim();
  if (trimmed.length > 60 || hasControlChars(trimmed)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'label must be at most 60 characters.');
  }
  return trimmed.length === 0 ? null : trimmed;
}

export function validateCreateAddressInput(body: unknown): CreateAddressInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ADDRESS_FIELDS);

  if ('isDefault' in obj && obj.isDefault !== undefined && typeof obj.isDefault !== 'boolean') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'isDefault must be a boolean.');
  }

  return {
    recipientName: validateRequiredText(obj.recipientName, 'recipientName', 2, 120),
    phone: validatePhone(obj.phone, 'phone'),
    province: validateRequiredText(obj.province, 'province', 2, 100),
    district: validateRequiredText(obj.district, 'district', 2, 100),
    ward: validateRequiredText(obj.ward, 'ward', 2, 100),
    streetAddress: validateRequiredText(obj.streetAddress, 'streetAddress', 2, 255),
    note: validateOptionalNote(obj.note),
    isDefault: obj.isDefault === true,
    label: validateOptionalLabel(obj.label),
  };
}

export interface UpdateAddressInput {
  recipientName?: string;
  phone?: string;
  province?: string;
  district?: string;
  ward?: string;
  streetAddress?: string;
  note?: string | null;
  isDefault?: boolean;
  label?: string | null;
}

export function validateUpdateAddressInput(body: unknown): UpdateAddressInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ADDRESS_FIELDS);

  const patch: UpdateAddressInput = {};
  let hasField = false;

  if ('recipientName' in obj && obj.recipientName !== undefined) {
    patch.recipientName = validateRequiredText(obj.recipientName, 'recipientName', 2, 120);
    hasField = true;
  }
  if ('phone' in obj && obj.phone !== undefined) {
    patch.phone = validatePhone(obj.phone, 'phone');
    hasField = true;
  }
  if ('province' in obj && obj.province !== undefined) {
    patch.province = validateRequiredText(obj.province, 'province', 2, 100);
    hasField = true;
  }
  if ('district' in obj && obj.district !== undefined) {
    patch.district = validateRequiredText(obj.district, 'district', 2, 100);
    hasField = true;
  }
  if ('ward' in obj && obj.ward !== undefined) {
    patch.ward = validateRequiredText(obj.ward, 'ward', 2, 100);
    hasField = true;
  }
  if ('streetAddress' in obj && obj.streetAddress !== undefined) {
    patch.streetAddress = validateRequiredText(obj.streetAddress, 'streetAddress', 2, 255);
    hasField = true;
  }
  if ('note' in obj && obj.note !== undefined) {
    patch.note = validateOptionalNote(obj.note);
    hasField = true;
  }
  if ('label' in obj && obj.label !== undefined) {
    patch.label = validateOptionalLabel(obj.label);
    hasField = true;
  }
  if ('isDefault' in obj && obj.isDefault !== undefined) {
    if (typeof obj.isDefault !== 'boolean') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'isDefault must be a boolean.');
    }
    patch.isDefault = obj.isDefault;
    hasField = true;
  }

  if (!hasField) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'At least one address field must be provided for update.',
    );
  }

  return patch;
}

export interface ListUsersQuery {
  page: number;
  limit: number;
  search?: string;
  status?: 'ACTIVE' | 'LOCKED' | 'INACTIVE';
}

export function validateListUsersQuery(query: Record<string, unknown>): ListUsersQuery {
  let page = 1;
  if (typeof query.page === 'string' && query.page.trim().length > 0) {
    const parsed = Number(query.page.trim());
    if (!Number.isInteger(parsed) || parsed <= 0) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'page must be a positive integer.');
    }
    page = parsed;
  }

  let limit = 20;
  if (typeof query.limit === 'string' && query.limit.trim().length > 0) {
    const parsed = Number(query.limit.trim());
    if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 100) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'limit must be between 1 and 100.');
    }
    limit = parsed;
  }

  const search =
    typeof query.search === 'string' && query.search.trim().length > 0
      ? query.search.trim().slice(0, 120)
      : undefined;

  let status: ListUsersQuery['status'];
  if (typeof query.status === 'string' && query.status.trim().length > 0) {
    const upper = query.status.trim().toUpperCase();
    if (upper !== 'ACTIVE' && upper !== 'LOCKED' && upper !== 'INACTIVE') {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'status must be ACTIVE, LOCKED, or INACTIVE.',
      );
    }
    status = upper;
  }

  return { page, limit, search, status };
}
