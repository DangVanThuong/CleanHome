import type {
  CatalogCategoryStatus,
  CatalogOptionType,
  CatalogServiceStatus,
} from '@cleanhome/contracts';
import { AppHttpError } from '@cleanhome/shared';

const CATEGORY_STATUSES: ReadonlySet<string> = new Set<CatalogCategoryStatus>([
  'ACTIVE',
  'HIDDEN',
  'ARCHIVED',
]);

const SERVICE_STATUSES: ReadonlySet<string> = new Set<CatalogServiceStatus>([
  'ACTIVE',
  'HIDDEN',
  'INACTIVE',
]);

const NON_PACKAGE_OPTION_TYPES: ReadonlySet<string> = new Set<
  Exclude<CatalogOptionType, 'PACKAGE_TIER'>
>(['ADDON', 'PROPERTY_SIZE']);

const CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{1,39}$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DECIMAL_PATTERN = /^\d{1,13}(?:\.\d{1,2})?$/;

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

function validateOptionalText(raw: unknown, fieldName: string, maxLength: number): string | null {
  if (raw === undefined || raw === null || raw === '') {
    return null;
  }
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} must be a string.`);
  }
  const trimmed = raw.trim();
  if (trimmed.length > maxLength || hasControlChars(trimmed)) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be at most ${maxLength} characters.`,
    );
  }
  return trimmed.length === 0 ? null : trimmed;
}

function validateImageUrl(raw: unknown, fieldName = 'imageUrl'): string {
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} must be a string.`);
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
      `${fieldName} must be a valid URL or path up to 500 characters.`,
    );
  }
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('..')) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} relative path is invalid.`);
    }
    return trimmed;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} must be a valid HTTP/HTTPS URL.`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} must use http or https.`);
  }
  return trimmed;
}

function validatePositiveIntField(
  raw: unknown,
  fieldName: string,
  minValue: number,
  maxValue: number,
): number {
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < minValue || raw > maxValue) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be an integer between ${minValue} and ${maxValue}.`,
    );
  }
  return raw;
}

function validateDecimalNonNegative(raw: unknown, fieldName: string): string {
  let normalized: string;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        `${fieldName} must be a non-negative decimal number.`,
      );
    }
    normalized = raw.toFixed(2);
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!DECIMAL_PATTERN.test(trimmed)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        `${fieldName} must be a non-negative decimal with at most 2 fraction digits.`,
      );
    }
    normalized = Number(trimmed).toFixed(2);
  } else {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be a non-negative decimal number.`,
    );
  }

  if (Number(normalized) < 0 || !DECIMAL_PATTERN.test(normalized)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} cannot be negative.`);
  }
  return normalized;
}

function validateDecimalPositive(raw: unknown, fieldName: string): string {
  const formatted = validateDecimalNonNegative(raw, fieldName);
  if (Number(formatted) <= 0) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} must be greater than 0.`);
  }
  return formatted;
}

export function slugifyVietnamese(input: string): string {
  const normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized.slice(0, 120) || 'item';
}

