import type {
  ProductCategoryStatus,
  ProductStatus,
  ProductVariantStatus,
} from '@cleanhome/contracts';
import { AppHttpError } from '@cleanhome/shared';

const CATEGORY_STATUSES: ReadonlySet<string> = new Set<ProductCategoryStatus>([
  'ACTIVE',
  'HIDDEN',
  'ARCHIVED',
]);

const PRODUCT_STATUSES: ReadonlySet<string> = new Set<ProductStatus>([
  'ACTIVE',
  'INACTIVE',
  'ARCHIVED',
]);

const VARIANT_STATUSES: ReadonlySet<string> = new Set<ProductVariantStatus>(['ACTIVE', 'INACTIVE']);

const CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{1,39}$/;
const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._-]{1,63}$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DECIMAL_PATTERN = /^\d{1,13}(?:\.\d{1,2})?$/;
const ATTR_KEY_PATTERN = /^[a-z0-9][a-z0-9_.-]{0,59}$/;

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

function validateIntField(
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

function validateSku(raw: unknown, fieldName = 'sku'): string {
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} is required.`);
  }
  const upper = raw.trim().toUpperCase();
  if (!SKU_PATTERN.test(upper)) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be 2-64 uppercase letters, digits, dots, hyphens, or underscores.`,
    );
  }
  return upper;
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

// -----------------------------------------------------------------------------
// Categories
// -----------------------------------------------------------------------------

export interface ListProductCategoriesQuery {
  parentId?: number | null;
  search?: string;
  status?: ProductCategoryStatus;
  includeInactive: boolean;
  tree: boolean;
}

export function validateListCategoriesQuery(
  query: Record<string, unknown>,
  isAdmin: boolean,
): ListProductCategoriesQuery {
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

  let status: ProductCategoryStatus | undefined;
  if (typeof query.status === 'string' && query.status.trim().length > 0) {
    const upper = query.status.trim().toUpperCase();
    if (!CATEGORY_STATUSES.has(upper)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid category status filter.');
    }
    status = isAdmin ? (upper as ProductCategoryStatus) : 'ACTIVE';
  }

  const search =
    typeof query.search === 'string' && query.search.trim().length > 0
      ? query.search.trim().slice(0, 120)
      : undefined;

  return { parentId, search, status, includeInactive, tree };
}

export interface CreateProductCategoryInput {
  parentId: number | null;
  code: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  status: ProductCategoryStatus;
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

export function validateCreateCategoryInput(body: unknown): CreateProductCategoryInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, CREATE_CATEGORY_FIELDS);

  const name = validateRequiredText(obj.name, 'name', 2, 120);

  let parentId: number | null = null;
  if ('parentId' in obj && obj.parentId !== undefined && obj.parentId !== null) {
    parentId = validateIntField(obj.parentId, 'parentId', 1, Number.MAX_SAFE_INTEGER);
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
    code = generateCode('PCAT', name);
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
    sortOrder = validateIntField(obj.sortOrder, 'sortOrder', -99999, 99999);
  }

  let status: ProductCategoryStatus = 'ACTIVE';
  if ('status' in obj && obj.status !== undefined) {
    if (typeof obj.status !== 'string' || !CATEGORY_STATUSES.has(obj.status)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'status must be ACTIVE, HIDDEN, or ARCHIVED.',
      );
    }
    status = obj.status as ProductCategoryStatus;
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

