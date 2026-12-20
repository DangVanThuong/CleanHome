import { AppHttpError } from '@cleanhome/shared';

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._-]{1,63}$/;
const REASON_CODES = new Set(['CYCLE_COUNT', 'DAMAGED', 'EXPIRED', 'INITIAL_LOAD', 'CORRECTION']);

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

export function parsePositiveId(raw: unknown, paramName = 'id'): number {
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      `Parameter "${paramName}" must be a positive integer.`,
    );
  }
  return Number(raw);
}

export function validateSkuParam(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'sku is required.');
  }
  const upper = raw.trim().toUpperCase();
  if (!SKU_PATTERN.test(upper)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid SKU format.');
  }
  return upper;
}

function validatePositiveInt(raw: unknown, fieldName: string): number {
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw <= 0 || !Number.isSafeInteger(raw)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} must be a positive integer.`);
  }
  return raw;
}

function validateNonNegativeInt(raw: unknown, fieldName: string): number {
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0 || !Number.isSafeInteger(raw)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} must be a non-negative integer.`);
  }
  return raw;
}

function validateOptionalNote(raw: unknown, fieldName = 'note', maxLength = 500): string | null {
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

export function validateStockInOutInput(body: unknown): {
  sku: string;
  quantity: number;
  productId?: number;
  variantId?: number | null;
  referenceId?: string;
  note: string | null;
  idempotencyKey?: string;
} {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, [
    'sku',
    'quantity',
    'productId',
    'variantId',
    'referenceId',
    'note',
    'idempotencyKey',
  ]);
  return {
    sku: validateSkuParam(obj.sku),
    quantity: validatePositiveInt(obj.quantity, 'quantity'),
    ...(obj.productId !== undefined
      ? { productId: validatePositiveInt(obj.productId, 'productId') }
      : {}),
    ...(obj.variantId !== undefined
      ? {
          variantId:
            obj.variantId === null ? null : validatePositiveInt(obj.variantId, 'variantId'),
        }
      : {}),
    ...(typeof obj.referenceId === 'string' && obj.referenceId.trim().length > 0
      ? { referenceId: obj.referenceId.trim().slice(0, 64) }
      : {}),
    note: validateOptionalNote(obj.note, 'note'),
    ...(typeof obj.idempotencyKey === 'string' && obj.idempotencyKey.trim().length > 0
      ? { idempotencyKey: obj.idempotencyKey.trim().slice(0, 80) }
      : {}),
  };
}

export function validateAdjustmentInput(body: unknown): {
  sku: string;
  countedOnHandQty: number;
  reasonCode: 'CYCLE_COUNT' | 'DAMAGED' | 'EXPIRED' | 'INITIAL_LOAD' | 'CORRECTION';
  reasonNote: string;
} {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['sku', 'countedOnHandQty', 'reasonCode', 'reasonNote']);
  const reasonCode =
    typeof obj.reasonCode === 'string' && REASON_CODES.has(obj.reasonCode.toUpperCase())
      ? (obj.reasonCode.toUpperCase() as
          'CYCLE_COUNT' | 'DAMAGED' | 'EXPIRED' | 'INITIAL_LOAD' | 'CORRECTION')
      : 'CORRECTION';
  const reasonNote =
    validateOptionalNote(obj.reasonNote, 'reasonNote') ?? 'Manual stock adjustment';
  return {
    sku: validateSkuParam(obj.sku),
    countedOnHandQty: validateNonNegativeInt(obj.countedOnHandQty, 'countedOnHandQty'),
    reasonCode,
    reasonNote,
  };
}

export function validateMinimumStockInput(body: unknown): number {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['minimumStockLevel', 'reorderLevel']);
  const raw = obj.minimumStockLevel ?? obj.reorderLevel;
  return validateNonNegativeInt(raw, 'minimumStockLevel');
}

export function validateReserveStockInput(body: unknown): {
  sku: string;
  quantity: number;
  productOrderId: number;
  productOrderCode: string;
  customerId: number;
  idempotencyKey: string;
  expiresInSeconds: number;
} {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, [
    'sku',
    'quantity',
    'productOrderId',
    'productOrderCode',
    'customerId',
    'idempotencyKey',
    'expiresInSeconds',
  ]);
  if (typeof obj.idempotencyKey !== 'string' || obj.idempotencyKey.trim().length === 0) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'idempotencyKey is required.');
  }
  const productOrderId = validatePositiveInt(obj.productOrderId, 'productOrderId');
  const productOrderCode =
    typeof obj.productOrderCode === 'string' && obj.productOrderCode.trim().length > 0
      ? obj.productOrderCode.trim().slice(0, 32)
      : `PDO-${productOrderId}`;

  const expiresInSeconds =
    obj.expiresInSeconds !== undefined
      ? validatePositiveInt(obj.expiresInSeconds, 'expiresInSeconds')
      : 900;

  return {
    sku: validateSkuParam(obj.sku),
    quantity: validatePositiveInt(obj.quantity, 'quantity'),
    productOrderId,
    productOrderCode,
    customerId:
      obj.customerId !== undefined ? validatePositiveInt(obj.customerId, 'customerId') : 1,
    idempotencyKey: obj.idempotencyKey.trim().slice(0, 80),
    expiresInSeconds,
  };
}