export function generateCode(prefix: string, name: string): string {
  const slugPart = slugifyVietnamese(name).replace(/-/g, '').toUpperCase().slice(0, 16);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${slugPart || 'ITEM'}-${rand}`.slice(0, 40);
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

export function parseBooleanQuery(raw: unknown): boolean {
  return raw === 'true' || raw === '1';
}

export interface ListCategoriesQuery {
  parentId?: number | null;
  search?: string;
  status?: CatalogCategoryStatus;
  includeInactive: boolean;
  tree: boolean;
}

export function validateListCategoriesQuery(
  query: Record<string, unknown>,
  isAdmin: boolean,
): ListCategoriesQuery {
  const includeInactive = isAdmin && parseBooleanQuery(query.includeInactive);
  const tree = parseBooleanQuery(query.tree);

  let parentId: number | null | undefined;
  if (typeof query.parentId === 'string' && query.parentId.trim().length > 0) {
    if (query.parentId === 'null' || query.parentId === 'root') {
      parentId = null;
    } else {
      parentId = parsePositiveId(query.parentId, 'parentId');
    }
  }

  let status: CatalogCategoryStatus | undefined;
  if (typeof query.status === 'string' && query.status.trim().length > 0) {
    const upper = query.status.trim().toUpperCase();
    if (!CATEGORY_STATUSES.has(upper)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid category status filter.');
    }
    status = isAdmin ? (upper as CatalogCategoryStatus) : 'ACTIVE';
  }

  const search =
    typeof query.search === 'string' && query.search.trim().length > 0
      ? query.search.trim().slice(0, 120)
      : undefined;

  return { parentId, search, status, includeInactive, tree };
}

export interface CreateCategoryInput {
  parentId: number | null;
  code: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  status: CatalogCategoryStatus;
}

const CREATE_CATEGORY_FIELDS = [
  'parentId',
  'code',
  'slug',
  'name',
  'description',
  'imageUrl',
  'sortOrder',
  'status',
] as const;

export function validateCreateCategoryInput(body: unknown): CreateCategoryInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, CREATE_CATEGORY_FIELDS);

  const name = validateRequiredText(obj.name, 'name', 2, 120);

  let parentId: number | null = null;
  if ('parentId' in obj && obj.parentId !== undefined && obj.parentId !== null) {
    parentId = validatePositiveIntField(obj.parentId, 'parentId', 1, Number.MAX_SAFE_INTEGER);
  }

  let code: string;
  if ('code' in obj && obj.code !== undefined && obj.code !== '') {
    if (typeof obj.code !== 'string') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'code must be a string.');
    }
    const upper = obj.code.trim().toUpperCase();
    if (!CODE_PATTERN.test(upper)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'code must be 2-40 uppercase alphanumeric characters, hyphens, or underscores.',
      );
    }
    code = upper;
  } else {
    code = generateCode('CAT', name);
  }

  let slug: string;
  if ('slug' in obj && obj.slug !== undefined && obj.slug !== '') {
    if (typeof obj.slug !== 'string') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'slug must be a string.');
    }
    const lower = obj.slug.trim().toLowerCase();
    if (lower.length > 120 || !SLUG_PATTERN.test(lower)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'slug must contain lowercase letters, digits, and hyphens only.',
      );
    }
    slug = lower;
  } else {
    slug = slugifyVietnamese(name);
  }

  let imageUrl: string | null = null;
  if (
    'imageUrl' in obj &&
    obj.imageUrl !== undefined &&
    obj.imageUrl !== null &&
    obj.imageUrl !== ''
  ) {
    imageUrl = validateImageUrl(obj.imageUrl, 'imageUrl');
  }

  let sortOrder = 0;
  if ('sortOrder' in obj && obj.sortOrder !== undefined) {
    sortOrder = validatePositiveIntField(obj.sortOrder, 'sortOrder', -99999, 99999);
  }

  let status: CatalogCategoryStatus = 'ACTIVE';
  if ('status' in obj && obj.status !== undefined) {
    if (typeof obj.status !== 'string' || !CATEGORY_STATUSES.has(obj.status)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'status must be ACTIVE, HIDDEN, or ARCHIVED.',
      );
    }
    status = obj.status as CatalogCategoryStatus;
  }

  return {
    parentId,
    code,
    slug,
    name,
    description: validateOptionalText(obj.description, 'description', 2000),
    imageUrl,
    sortOrder,
    status,
  };
}

export interface UpdateCategoryInput {
  parentId?: number | null;
  slug?: string;
  name?: string;
  description?: string | null;
  imageUrl?: string | null;
  sortOrder?: number;
  status?: CatalogCategoryStatus;
}

const UPDATE_CATEGORY_FIELDS = [
  'parentId',
  'slug',
  'name',
  'description',
  'imageUrl',
  'sortOrder',
  'status',
] as const;

export function validateUpdateCategoryInput(body: unknown): UpdateCategoryInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, UPDATE_CATEGORY_FIELDS);

  const patch: UpdateCategoryInput = {};
  let hasField = false;

  if ('parentId' in obj && obj.parentId !== undefined) {
    patch.parentId =
      obj.parentId === null
        ? null
        : validatePositiveIntField(obj.parentId, 'parentId', 1, Number.MAX_SAFE_INTEGER);
    hasField = true;
  }

  if ('name' in obj && obj.name !== undefined) {
    patch.name = validateRequiredText(obj.name, 'name', 2, 120);
    hasField = true;
  }

  if ('slug' in obj && obj.slug !== undefined) {
    if (typeof obj.slug !== 'string') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'slug must be a string.');
    }
    const lower = obj.slug.trim().toLowerCase();
    if (lower.length > 120 || !SLUG_PATTERN.test(lower)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'slug must contain lowercase letters, digits, and hyphens only.',
      );
    }
    patch.slug = lower;
    hasField = true;
  }

  if ('description' in obj && obj.description !== undefined) {
    patch.description = validateOptionalText(obj.description, 'description', 2000);
    hasField = true;
  }

  if ('imageUrl' in obj && obj.imageUrl !== undefined) {
    patch.imageUrl =
      obj.imageUrl === null || obj.imageUrl === ''
        ? null
        : validateImageUrl(obj.imageUrl, 'imageUrl');
    hasField = true;
  }

  if ('sortOrder' in obj && obj.sortOrder !== undefined) {
    patch.sortOrder = validatePositiveIntField(obj.sortOrder, 'sortOrder', -99999, 99999);
    hasField = true;
  }

  if ('status' in obj && obj.status !== undefined) {
    if (typeof obj.status !== 'string' || !CATEGORY_STATUSES.has(obj.status)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'status must be ACTIVE, HIDDEN, or ARCHIVED.',
      );
    }
    patch.status = obj.status as CatalogCategoryStatus;
    hasField = true;
  }

  if (!hasField) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'At least one category field must be provided for update.',
    );
  }

  return patch;
}

export interface ListServicesQuery {
  page: number;
  limit: number;
  categoryId?: number;
  search?: string;
  status?: CatalogServiceStatus;
  includeInactive: boolean;
}

export function validateListServicesQuery(
  query: Record<string, unknown>,
  isAdmin: boolean,
): ListServicesQuery {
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

  let categoryId: number | undefined;
  if (typeof query.categoryId === 'string' && query.categoryId.trim().length > 0) {
    categoryId = parsePositiveId(query.categoryId.trim(), 'categoryId');
  }

  const search =
    typeof query.search === 'string' && query.search.trim().length > 0
      ? query.search.trim().slice(0, 160)
      : undefined;

  let status: CatalogServiceStatus | undefined;
  if (typeof query.status === 'string' && query.status.trim().length > 0) {
    const upper = query.status.trim().toUpperCase();
    if (!SERVICE_STATUSES.has(upper)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid service status filter.');
    }
    status = isAdmin ? (upper as CatalogServiceStatus) : 'ACTIVE';
  }

  const includeInactive = isAdmin && parseBooleanQuery(query.includeInactive);

  return { page, limit, categoryId, search, status, includeInactive };
}

export interface ServiceImageInput {
  imageUrl: string;
  altText: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

function validateImagesArray(raw: unknown): ServiceImageInput[] {
  if (!Array.isArray(raw)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'images must be an array.');
  }
  if (raw.length > 20) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'At most 20 images are allowed per service.');
  }
  return raw.map((item, idx) => {
    if (typeof item === 'string') {
      return {
        imageUrl: validateImageUrl(item, `images[${idx}]`),
        altText: null,
        isPrimary: idx === 0,
        sortOrder: idx + 1,
      };
    }
    const obj = assertPlainObject(item);
    rejectUnexpectedFields(obj, ['imageUrl', 'altText', 'isPrimary', 'sortOrder']);
    return {
      imageUrl: validateImageUrl(obj.imageUrl, `images[${idx}].imageUrl`),
      altText: validateOptionalText(obj.altText, `images[${idx}].altText`, 200),
      isPrimary: obj.isPrimary === true,
      sortOrder:
        obj.sortOrder !== undefined
          ? validatePositiveIntField(obj.sortOrder, `images[${idx}].sortOrder`, 0, 9999)
          : idx + 1,
    };
  });
}

export interface CreateServiceInput {
  categoryId: number;
  code: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  unitLabel: string;
  basePrice: string;
  currency: string;
  baseDurationMinutes: number;
  minQuantity: string;
  maxQuantity: string | null;
  requiredStaffCount: number;
  status: CatalogServiceStatus;
  sortOrder: number;
  images: ServiceImageInput[];
}

const CREATE_SERVICE_FIELDS = [
  'categoryId',
  'code',
  'slug',
  'name',
  'shortDescription',
  'description',
  'unitLabel',
  'basePrice',
  'currency',
  'baseDurationMinutes',
  'minQuantity',
  'maxQuantity',
  'requiredStaffCount',
  'status',
  'sortOrder',
  'images',
] as const;

export function validateCreateServiceInput(body: unknown): CreateServiceInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, CREATE_SERVICE_FIELDS);

  const categoryId = validatePositiveIntField(
    obj.categoryId,
    'categoryId',
    1,
    Number.MAX_SAFE_INTEGER,
  );
  const name = validateRequiredText(obj.name, 'name', 2, 160);

  let code: string;
  if ('code' in obj && obj.code !== undefined && obj.code !== '') {
    if (typeof obj.code !== 'string') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'code must be a string.');
    }
    const upper = obj.code.trim().toUpperCase();
    if (!CODE_PATTERN.test(upper)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'code must be 2-40 uppercase alphanumeric characters, hyphens, or underscores.',
      );
    }
    code = upper;
  } else {
    code = generateCode('SVC', name);
  }

  let slug: string;
  if ('slug' in obj && obj.slug !== undefined && obj.slug !== '') {
    if (typeof obj.slug !== 'string') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'slug must be a string.');
    }
    const lower = obj.slug.trim().toLowerCase();
    if (lower.length > 150 || !SLUG_PATTERN.test(lower)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'slug must contain lowercase letters, digits, and hyphens only.',
      );
    }
    slug = lower;
  } else {
    slug = slugifyVietnamese(name).slice(0, 150);
  }

  const unitLabel =
    'unitLabel' in obj && obj.unitLabel !== undefined
      ? validateRequiredText(obj.unitLabel, 'unitLabel', 1, 40)
      : 'gói';

  const basePrice = validateDecimalNonNegative(obj.basePrice, 'basePrice');
  const baseDurationMinutes = validatePositiveIntField(
    obj.baseDurationMinutes,
    'baseDurationMinutes',
    1,
    1440,
  );

  const minQuantity =
    'minQuantity' in obj && obj.minQuantity !== undefined
      ? validateDecimalPositive(obj.minQuantity, 'minQuantity')
      : '1.00';

  let maxQuantity: string | null = null;
  if ('maxQuantity' in obj && obj.maxQuantity !== undefined && obj.maxQuantity !== null) {
    maxQuantity = validateDecimalPositive(obj.maxQuantity, 'maxQuantity');
    if (Number(maxQuantity) < Number(minQuantity)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'maxQuantity must be greater than or equal to minQuantity.',
      );
    }
  }

  const requiredStaffCount =
    'requiredStaffCount' in obj && obj.requiredStaffCount !== undefined
      ? validatePositiveIntField(obj.requiredStaffCount, 'requiredStaffCount', 1, 20)
      : 1;

  let status: CatalogServiceStatus = 'ACTIVE';
  if ('status' in obj && obj.status !== undefined) {
    if (typeof obj.status !== 'string' || !SERVICE_STATUSES.has(obj.status)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'status must be ACTIVE, HIDDEN, or INACTIVE.',
      );
    }
    status = obj.status as CatalogServiceStatus;
  }

  const sortOrder =
    'sortOrder' in obj && obj.sortOrder !== undefined
      ? validatePositiveIntField(obj.sortOrder, 'sortOrder', -99999, 99999)
      : 0;

  let currency = 'VND';
  if ('currency' in obj && obj.currency !== undefined) {
    if (typeof obj.currency !== 'string' || !/^[A-Z]{3}$/.test(obj.currency.trim().toUpperCase())) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'currency must be a 3-letter ISO code.');
    }
    currency = obj.currency.trim().toUpperCase();
  }

  const images = 'images' in obj && obj.images !== undefined ? validateImagesArray(obj.images) : [];

  return {
    categoryId,
    code,
    slug,
    name,
    shortDescription: validateOptionalText(obj.shortDescription, 'shortDescription', 500),
    description: validateOptionalText(obj.description, 'description', 10000),
    unitLabel,
    basePrice,
    currency,
    baseDurationMinutes,
    minQuantity,
    maxQuantity,
    requiredStaffCount,
    status,
    sortOrder,
    images,
  };
}

export interface UpdateServiceInput {
  categoryId?: number;
  slug?: string;
  name?: string;
  shortDescription?: string | null;
  description?: string | null;
  unitLabel?: string;
  basePrice?: string;
  baseDurationMinutes?: number;
  minQuantity?: string;
  maxQuantity?: string | null;
  requiredStaffCount?: number;
  status?: CatalogServiceStatus;
  sortOrder?: number;
  images?: ServiceImageInput[];
}

const UPDATE_SERVICE_FIELDS = [
  'categoryId',
  'slug',
  'name',
  'shortDescription',
  'description',
  'unitLabel',
  'basePrice',
  'baseDurationMinutes',
  'minQuantity',
  'maxQuantity',
  'requiredStaffCount',
  'status',
  'sortOrder',
  'images',
] as const;

export function validateUpdateServiceInput(body: unknown): UpdateServiceInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, UPDATE_SERVICE_FIELDS);

  const patch: UpdateServiceInput = {};
  let hasField = false;

  if ('categoryId' in obj && obj.categoryId !== undefined) {
    patch.categoryId = validatePositiveIntField(
      obj.categoryId,
      'categoryId',
      1,
      Number.MAX_SAFE_INTEGER,
    );
    hasField = true;
  }
  if ('name' in obj && obj.name !== undefined) {
    patch.name = validateRequiredText(obj.name, 'name', 2, 160);
    hasField = true;
  }
  if ('slug' in obj && obj.slug !== undefined) {
    if (typeof obj.slug !== 'string') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'slug must be a string.');
    }
    const lower = obj.slug.trim().toLowerCase();
    if (lower.length > 150 || !SLUG_PATTERN.test(lower)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'slug must contain lowercase letters, digits, and hyphens only.',
      );
    }
    patch.slug = lower;
    hasField = true;
  }
  if ('shortDescription' in obj && obj.shortDescription !== undefined) {
    patch.shortDescription = validateOptionalText(obj.shortDescription, 'shortDescription', 500);
    hasField = true;
  }
  if ('description' in obj && obj.description !== undefined) {
    patch.description = validateOptionalText(obj.description, 'description', 10000);
    hasField = true;
  }
  if ('unitLabel' in obj && obj.unitLabel !== undefined) {
    patch.unitLabel = validateRequiredText(obj.unitLabel, 'unitLabel', 1, 40);
    hasField = true;
  }
  if ('basePrice' in obj && obj.basePrice !== undefined) {
    patch.basePrice = validateDecimalNonNegative(obj.basePrice, 'basePrice');
    hasField = true;
  }
  if ('baseDurationMinutes' in obj && obj.baseDurationMinutes !== undefined) {
    patch.baseDurationMinutes = validatePositiveIntField(
      obj.baseDurationMinutes,
      'baseDurationMinutes',
      1,
      1440,
    );
    hasField = true;
  }
  if ('minQuantity' in obj && obj.minQuantity !== undefined) {
    patch.minQuantity = validateDecimalPositive(obj.minQuantity, 'minQuantity');
    hasField = true;
  }
  if ('maxQuantity' in obj && obj.maxQuantity !== undefined) {
    patch.maxQuantity =
      obj.maxQuantity === null ? null : validateDecimalPositive(obj.maxQuantity, 'maxQuantity');
    hasField = true;
  }
  if ('requiredStaffCount' in obj && obj.requiredStaffCount !== undefined) {
    patch.requiredStaffCount = validatePositiveIntField(
      obj.requiredStaffCount,
      'requiredStaffCount',
      1,
      20,
    );
    hasField = true;
  }
  if ('status' in obj && obj.status !== undefined) {
    if (typeof obj.status !== 'string' || !SERVICE_STATUSES.has(obj.status)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'status must be ACTIVE, HIDDEN, or INACTIVE.',
      );
    }
    patch.status = obj.status as CatalogServiceStatus;
    hasField = true;
  }
  if ('sortOrder' in obj && obj.sortOrder !== undefined) {
    patch.sortOrder = validatePositiveIntField(obj.sortOrder, 'sortOrder', -99999, 99999);
    hasField = true;
  }
  if ('images' in obj && obj.images !== undefined) {
    patch.images = validateImagesArray(obj.images);
    hasField = true;
  }

  if (!hasField) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'At least one service field must be provided for update.',
    );
  }

  return patch;
}

export interface CreatePackageInput {
  code: string;
  name: string;
  description: string | null;
  price: string;
  durationMinutes: number;
  isRequired: boolean;
  isActive: boolean;
  sortOrder: number;
}

const CREATE_PACKAGE_FIELDS = [
  'code',
  'name',
  'description',
  'price',
  'durationMinutes',
  'isRequired',
  'isActive',
  'sortOrder',
] as const;

export function validateCreatePackageInput(body: unknown): CreatePackageInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, CREATE_PACKAGE_FIELDS);

  const name = validateRequiredText(obj.name, 'name', 2, 150);
  const price = validateDecimalNonNegative(obj.price, 'price');
  const durationMinutes = validatePositiveIntField(obj.durationMinutes, 'durationMinutes', 1, 1440);

  let code: string;
  if ('code' in obj && obj.code !== undefined && obj.code !== '') {
    if (typeof obj.code !== 'string') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'code must be a string.');
    }
    const upper = obj.code.trim().toUpperCase();
    if (!CODE_PATTERN.test(upper)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'code must be 2-40 uppercase alphanumeric characters, hyphens, or underscores.',
      );
    }
    code = upper;
  } else {
    code = generateCode('PKG', name);
  }

  if ('isActive' in obj && obj.isActive !== undefined && typeof obj.isActive !== 'boolean') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'isActive must be a boolean.');
  }
  if ('isRequired' in obj && obj.isRequired !== undefined && typeof obj.isRequired !== 'boolean') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'isRequired must be a boolean.');
  }

  return {
    code,
    name,
    description: validateOptionalText(obj.description, 'description', 500),
    price,
    durationMinutes,
    isRequired: obj.isRequired === true,
    isActive: obj.isActive !== false,
    sortOrder:
      'sortOrder' in obj && obj.sortOrder !== undefined
        ? validatePositiveIntField(obj.sortOrder, 'sortOrder', -99999, 99999)
        : 0,
  };
}

export interface UpdatePackageInput {
  name?: string;
  description?: string | null;
  price?: string;
  durationMinutes?: number;
  isRequired?: boolean;
  isActive?: boolean;
  sortOrder?: number;
}

const UPDATE_PACKAGE_FIELDS = [
  'name',
  'description',
  'price',
  'durationMinutes',
  'isRequired',
  'isActive',
  'sortOrder',
] as const;

export function validateUpdatePackageInput(body: unknown): UpdatePackageInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, UPDATE_PACKAGE_FIELDS);

  const patch: UpdatePackageInput = {};
  let hasField = false;

  if ('name' in obj && obj.name !== undefined) {
    patch.name = validateRequiredText(obj.name, 'name', 2, 150);
    hasField = true;
  }
  if ('description' in obj && obj.description !== undefined) {
    patch.description = validateOptionalText(obj.description, 'description', 500);
    hasField = true;
  }
  if ('price' in obj && obj.price !== undefined) {
    patch.price = validateDecimalNonNegative(obj.price, 'price');
    hasField = true;
  }
  if ('durationMinutes' in obj && obj.durationMinutes !== undefined) {
    patch.durationMinutes = validatePositiveIntField(
      obj.durationMinutes,
      'durationMinutes',
      1,
      1440,
    );
    hasField = true;
  }
  if ('isRequired' in obj && obj.isRequired !== undefined) {
    if (typeof obj.isRequired !== 'boolean') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'isRequired must be a boolean.');
    }
    patch.isRequired = obj.isRequired;
    hasField = true;
  }
  if ('isActive' in obj && obj.isActive !== undefined) {
    if (typeof obj.isActive !== 'boolean') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'isActive must be a boolean.');
    }
    patch.isActive = obj.isActive;
    hasField = true;
  }
  if ('sortOrder' in obj && obj.sortOrder !== undefined) {
    patch.sortOrder = validatePositiveIntField(obj.sortOrder, 'sortOrder', -99999, 99999);
    hasField = true;
  }

  if (!hasField) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'At least one package field must be provided for update.',
    );
  }

  return patch;
}

export interface CreateOptionInput {
  code: string;
  name: string;
  description: string | null;
  optionType: Exclude<CatalogOptionType, 'PACKAGE_TIER'>;
  price: string;
  durationMinutes: number;
  isRequired: boolean;
  isActive: boolean;
  sortOrder: number;
}

const CREATE_OPTION_FIELDS = [
  'code',
  'name',
  'description',
  'optionType',
  'price',
  'durationMinutes',
  'isRequired',
  'isActive',
  'sortOrder',
] as const;

export function validateCreateOptionInput(body: unknown): CreateOptionInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, CREATE_OPTION_FIELDS);

  const name = validateRequiredText(obj.name, 'name', 2, 150);
  const price = validateDecimalNonNegative(obj.price ?? 0, 'price');
  const durationMinutes =
    'durationMinutes' in obj && obj.durationMinutes !== undefined
      ? validatePositiveIntField(obj.durationMinutes, 'durationMinutes', 0, 1440)
      : 0;

  let optionType: Exclude<CatalogOptionType, 'PACKAGE_TIER'> = 'ADDON';
  if ('optionType' in obj && obj.optionType !== undefined) {
    if (typeof obj.optionType !== 'string' || !NON_PACKAGE_OPTION_TYPES.has(obj.optionType)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'optionType must be ADDON or PROPERTY_SIZE.');
    }
    optionType = obj.optionType as Exclude<CatalogOptionType, 'PACKAGE_TIER'>;
  }

  let code: string;
  if ('code' in obj && obj.code !== undefined && obj.code !== '') {
    if (typeof obj.code !== 'string') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'code must be a string.');
    }
    const upper = obj.code.trim().toUpperCase();
    if (!CODE_PATTERN.test(upper)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'code must be 2-40 uppercase alphanumeric characters, hyphens, or underscores.',
      );
    }
    code = upper;
  } else {
    code = generateCode('OPT', name);
  }

  if ('isActive' in obj && obj.isActive !== undefined && typeof obj.isActive !== 'boolean') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'isActive must be a boolean.');
  }
  if ('isRequired' in obj && obj.isRequired !== undefined && typeof obj.isRequired !== 'boolean') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'isRequired must be a boolean.');
  }

  return {
    code,
    name,
    description: validateOptionalText(obj.description, 'description', 500),
    optionType,
    price,
    durationMinutes,
    isRequired: obj.isRequired === true,
    isActive: obj.isActive !== false,
    sortOrder:
      'sortOrder' in obj && obj.sortOrder !== undefined
        ? validatePositiveIntField(obj.sortOrder, 'sortOrder', -99999, 99999)
        : 0,
  };
}

export interface UpdateOptionInput {
  name?: string;
  description?: string | null;
  optionType?: Exclude<CatalogOptionType, 'PACKAGE_TIER'>;
  price?: string;
  durationMinutes?: number;
  isRequired?: boolean;
  isActive?: boolean;
  sortOrder?: number;
}

const UPDATE_OPTION_FIELDS = [
  'name',
  'description',
  'optionType',
  'price',
  'durationMinutes',
  'isRequired',
  'isActive',
  'sortOrder',
] as const;

export function validateUpdateOptionInput(body: unknown): UpdateOptionInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, UPDATE_OPTION_FIELDS);

  const patch: UpdateOptionInput = {};
  let hasField = false;

  if ('name' in obj && obj.name !== undefined) {
    patch.name = validateRequiredText(obj.name, 'name', 2, 150);
    hasField = true;
  }
  if ('description' in obj && obj.description !== undefined) {
    patch.description = validateOptionalText(obj.description, 'description', 500);
    hasField = true;
  }
  if ('optionType' in obj && obj.optionType !== undefined) {
    if (typeof obj.optionType !== 'string' || !NON_PACKAGE_OPTION_TYPES.has(obj.optionType)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'optionType must be ADDON or PROPERTY_SIZE.');
    }
    patch.optionType = obj.optionType as Exclude<CatalogOptionType, 'PACKAGE_TIER'>;
    hasField = true;
  }
  if ('price' in obj && obj.price !== undefined) {
    patch.price = validateDecimalNonNegative(obj.price, 'price');
    hasField = true;
  }
  if ('durationMinutes' in obj && obj.durationMinutes !== undefined) {
    patch.durationMinutes = validatePositiveIntField(
      obj.durationMinutes,
      'durationMinutes',
      0,
      1440,
    );
    hasField = true;
  }
  if ('isRequired' in obj && obj.isRequired !== undefined) {
    if (typeof obj.isRequired !== 'boolean') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'isRequired must be a boolean.');
    }
    patch.isRequired = obj.isRequired;
    hasField = true;
  }
  if ('isActive' in obj && obj.isActive !== undefined) {
    if (typeof obj.isActive !== 'boolean') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'isActive must be a boolean.');
    }
    patch.isActive = obj.isActive;
    hasField = true;
  }
  if ('sortOrder' in obj && obj.sortOrder !== undefined) {
    patch.sortOrder = validatePositiveIntField(obj.sortOrder, 'sortOrder', -99999, 99999);
    hasField = true;
  }

  if (!hasField) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'At least one option field must be provided for update.',
    );
  }

  return patch;
}