export interface UpdateProductCategoryInput {
  parentId?: number | null;
  slug?: string;
  name?: string;
  description?: string | null;
  imageUrl?: string | null;
  sortOrder?: number;
  status?: ProductCategoryStatus;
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

export function validateUpdateCategoryInput(body: unknown): UpdateProductCategoryInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, UPDATE_CATEGORY_FIELDS);

  const patch: UpdateProductCategoryInput = {};
  let hasField = false;

  if ('parentId' in obj && obj.parentId !== undefined) {
    patch.parentId =
      obj.parentId === null
        ? null
        : validateIntField(obj.parentId, 'parentId', 1, Number.MAX_SAFE_INTEGER);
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
    patch.sortOrder = validateIntField(obj.sortOrder, 'sortOrder', -99999, 99999);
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
    patch.status = obj.status as ProductCategoryStatus;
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

// -----------------------------------------------------------------------------
// Attributes & Images
// -----------------------------------------------------------------------------

export interface ProductAttributeInput {
  attributeKey: string;
  attributeLabel: string;
  attributeValue: string;
  sortOrder: number;
}

export interface ProductImageInput {
  imageUrl: string;
  altText: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

function validateAttributesArray(raw: unknown): ProductAttributeInput[] {
  if (!Array.isArray(raw)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'attributes must be an array.');
  }
  if (raw.length > 30) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'At most 30 attributes are allowed.');
  }
  return raw.map((item, idx) => {
    const obj = assertPlainObject(item);
    rejectUnexpectedFields(obj, ['attributeKey', 'attributeLabel', 'attributeValue', 'sortOrder']);
    if (typeof obj.attributeKey !== 'string') {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        `attributes[${idx}].attributeKey is required.`,
      );
    }
    const key = obj.attributeKey.trim().toLowerCase();
    if (!ATTR_KEY_PATTERN.test(key)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        `attributes[${idx}].attributeKey must match lowercase letters, digits, _, ., or -.`,
      );
    }
    return {
      attributeKey: key,
      attributeLabel: validateRequiredText(
        obj.attributeLabel,
        `attributes[${idx}].attributeLabel`,
        1,
        100,
      ),
      attributeValue: validateRequiredText(
        obj.attributeValue,
        `attributes[${idx}].attributeValue`,
        1,
        255,
      ),
      sortOrder:
        obj.sortOrder !== undefined
          ? validateIntField(obj.sortOrder, `attributes[${idx}].sortOrder`, 0, 9999)
          : idx + 1,
    };
  });
}

function validateImagesArray(raw: unknown): ProductImageInput[] {
  if (!Array.isArray(raw)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'images must be an array.');
  }
  if (raw.length > 20) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'At most 20 images are allowed.');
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
          ? validateIntField(obj.sortOrder, `images[${idx}].sortOrder`, 0, 9999)
          : idx + 1,
    };
  });
}

// -----------------------------------------------------------------------------
// Products
// -----------------------------------------------------------------------------

export interface ListProductsQuery {
  page: number;
  limit: number;
  categoryId?: number;
  brand?: string;
  search?: string;
  status?: ProductStatus;
  includeInactive: boolean;
}

export function validateListProductsQuery(
  query: Record<string, unknown>,
  isAdmin: boolean,
): ListProductsQuery {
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

  const brand =
    typeof query.brand === 'string' && query.brand.trim().length > 0
      ? query.brand.trim().slice(0, 100)
      : undefined;

  const search =
    typeof query.search === 'string' && query.search.trim().length > 0
      ? query.search.trim().slice(0, 200)
      : undefined;

  let status: ProductStatus | undefined;
  if (typeof query.status === 'string' && query.status.trim().length > 0) {
    const upper = query.status.trim().toUpperCase();
    if (!PRODUCT_STATUSES.has(upper)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid product status filter.');
    }
    status = isAdmin ? (upper as ProductStatus) : 'ACTIVE';
  }

  const includeInactive = isAdmin && parseBooleanQuery(query.includeInactive);

  return { page, limit, categoryId, brand, search, status, includeInactive };
}

export interface CreateProductInput {
  categoryId: number;
  sku: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  brand: string | null;
  unitLabel: string;
  basePrice: string;
  compareAtPrice: string | null;
  currency: string;
  status: ProductStatus;
  attributes: ProductAttributeInput[];
  images: ProductImageInput[];
}

const CREATE_PRODUCT_FIELDS = [
  'categoryId',
  'sku',
  'slug',
  'name',
  'shortDescription',
  'description',
  'brand',
  'unitLabel',
  'basePrice',
  'compareAtPrice',
  'currency',
  'status',
  'attributes',
  'images',
] as const;

