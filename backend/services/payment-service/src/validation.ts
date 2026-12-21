import type { PaymentMethodCode } from '@cleanhome/contracts';
import { AppHttpError } from '@cleanhome/shared';

const PAYMENT_METHODS = new Set<PaymentMethodCode>(['CASH', 'BANK_TRANSFER', 'VNPAY']);
const ORDER_TYPES = new Set(['SERVICE_ORDER', 'PRODUCT_ORDER']);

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

export function validateIdempotencyKey(raw: unknown): string {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'Idempotency-Key header is required.');
  }
  const trimmed = raw.trim();
  if (trimmed.length > 80 || !/^[A-Za-z0-9._:-]+$/.test(trimmed)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'Invalid Idempotency-Key format.');
  }
  return trimmed;
}

export function validateCreatePaymentInput(body: unknown): {
  orderId: number;
  orderType: 'SERVICE_ORDER' | 'PRODUCT_ORDER';
  method: PaymentMethodCode;
} {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['orderId', 'orderType', 'method']);

  if (typeof obj.orderId !== 'number' || !Number.isInteger(obj.orderId) || obj.orderId <= 0) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'orderId must be a positive integer.');
  }
  if (typeof obj.orderType !== 'string' || !ORDER_TYPES.has(obj.orderType)) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'orderType must be SERVICE_ORDER or PRODUCT_ORDER.',
    );
  }
  if (typeof obj.method !== 'string' || !PAYMENT_METHODS.has(obj.method as PaymentMethodCode)) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'method must be CASH, BANK_TRANSFER, or VNPAY.',
    );
  }

  return {
    orderId: obj.orderId,
    orderType: obj.orderType as 'SERVICE_ORDER' | 'PRODUCT_ORDER',
    method: obj.method as PaymentMethodCode,
  };
}

export function validateConfirmAmountInput(body: unknown): {
  amount?: number;
  bankTransactionNo?: string;
  note: string | null;
} {
  if (body === undefined || body === null) {
    return { note: null };
  }
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['amount', 'bankTransactionNo', 'note']);

  let amount: number | undefined;
  if ('amount' in obj && obj.amount !== undefined) {
    if (typeof obj.amount !== 'number' || !Number.isFinite(obj.amount) || obj.amount <= 0) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'amount must be a positive number.');
    }
    amount = Number(obj.amount.toFixed(2));
  }

  const bankTransactionNo =
    typeof obj.bankTransactionNo === 'string' && obj.bankTransactionNo.trim().length > 0
      ? obj.bankTransactionNo.trim().slice(0, 80)
      : undefined;

  const note =
    typeof obj.note === 'string' && obj.note.trim().length > 0
      ? obj.note.trim().slice(0, 500)
      : null;

  return { amount, bankTransactionNo, note };
}

export function validateRejectTransferInput(body: unknown): { reason: string } {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['reason']);
  if (typeof obj.reason !== 'string' || obj.reason.trim().length < 2) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'reason is required.');
  }
  return { reason: obj.reason.trim().slice(0, 500) };
}

export function validateRefundInput(body: unknown): {
  amount?: number;
  reason: string;
} {
  const obj = assertPlainObject(body);
  rejectUnexpectedFields(obj, ['amount', 'reason']);

  let amount: number | undefined;
  if ('amount' in obj && obj.amount !== undefined) {
    if (typeof obj.amount !== 'number' || !Number.isFinite(obj.amount) || obj.amount <= 0) {
      throw new AppHttpError(400, 'VALIDATION_ERROR', 'refund amount must be positive.');
    }
    amount = Number(obj.amount.toFixed(2));
  }

  if (typeof obj.reason !== 'string' || obj.reason.trim().length < 2) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'refund reason is required.');
  }

  return { amount, reason: obj.reason.trim().slice(0, 500) };
}
