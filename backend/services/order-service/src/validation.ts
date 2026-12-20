import type {
  PaymentMethodCode,
  ProductOrderStatus,
  ServiceOrderStatus,
} from '@cleanhome/contracts';
import { AppHttpError } from '@cleanhome/shared';

const PAYMENT_METHODS: ReadonlySet<string> = new Set<PaymentMethodCode>([
  'CASH',
  'BANK_TRANSFER',
  'VNPAY',
]);

const SERVICE_ORDER_STATUSES: ReadonlySet<string> = new Set<ServiceOrderStatus>([
  'PENDING',
  'CONFIRMED',
  'ASSIGNED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
]);

const PRODUCT_ORDER_STATUSES: ReadonlySet<string> = new Set<ProductOrderStatus>([
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]);

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_SLOT_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(?:\s*-\s*([01]\d|2[0-3]):([0-5]\d))?$/;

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

function validatePositiveInt(raw: unknown, fieldName: string): number {
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw <= 0 || !Number.isSafeInteger(raw)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} must be a positive integer.`);
  }
  return raw;
}

function validateOptionalNote(raw: unknown, fieldName: string, maxLength = 500): string | null {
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

export function validateIdempotencyKey(raw: unknown): string {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'Idempotency-Key header is required.');
  }
  const trimmed = raw.trim();
  if (trimmed.length > 64 || !/^[A-Za-z0-9._:-]+$/.test(trimmed)) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'Idempotency-Key must be 1-64 alphanumeric, dot, underscore, colon, or hyphen characters.',
    );
  }
  return trimmed;
}

export interface CreateServiceOrderInput {
  serviceId: number;
  packageId: number | null;
  optionIds: number[];
  addressId: number;
  quantity: number;
  scheduledStartAt: Date;
  paymentMethod: PaymentMethodCode;
  customerNote: string | null;
}

const CREATE_SERVICE_ORDER_FIELDS = [
  'serviceId',
  'packageId',
  'optionIds',
  'addressId',
  'quantity',
  'scheduledDate',
  'timeSlot',
  'scheduledStartAt',
  'paymentMethod',
  'customerNote',
] as const;

export function validateCreateServiceOrderInput(body: unknown): CreateServiceOrderInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, CREATE_SERVICE_ORDER_FIELDS);

  const serviceId = validatePositiveInt(obj.serviceId, 'serviceId');
  const addressId = validatePositiveInt(obj.addressId, 'addressId');

  let packageId: number | null = null;
  if ('packageId' in obj && obj.packageId !== undefined && obj.packageId !== null) {
    packageId = validatePositiveInt(obj.packageId, 'packageId');
  }

  let optionIds: number[] = [];
  if ('optionIds' in obj && obj.optionIds !== undefined) {
    if (!Array.isArray(obj.optionIds)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'optionIds must be an array.');
    }
    const seen = new Set<number>();
    optionIds = obj.optionIds.map((val, idx) => {
      const id = validatePositiveInt(val, `optionIds[${idx}]`);
      if (seen.has(id)) {
        throw new AppHttpError(400, 'VALIDATION_ERROR', 'Duplicate optionIds are not allowed.');
      }
      seen.add(id);
      return id;
    });
  }

  let quantity = 1;
  if ('quantity' in obj && obj.quantity !== undefined) {
    if (typeof obj.quantity !== 'number' || !Number.isFinite(obj.quantity) || obj.quantity <= 0) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'quantity must be a positive number.');
    }
    quantity = Number(obj.quantity.toFixed(2));
  }

  let scheduledStartAt: Date;
  if ('scheduledStartAt' in obj && obj.scheduledStartAt !== undefined) {
    if (typeof obj.scheduledStartAt !== 'string') {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'scheduledStartAt must be an ISO string.');
    }
    const parsed = new Date(obj.scheduledStartAt);
    if (Number.isNaN(parsed.getTime())) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'scheduledStartAt is not a valid date.');
    }
    scheduledStartAt = parsed;
  } else {
    if (typeof obj.scheduledDate !== 'string' || !DATE_PATTERN.test(obj.scheduledDate.trim())) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'scheduledDate (YYYY-MM-DD) is required when scheduledStartAt is not provided.',
      );
    }
    const dateMatch = DATE_PATTERN.exec(obj.scheduledDate.trim())!;
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);

    if (typeof obj.timeSlot !== 'string' || !TIME_SLOT_PATTERN.test(obj.timeSlot.trim())) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'timeSlot must be in HH:mm or HH:mm-HH:mm format.',
      );
    }
    const timeMatch = TIME_SLOT_PATTERN.exec(obj.timeSlot.trim())!;
    const hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2]);

    scheduledStartAt = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0));
    if (
      scheduledStartAt.getUTCFullYear() !== year ||
      scheduledStartAt.getUTCMonth() + 1 !== month ||
      scheduledStartAt.getUTCDate() !== day
    ) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'scheduledDate is not a valid calendar date.',
      );
    }
  }

  if (scheduledStartAt.getTime() <= Date.now() - 60_000) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'Scheduled service time must be in the future.',
    );
  }

  let paymentMethod: PaymentMethodCode = 'CASH';
  if ('paymentMethod' in obj && obj.paymentMethod !== undefined) {
    if (typeof obj.paymentMethod !== 'string' || !PAYMENT_METHODS.has(obj.paymentMethod)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'paymentMethod must be CASH, BANK_TRANSFER, or VNPAY.',
      );
    }
    paymentMethod = obj.paymentMethod as PaymentMethodCode;
  }

  return {
    serviceId,
    packageId,
    optionIds,
    addressId,
    quantity,
    scheduledStartAt,
    paymentMethod,
    customerNote: validateOptionalNote(obj.customerNote, 'customerNote', 1000),
  };
}

export interface ProductOrderItemInput {
  productId: number;
  variantId: number | null;
  quantity: number;
}

export interface CreateProductOrderInput {
  items: ProductOrderItemInput[];
  addressId: number;
  paymentMethod: PaymentMethodCode;
  customerNote: string | null;
}

const CREATE_PRODUCT_ORDER_FIELDS = [
  'items',
  'addressId',
  'paymentMethod',
  'customerNote',
] as const;

export function validateCreateProductOrderInput(body: unknown): CreateProductOrderInput {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, CREATE_PRODUCT_ORDER_FIELDS);

  const addressId = validatePositiveInt(obj.addressId, 'addressId');

  if (!Array.isArray(obj.items) || obj.items.length === 0) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'items must be a non-empty array.');
  }
  if (obj.items.length > 50) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'At most 50 items are allowed per order.');
  }

  const items: ProductOrderItemInput[] = obj.items.map((item, idx) => {
    const itemObj = assertPlainObject(item);
    rejectUnexpectedFields(itemObj, ['productId', 'variantId', 'quantity']);
    const productId = validatePositiveInt(itemObj.productId, `items[${idx}].productId`);
    const variantId =
      'variantId' in itemObj && itemObj.variantId !== undefined && itemObj.variantId !== null
        ? validatePositiveInt(itemObj.variantId, `items[${idx}].variantId`)
        : null;
    const quantity = validatePositiveInt(itemObj.quantity, `items[${idx}].quantity`);
    return { productId, variantId, quantity };
  });

  let paymentMethod: PaymentMethodCode = 'CASH';
  if ('paymentMethod' in obj && obj.paymentMethod !== undefined) {
    if (typeof obj.paymentMethod !== 'string' || !PAYMENT_METHODS.has(obj.paymentMethod)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        'paymentMethod must be CASH, BANK_TRANSFER, or VNPAY.',
      );
    }
    paymentMethod = obj.paymentMethod as PaymentMethodCode;
  }

  return {
    items,
    addressId,
    paymentMethod,
    customerNote: validateOptionalNote(obj.customerNote, 'customerNote', 1000),
  };
}

export interface ListOrdersQuery<TStatus extends string> {
  page: number;
  limit: number;
  status?: TStatus;
  sortOrder: 'ASC' | 'DESC';
}

export function validateListServiceOrdersQuery(
  query: Record<string, unknown>,
): ListOrdersQuery<ServiceOrderStatus> {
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
  let status: ServiceOrderStatus | undefined;
  if (typeof query.status === 'string' && query.status.trim().length > 0) {
    const upper = query.status.trim().toUpperCase();
    if (!SERVICE_ORDER_STATUSES.has(upper)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid service order status filter.');
    }
    status = upper as ServiceOrderStatus;
  }
  const sortOrder: 'ASC' | 'DESC' =
    typeof query.sortOrder === 'string' && query.sortOrder.trim().toUpperCase() === 'ASC'
      ? 'ASC'
      : 'DESC';
  return { page, limit, status, sortOrder };
}

export function validateListProductOrdersQuery(
  query: Record<string, unknown>,
): ListOrdersQuery<ProductOrderStatus> {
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
  let status: ProductOrderStatus | undefined;
  if (typeof query.status === 'string' && query.status.trim().length > 0) {
    const upper = query.status.trim().toUpperCase();
    if (!PRODUCT_ORDER_STATUSES.has(upper)) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid product order status filter.');
    }
    status = upper as ProductOrderStatus;
  }
  const sortOrder: 'ASC' | 'DESC' =
    typeof query.sortOrder === 'string' && query.sortOrder.trim().toUpperCase() === 'ASC'
      ? 'ASC'
      : 'DESC';
  return { page, limit, status, sortOrder };
}

export function validateCancelOrderInput(body: unknown): { reason: string | null } {
  if (body === undefined || body === null) {
    return { reason: null };
  }
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['reason']);
  return { reason: validateOptionalNote(obj.reason, 'reason', 500) };
}

export function validateUpdateServiceOrderStatusInput(body: unknown): {
  status: ServiceOrderStatus;
  reason: string | null;
} {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['status', 'reason']);
  if (
    typeof obj.status !== 'string' ||
    !SERVICE_ORDER_STATUSES.has(obj.status.trim().toUpperCase())
  ) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid service order target status.');
  }
  return {
    status: obj.status.trim().toUpperCase() as ServiceOrderStatus,
    reason: validateOptionalNote(obj.reason, 'reason', 500),
  };
}

export function validateUpdateProductOrderStatusInput(body: unknown): {
  status: ProductOrderStatus;
  reason: string | null;
} {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['status', 'reason']);
  if (
    typeof obj.status !== 'string' ||
    !PRODUCT_ORDER_STATUSES.has(obj.status.trim().toUpperCase())
  ) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid product order target status.');
  }
  return {
    status: obj.status.trim().toUpperCase() as ProductOrderStatus,
    reason: validateOptionalNote(obj.reason, 'reason', 500),
  };
}