export function validateCreateProductInput(body: unknown): CreateProductInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, CREATE_PRODUCT_FIELDS);

  const categoryId = validateIntField(obj.categoryId, 'categoryId', 1, Number.MAX_SAFE_INTEGER);
  const name = validateRequiredText(obj.name, 'name', 2, 200);
  const sku =
    'sku' in obj && obj.sku !== undefined && obj.sku !== ''
      ? validateSku(obj.sku, 'sku')
      : generateCode('PRD', name);

  let slug: string;
  if ('slug' in obj && obj.slug !== undefined && obj.slug !== '') {
    if (typeof obj.slug !== 'string') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'slug must be a string.');
    }
    const lower = obj.slug.trim().toLowerCase();
    if (lower.length > 160 || !SLUG_PATTERN.test(lower)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'slug must contain lowercase letters, digits, and hyphens only.',
      );
    }
    slug = lower;
  } else {
    slug = slugifyVietnamese(name).slice(0, 160);
  }

  const unitLabel =
    'unitLabel' in obj && obj.unitLabel !== undefined
      ? validateRequiredText(obj.unitLabel, 'unitLabel', 1, 40)
      : 'chai';

  const basePrice = validateDecimalNonNegative(obj.basePrice, 'basePrice');

  let compareAtPrice: string | null = null;
  if ('compareAtPrice' in obj && obj.compareAtPrice !== undefined && obj.compareAtPrice !== null) {
    compareAtPrice = validateDecimalNonNegative(obj.compareAtPrice, 'compareAtPrice');
    if (Number(compareAtPrice) < Number(basePrice)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'compareAtPrice must be greater than or equal to basePrice.',
      );
    }
  }

  let currency = 'VND';
  if ('currency' in obj && obj.currency !== undefined) {
    if (typeof obj.currency !== 'string' || !/^[A-Z]{3}$/.test(obj.currency.trim().toUpperCase())) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'currency must be a 3-letter ISO code.');
    }
    currency = obj.currency.trim().toUpperCase();
  }

  let status: ProductStatus = 'ACTIVE';
  if ('status' in obj && obj.status !== undefined) {
    if (typeof obj.status !== 'string' || !PRODUCT_STATUSES.has(obj.status)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'status must be ACTIVE, INACTIVE, or ARCHIVED.',
      );
    }
    status = obj.status as ProductStatus;
  }

  return {
    categoryId,
    sku,
    slug,
    name,
    shortDescription: validateOptionalText(obj.shortDescription, 'shortDescription', 500),
    description: validateOptionalText(obj.description, 'description', 10000),
    brand: validateOptionalText(obj.brand, 'brand', 100),
    unitLabel,
    basePrice,
    compareAtPrice,
    currency,
    status,
    attributes:
      'attributes' in obj && obj.attributes !== undefined
        ? validateAttributesArray(obj.attributes)
        : [],
    images: 'images' in obj && obj.images !== undefined ? validateImagesArray(obj.images) : [],
  };
}

export interface UpdateProductInput {
  categoryId?: number;
  sku?: string;
  slug?: string;
  name?: string;
  shortDescription?: string | null;
  description?: string | null;
  brand?: string | null;
  unitLabel?: string;
  basePrice?: string;
  compareAtPrice?: string | null;
  status?: ProductStatus;
  attributes?: ProductAttributeInput[];
  images?: ProductImageInput[];
  priceChangeReason?: string | null;
}

const UPDATE_PRODUCT_FIELDS = [
  'categoryId',
  'sku',
  'slug',
  'name',
  'shortDescription',
  'description',
  'brand',
  'unitLabel',
  'basePrice',
  'compareAtPrice',
  'status',
  'attributes',
  'images',
  'priceChangeReason',
] as const;

export function validateUpdateProductInput(body: unknown): UpdateProductInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, UPDATE_PRODUCT_FIELDS);

  const patch: UpdateProductInput = {};
  let hasField = false;

  if ('categoryId' in obj && obj.categoryId !== undefined) {
    patch.categoryId = validateIntField(obj.categoryId, 'categoryId', 1, Number.MAX_SAFE_INTEGER);
    hasField = true;
  }
  if ('sku' in obj && obj.sku !== undefined) {
    patch.sku = validateSku(obj.sku, 'sku');
    hasField = true;
  }
  if ('name' in obj && obj.name !== undefined) {
    patch.name = validateRequiredText(obj.name, 'name', 2, 200);
    hasField = true;
  }
  if ('slug' in obj && obj.slug !== undefined) {
    if (typeof obj.slug !== 'string') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'slug must be a string.');
    }
    const lower = obj.slug.trim().toLowerCase();
    if (lower.length > 160 || !SLUG_PATTERN.test(lower)) {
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
  if ('brand' in obj && obj.brand !== undefined) {
    patch.brand = validateOptionalText(obj.brand, 'brand', 100);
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
  if ('compareAtPrice' in obj && obj.compareAtPrice !== undefined) {
    patch.compareAtPrice =
      obj.compareAtPrice === null
        ? null
        : validateDecimalNonNegative(obj.compareAtPrice, 'compareAtPrice');
    hasField = true;
  }
  if ('status' in obj && obj.status !== undefined) {
    if (typeof obj.status !== 'string' || !PRODUCT_STATUSES.has(obj.status)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'status must be ACTIVE, INACTIVE, or ARCHIVED.',
      );
    }
    patch.status = obj.status as ProductStatus;
    hasField = true;
  }
  if ('attributes' in obj && obj.attributes !== undefined) {
    patch.attributes = validateAttributesArray(obj.attributes);
    hasField = true;
  }
  if ('images' in obj && obj.images !== undefined) {
    patch.images = validateImagesArray(obj.images);
    hasField = true;
  }
  if ('priceChangeReason' in obj && obj.priceChangeReason !== undefined) {
    patch.priceChangeReason = validateOptionalText(obj.priceChangeReason, 'priceChangeReason', 200);
  }

  if (!hasField) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'At least one product field must be provided for update.',
    );
  }

  return patch;
}

// -----------------------------------------------------------------------------
// Variants
// -----------------------------------------------------------------------------

export interface CreateVariantInput {
  sku: string;
  variantName: string;
  price: string;
  compareAtPrice: string | null;
  weightGrams: number | null;
  isDefault: boolean;
  status: ProductVariantStatus;
  sortOrder: number;
  attributes: ProductAttributeInput[];
  images: ProductImageInput[];
}

const CREATE_VARIANT_FIELDS = [
  'sku',
  'variantName',
  'price',
  'compareAtPrice',
  'weightGrams',
  'isDefault',
  'status',
  'sortOrder',
  'attributes',
  'images',
] as const;

export function validateCreateVariantInput(body: unknown): CreateVariantInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, CREATE_VARIANT_FIELDS);

  const variantName = validateRequiredText(obj.variantName, 'variantName', 1, 150);
  const sku =
    'sku' in obj && obj.sku !== undefined && obj.sku !== ''
      ? validateSku(obj.sku, 'sku')
      : generateCode('VAR', variantName);
  const price = validateDecimalNonNegative(obj.price, 'price');

  let compareAtPrice: string | null = null;
  if ('compareAtPrice' in obj && obj.compareAtPrice !== undefined && obj.compareAtPrice !== null) {
    compareAtPrice = validateDecimalNonNegative(obj.compareAtPrice, 'compareAtPrice');
    if (Number(compareAtPrice) < Number(price)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'compareAtPrice must be greater than or equal to price.',
      );
    }
  }

  let weightGrams: number | null = null;
  if ('weightGrams' in obj && obj.weightGrams !== undefined && obj.weightGrams !== null) {
    weightGrams = validateIntField(obj.weightGrams, 'weightGrams', 0, 10000000);
  }

  if ('isDefault' in obj && obj.isDefault !== undefined && typeof obj.isDefault !== 'boolean') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'isDefault must be a boolean.');
  }

  let status: ProductVariantStatus = 'ACTIVE';
  if ('status' in obj && obj.status !== undefined) {
    if (typeof obj.status !== 'string' || !VARIANT_STATUSES.has(obj.status)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'status must be ACTIVE or INACTIVE.');
    }
    status = obj.status as ProductVariantStatus;
  }

  const sortOrder =
    'sortOrder' in obj && obj.sortOrder !== undefined
      ? validateIntField(obj.sortOrder, 'sortOrder', -99999, 99999)
      : 0;

  return {
    sku,
    variantName,
    price,
    compareAtPrice,
    weightGrams,
    isDefault: obj.isDefault === true,
    status,
    sortOrder,
    attributes:
      'attributes' in obj && obj.attributes !== undefined
        ? validateAttributesArray(obj.attributes)
        : [],
    images: 'images' in obj && obj.images !== undefined ? validateImagesArray(obj.images) : [],
  };
}

export interface UpdateVariantInput {
  sku?: string;
  variantName?: string;
  price?: string;
  compareAtPrice?: string | null;
  weightGrams?: number | null;
  isDefault?: boolean;
  status?: ProductVariantStatus;
  sortOrder?: number;
  attributes?: ProductAttributeInput[];
  images?: ProductImageInput[];
  priceChangeReason?: string | null;
}

const UPDATE_VARIANT_FIELDS = [
  'sku',
  'variantName',
  'price',
  'compareAtPrice',
  'weightGrams',
  'isDefault',
  'status',
  'sortOrder',
  'attributes',
  'images',
  'priceChangeReason',
] as const;

export function validateUpdateVariantInput(body: unknown): UpdateVariantInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, UPDATE_VARIANT_FIELDS);

  const patch: UpdateVariantInput = {};
  let hasField = false;

  if ('sku' in obj && obj.sku !== undefined) {
    patch.sku = validateSku(obj.sku, 'sku');
    hasField = true;
  }
  if ('variantName' in obj && obj.variantName !== undefined) {
    patch.variantName = validateRequiredText(obj.variantName, 'variantName', 1, 150);
    hasField = true;
  }
  if ('price' in obj && obj.price !== undefined) {
    patch.price = validateDecimalNonNegative(obj.price, 'price');
    hasField = true;
  }
  if ('compareAtPrice' in obj && obj.compareAtPrice !== undefined) {
    patch.compareAtPrice =
      obj.compareAtPrice === null
        ? null
        : validateDecimalNonNegative(obj.compareAtPrice, 'compareAtPrice');
    hasField = true;
  }
  if ('weightGrams' in obj && obj.weightGrams !== undefined) {
    patch.weightGrams =
      obj.weightGrams === null
        ? null
        : validateIntField(obj.weightGrams, 'weightGrams', 0, 10000000);
    hasField = true;
  }
  if ('isDefault' in obj && obj.isDefault !== undefined) {
    if (typeof obj.isDefault !== 'boolean') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'isDefault must be a boolean.');
    }
    patch.isDefault = obj.isDefault;
    hasField = true;
  }
  if ('status' in obj && obj.status !== undefined) {
    if (typeof obj.status !== 'string' || !VARIANT_STATUSES.has(obj.status)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'status must be ACTIVE or INACTIVE.');
    }
    patch.status = obj.status as ProductVariantStatus;
    hasField = true;
  }
  if ('sortOrder' in obj && obj.sortOrder !== undefined) {
    patch.sortOrder = validateIntField(obj.sortOrder, 'sortOrder', -99999, 99999);
    hasField = true;
  }
  if ('attributes' in obj && obj.attributes !== undefined) {
    patch.attributes = validateAttributesArray(obj.attributes);
    hasField = true;
  }
  if ('images' in obj && obj.images !== undefined) {
    patch.images = validateImagesArray(obj.images);
    hasField = true;
  }
  if ('priceChangeReason' in obj && obj.priceChangeReason !== undefined) {
    patch.priceChangeReason = validateOptionalText(obj.priceChangeReason, 'priceChangeReason', 200);
  }

  if (!hasField) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'At least one variant field must be provided for update.',
    );
  }

  return patch;
}
