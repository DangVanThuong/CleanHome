import { createHash, randomUUID } from 'node:crypto';
import type { PaymentMethodCode } from '@cleanhome/contracts';
import {
  AppHttpError,
  type IsolatedMysqlDatabase,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from '@cleanhome/shared';

export type OrderKind = 'SERVICE_ORDER' | 'PRODUCT_ORDER';

export type PaymentLifecycleStatus =
  'PENDING' | 'AWAITING_VERIFICATION' | 'PAID' | 'FAILED' | 'CANCELLED' | 'EXPIRED';

export interface PaymentRecordSnapshot {
  id: number;
  paymentCode: string;
  orderType: OrderKind;
  serviceOrderId: number | null;
  productOrderId: number | null;
  orderCodeSnapshot: string;
  customerId: number;
  methodCode: PaymentMethodCode;
  amount: string;
  paidAmount: string;
  paymentStatus: PaymentLifecycleStatus;
  bankTransferReference: string | null;
  paidAt: Date | null;
  version: number;
}

export interface CreatePaymentInput {
  idempotencyKey: string;
  orderType: OrderKind;
  serviceOrderId?: number | null;
  productOrderId?: number | null;
  orderCodeSnapshot: string;
  customerId: number;
  methodCode: PaymentMethodCode;
  amount: string;
}

export interface ManualConfirmInput {
  paymentCode: string;
  verifiedAmount: string;
  externalReference: string;
  verifiedByUserId: number;
  idempotencyKey: string;
  note?: string;
}

export interface VnpayCallbackInput {
  txnRef: string;
  providerTransactionNo: string;
  amount: string;
  responseCode: string;
  signatureValid: boolean;
  callbackChannel: 'IPN' | 'RETURN_URL';
  rawPayload: Record<string, unknown>;
}

export interface VnpayCallbackProcessResult {
  outcome: 'APPLIED' | 'DUPLICATE_IGNORED' | 'REJECTED_SIGNATURE' | 'REJECTED_STATE' | 'FAILED';
  payment: PaymentRecordSnapshot | null;
}

interface PaymentRow extends RowDataPacket {
  id: number;
  payment_code: string;
  order_type: OrderKind;
  service_order_id: number | null;
  product_order_id: number | null;
  order_code_snapshot: string;
  customer_id: number;
  method_code: PaymentMethodCode;
  amount: string;
  paid_amount: string;
  payment_status: PaymentLifecycleStatus;
  bank_transfer_reference: string | null;
  paid_at: Date | null;
  version: number;
}

function normalizeDecimalAmount(raw: string, fieldName: string): string {
  const trimmed = raw.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    throw new AppHttpError(400, 'INVALID_AMOUNT', `${fieldName} must be a valid decimal amount.`);
  }
  const [intPart, decPart = ''] = trimmed.split('.');
  const normalized = `${BigInt(intPart).toString()}.${decPart.padEnd(2, '0')}`;
  if (normalized === '0.00') {
    throw new AppHttpError(400, 'INVALID_AMOUNT', `${fieldName} must be greater than zero.`);
  }
  return normalized;
}

export class PaymentFoundationRepository {
  private readonly db: IsolatedMysqlDatabase;

  constructor(db: IsolatedMysqlDatabase) {
    this.db = db;
  }

  private mapPaymentRow(row: PaymentRow): PaymentRecordSnapshot {
    return {
      id: Number(row.id),
      paymentCode: String(row.payment_code),
      orderType: row.order_type,
      serviceOrderId: row.service_order_id === null ? null : Number(row.service_order_id),
      productOrderId: row.product_order_id === null ? null : Number(row.product_order_id),
      orderCodeSnapshot: String(row.order_code_snapshot),
      customerId: Number(row.customer_id),
      methodCode: row.method_code,
      amount: String(row.amount),
      paidAmount: String(row.paid_amount),
      paymentStatus: row.payment_status,
      bankTransferReference:
        row.bank_transfer_reference === null ? null : String(row.bank_transfer_reference),
      paidAt: row.paid_at ? new Date(row.paid_at) : null,
      version: Number(row.version),
    };
  }

  private async getMethodId(conn: PoolConnection, methodCode: PaymentMethodCode): Promise<number> {
    const [rows] = await conn.execute<RowDataPacket[]>(
      'SELECT id FROM payment_methods WHERE code = ? AND is_active = 1 LIMIT 1',
      [methodCode],
    );
    if (rows.length === 0) {
      throw new AppHttpError(
        422,
        'PAYMENT_METHOD_UNAVAILABLE',
        `Payment method "${methodCode}" is not active.`,
      );
    }
    return Number(rows[0].id);
  }

  /**
   * Creates a payment strictly in `PENDING` (or `AWAITING_VERIFICATION` for bank transfer),
   * never marking `PAID` just because the customer selected a payment method.
   */
  public async createPayment(
    input: CreatePaymentInput,
  ): Promise<{ payment: PaymentRecordSnapshot; gatewayTxnRef?: string }> {
    const amount = normalizeDecimalAmount(input.amount, 'amount');

    if (
      (input.orderType === 'SERVICE_ORDER' &&
        (!input.serviceOrderId || Boolean(input.productOrderId))) ||
      (input.orderType === 'PRODUCT_ORDER' &&
        (!input.productOrderId || Boolean(input.serviceOrderId)))
    ) {
      throw new AppHttpError(
        400,
        'INVALID_ORDER_LINK',
        'A payment must link exclusively to either a serviceOrderId or a productOrderId.',
      );
    }

    return this.db.withTransaction(async (conn) => {
      const [existing] = await conn.execute<PaymentRow[]>(
        'SELECT * FROM payments WHERE idempotency_key = ? LIMIT 1',
        [input.idempotencyKey],
      );
      if (existing.length > 0) {
        const [txRows] = await conn.execute<RowDataPacket[]>(
          'SELECT transaction_ref FROM payment_transactions WHERE payment_id = ? ORDER BY id ASC LIMIT 1',
          [existing[0].id],
        );
        return {
          payment: this.mapPaymentRow(existing[0]),
          gatewayTxnRef: txRows[0] ? String(txRows[0].transaction_ref) : undefined,
        };
      }

      const methodId = await this.getMethodId(conn, input.methodCode);
      const paymentCode = `PAY-${randomUUID().slice(0, 12).toUpperCase()}`;
      const initialStatus: PaymentLifecycleStatus =
        input.methodCode === 'BANK_TRANSFER' ? 'AWAITING_VERIFICATION' : 'PENDING';
      const bankTransferRef =
        input.methodCode === 'BANK_TRANSFER'
          ? `CH2BTR${randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`
          : null;

      const [header] = await conn.execute<ResultSetHeader>(
        `INSERT INTO payments (
           payment_code, idempotency_key, order_type, service_order_id, product_order_id,
           order_code_snapshot, customer_id, payment_method_id, method_code,
           amount, paid_amount, currency, payment_status, bank_transfer_reference
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '0.00', 'VND', ?, ?)`,
        [
          paymentCode,
          input.idempotencyKey,
          input.orderType,
          input.serviceOrderId ?? null,
          input.productOrderId ?? null,
          input.orderCodeSnapshot,
          input.customerId,
          methodId,
          input.methodCode,
          amount,
          initialStatus,
          bankTransferRef,
        ],
      );

      const provider =
        input.methodCode === 'VNPAY'
          ? 'VNPAY'
          : input.methodCode === 'BANK_TRANSFER'
            ? 'BANK_MANUAL'
            : 'INTERNAL_CASH';
      const txType = input.methodCode === 'VNPAY' ? 'GATEWAY_ATTEMPT' : 'INITIATION';
      const txnRef = `TXN${randomUUID().replace(/-/g, '').slice(0, 16).toUpperCase()}`;

      await conn.execute(
        `INSERT INTO payment_transactions (
           payment_id, transaction_ref, idempotency_key, transaction_type,
           provider, amount, currency, transaction_status
         )
         VALUES (?, ?, ?, ?, ?, ?, 'VND', 'PENDING')`,
        [header.insertId, txnRef, `init-${input.idempotencyKey}`, txType, provider, amount],
      );

      const [createdRows] = await conn.execute<PaymentRow[]>(
        'SELECT * FROM payments WHERE id = ?',
        [header.insertId],
      );

      return {
        payment: this.mapPaymentRow(createdRows[0]),
        gatewayTxnRef: txnRef,
      };
    });
  }

  /**
   * Authorized staff/admin confirms actual receipt of CASH.
   * Rejects duplicate confirmation so a payment can never be recorded PAID twice.
   */
  public async confirmCashPayment(input: ManualConfirmInput): Promise<PaymentRecordSnapshot> {
    const verifiedAmount = normalizeDecimalAmount(input.verifiedAmount, 'verifiedAmount');

    return this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<PaymentRow[]>(
        'SELECT * FROM payments WHERE payment_code = ? FOR UPDATE',
        [input.paymentCode],
      );
      if (rows.length === 0) {
        throw new AppHttpError(
          404,
          'PAYMENT_NOT_FOUND',
          `Payment "${input.paymentCode}" not found.`,
        );
      }
      const payment = rows[0];

      if (payment.method_code !== 'CASH') {
        throw new AppHttpError(
          409,
          'INVALID_PAYMENT_METHOD',
          'Only CASH payments can use cash confirmation.',
        );
      }
      if (payment.payment_status === 'PAID') {
        throw new AppHttpError(
          409,
          'PAYMENT_ALREADY_PAID',
          `Payment "${input.paymentCode}" has already been recorded as PAID.`,
        );
      }
      if (payment.payment_status !== 'PENDING') {
        throw new AppHttpError(
          409,
          'INVALID_PAYMENT_STATE',
          `Payment cannot be confirmed from status "${payment.payment_status}".`,
        );
      }
      if (String(payment.amount) !== verifiedAmount) {
        throw new AppHttpError(
          422,
          'PAYMENT_AMOUNT_MISMATCH',
          `Expected cash amount ${payment.amount}, received ${verifiedAmount}.`,
        );
      }

      const txnRef = `CSH-${randomUUID().slice(0, 12).toUpperCase()}`;
      const [txHeader] = await conn.execute<ResultSetHeader>(
        `INSERT INTO payment_transactions (
           payment_id, transaction_ref, idempotency_key, transaction_type,
           provider, amount, currency, transaction_status, actor_user_id, note, processed_at
         )
         VALUES (?, ?, ?, 'CASH_COLLECTION', 'INTERNAL_CASH', ?, 'VND', 'SUCCEEDED', ?, ?, UTC_TIMESTAMP(3))`,
        [
          payment.id,
          txnRef,
          input.idempotencyKey,
          verifiedAmount,
          input.verifiedByUserId,
          input.note ?? 'Confirmed cash receipt',
        ],
      );

      const reconCode = `RCN-CASH-${randomUUID().slice(0, 10).toUpperCase()}`;
      await conn.execute(
        `INSERT INTO payment_reconciliations (
           reconciliation_code, payment_id, payment_transaction_id, method_code,
           expected_amount, verified_amount, external_reference, reconciliation_status,
           verified_by_user_id, note
         )
         VALUES (?, ?, ?, 'CASH', ?, ?, ?, 'MATCHED', ?, ?)`,
        [
          reconCode,
          payment.id,
          txHeader.insertId,
          payment.amount,
          verifiedAmount,
          input.externalReference,
          input.verifiedByUserId,
          input.note ?? null,
        ],
      );

      await conn.execute(
        `UPDATE payments
         SET payment_status = 'PAID',
             paid_amount = amount,
             paid_at = UTC_TIMESTAMP(3),
             confirmed_by_user_id = ?,
             version = version + 1
         WHERE id = ?`,
        [input.verifiedByUserId, payment.id],
      );

      const [updated] = await conn.execute<PaymentRow[]>('SELECT * FROM payments WHERE id = ?', [
        payment.id,
      ]);
      return this.mapPaymentRow(updated[0]);
    });
  }

  /**
   * Reconciles a BANK_TRANSFER payment against a verified bank statement reference.
   * Rejects duplicate confirmation or reused external bank transaction references.
   */
  public async reconcileBankTransfer(input: ManualConfirmInput): Promise<PaymentRecordSnapshot> {
    const verifiedAmount = normalizeDecimalAmount(input.verifiedAmount, 'verifiedAmount');

    return this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<PaymentRow[]>(
        'SELECT * FROM payments WHERE payment_code = ? FOR UPDATE',
        [input.paymentCode],
      );
      if (rows.length === 0) {
        throw new AppHttpError(
          404,
          'PAYMENT_NOT_FOUND',
          `Payment "${input.paymentCode}" not found.`,
        );
      }
      const payment = rows[0];

      if (payment.method_code !== 'BANK_TRANSFER') {
        throw new AppHttpError(
          409,
          'INVALID_PAYMENT_METHOD',
          'Only BANK_TRANSFER payments can undergo bank reconciliation.',
        );
      }
      if (payment.payment_status === 'PAID') {
        throw new AppHttpError(
          409,
          'PAYMENT_ALREADY_PAID',
          `Payment "${input.paymentCode}" is already PAID.`,
        );
      }
      if (!['PENDING', 'AWAITING_VERIFICATION'].includes(payment.payment_status)) {
        throw new AppHttpError(
          409,
          'INVALID_PAYMENT_STATE',
          `Cannot reconcile bank transfer in state "${payment.payment_status}".`,
        );
      }
      if (String(payment.amount) !== verifiedAmount) {
        throw new AppHttpError(
          422,
          'PAYMENT_AMOUNT_MISMATCH',
          `Expected transfer amount ${payment.amount}, verified ${verifiedAmount}.`,
        );
      }

      const txnRef = `BNK-${randomUUID().slice(0, 12).toUpperCase()}`;
      const [txHeader] = await conn.execute<ResultSetHeader>(
        `INSERT INTO payment_transactions (
           payment_id, transaction_ref, idempotency_key, transaction_type,
           provider, provider_transaction_no, amount, currency, transaction_status,
           actor_user_id, note, processed_at
         )
         VALUES (?, ?, ?, 'BANK_RECONCILIATION', 'BANK_MANUAL', ?, ?, 'VND', 'SUCCEEDED', ?, ?, UTC_TIMESTAMP(3))`,
        [
          payment.id,
          txnRef,
          input.idempotencyKey,
          input.externalReference,
          verifiedAmount,
          input.verifiedByUserId,
          input.note ?? 'Verified bank statement transfer',
        ],
      );

      const reconCode = `RCN-BANK-${randomUUID().slice(0, 10).toUpperCase()}`;
      await conn.execute(
        `INSERT INTO payment_reconciliations (
           reconciliation_code, payment_id, payment_transaction_id, method_code,
           expected_amount, verified_amount, external_reference, reconciliation_status,
           verified_by_user_id, note
         )
         VALUES (?, ?, ?, 'BANK_TRANSFER', ?, ?, ?, 'MATCHED', ?, ?)`,
        [
          reconCode,
          payment.id,
          txHeader.insertId,
          payment.amount,
          verifiedAmount,
          input.externalReference,
          input.verifiedByUserId,
          input.note ?? null,
        ],
      );

      await conn.execute(
        `UPDATE payments
         SET payment_status = 'PAID',
             paid_amount = amount,
             paid_at = UTC_TIMESTAMP(3),
             confirmed_by_user_id = ?,
             version = version + 1
         WHERE id = ?`,
        [input.verifiedByUserId, payment.id],
      );

      const [updated] = await conn.execute<PaymentRow[]>('SELECT * FROM payments WHERE id = ?', [
        payment.id,
      ]);
      return this.mapPaymentRow(updated[0]);
    });
  }

  /**
   * Processes a server-side VNPAY callback/IPN idempotently:
   * - Rejects invalid HMAC signatures without altering payment state.
   * - Detects duplicate callbacks safely (`DUPLICATE_IGNORED`) without double-charging or throwing 500.
   * - Never trusts `RETURN_URL` alone to settle funds — only `IPN` transitions `PENDING -> PAID`.
   */
  public async processVnpayCallback(
    input: VnpayCallbackInput,
  ): Promise<VnpayCallbackProcessResult> {
    const callbackAmount = normalizeDecimalAmount(input.amount, 'amount');
    const digestSource = JSON.stringify({
      channel: input.callbackChannel,
      txnRef: input.txnRef,
      providerTransactionNo: input.providerTransactionNo,
      responseCode: input.responseCode,
      amount: callbackAmount,
      signatureValid: input.signatureValid,
    });
    const baseDigest = createHash('sha256').update(digestSource, 'utf8').digest('hex');

    return this.db.withTransaction(async (conn) => {
      const [attemptRows] = await conn.execute<RowDataPacket[]>(
        `SELECT id, payment_id, transaction_status
         FROM payment_transactions
         WHERE transaction_ref = ? AND provider = 'VNPAY'
         LIMIT 1`,
        [input.txnRef],
      );
      if (attemptRows.length === 0) {
        throw new AppHttpError(
          404,
          'TRANSACTION_REF_NOT_FOUND',
          `Unknown VNPAY txnRef "${input.txnRef}".`,
        );
      }
      const attempt = attemptRows[0];

      const [paymentRows] = await conn.execute<PaymentRow[]>(
        'SELECT * FROM payments WHERE id = ? FOR UPDATE',
        [attempt.payment_id],
      );
      const payment = paymentRows[0];

      if (!input.signatureValid) {
        const invalidDigest = createHash('sha256')
          .update(`${baseDigest}:${randomUUID()}`, 'utf8')
          .digest('hex');
        await conn.execute(
          `INSERT INTO payment_callbacks (
             payment_id, payment_transaction_id, provider, callback_channel,
             idempotency_digest, txn_ref, provider_transaction_no, response_code,
             signature_valid, processing_outcome, raw_payload_json
           )
           VALUES (?, ?, 'VNPAY', ?, ?, ?, ?, ?, 0, 'REJECTED_SIGNATURE', ?)`,
          [
            payment.id,
            attempt.id,
            input.callbackChannel,
            invalidDigest,
            input.txnRef,
            input.providerTransactionNo,
            input.responseCode,
            JSON.stringify(input.rawPayload),
          ],
        );
        return {
          outcome: 'REJECTED_SIGNATURE',
          payment: this.mapPaymentRow(payment),
        };
      }

      const [existingCb] = await conn.execute<RowDataPacket[]>(
        'SELECT id FROM payment_callbacks WHERE idempotency_digest = ? LOCK IN SHARE MODE',
        [baseDigest],
      );
      if (existingCb.length > 0 || payment.payment_status === 'PAID') {
        if (existingCb.length === 0) {
          await conn.execute(
            `INSERT IGNORE INTO payment_callbacks (
               payment_id, payment_transaction_id, provider, callback_channel,
               idempotency_digest, txn_ref, provider_transaction_no, response_code,
               signature_valid, processing_outcome, raw_payload_json
             )
             VALUES (?, ?, 'VNPAY', ?, ?, ?, ?, ?, 1, 'DUPLICATE_IGNORED', ?)`,
            [
              payment.id,
              attempt.id,
              input.callbackChannel,
              baseDigest,
              input.txnRef,
              input.providerTransactionNo,
              input.responseCode,
              JSON.stringify(input.rawPayload),
            ],
          );
        }
        return {
          outcome: 'DUPLICATE_IGNORED',
          payment: this.mapPaymentRow(payment),
        };
      }

      if (String(payment.amount) !== callbackAmount) {
        throw new AppHttpError(
          422,
          'VNPAY_AMOUNT_MISMATCH',
          `VNPAY callback amount ${callbackAmount} does not match expected ${payment.amount}.`,
        );
      }

      if (input.callbackChannel === 'RETURN_URL') {
        await conn.execute(
          `INSERT INTO payment_callbacks (
             payment_id, payment_transaction_id, provider, callback_channel,
             idempotency_digest, txn_ref, provider_transaction_no, response_code,
             signature_valid, processing_outcome, raw_payload_json
           )
           VALUES (?, ?, 'VNPAY', 'RETURN_URL', ?, ?, ?, ?, 1, 'REJECTED_STATE', ?)`,
          [
            payment.id,
            attempt.id,
            baseDigest,
            input.txnRef,
            input.providerTransactionNo,
            input.responseCode,
            JSON.stringify(input.rawPayload),
          ],
        );
        return {
          outcome: 'REJECTED_STATE',
          payment: this.mapPaymentRow(payment),
        };
      }

      if (input.responseCode === '00') {
        await conn.execute(
          `UPDATE payment_transactions
           SET transaction_status = 'SUCCEEDED',
               provider_transaction_no = ?,
               processed_at = UTC_TIMESTAMP(3)
           WHERE id = ?`,
          [input.providerTransactionNo, attempt.id],
        );

        await conn.execute(
          `UPDATE payments
           SET payment_status = 'PAID',
               paid_amount = amount,
               paid_at = UTC_TIMESTAMP(3),
               version = version + 1
           WHERE id = ?`,
          [payment.id],
        );

        await conn.execute(
          `INSERT INTO payment_callbacks (
             payment_id, payment_transaction_id, provider, callback_channel,
             idempotency_digest, txn_ref, provider_transaction_no, response_code,
             signature_valid, processing_outcome, raw_payload_json
           )
           VALUES (?, ?, 'VNPAY', 'IPN', ?, ?, ?, '00', 1, 'APPLIED', ?)`,
          [
            payment.id,
            attempt.id,
            baseDigest,
            input.txnRef,
            input.providerTransactionNo,
            JSON.stringify(input.rawPayload),
          ],
        );

        const [updated] = await conn.execute<PaymentRow[]>('SELECT * FROM payments WHERE id = ?', [
          payment.id,
        ]);
        return {
          outcome: 'APPLIED',
          payment: this.mapPaymentRow(updated[0]),
        };
      }

      await conn.execute(
        `UPDATE payment_transactions
         SET transaction_status = 'FAILED',
             provider_transaction_no = ?,
             processed_at = UTC_TIMESTAMP(3)
         WHERE id = ?`,
        [input.providerTransactionNo, attempt.id],
      );

      await conn.execute(
        `UPDATE payments SET payment_status = 'FAILED', version = version + 1 WHERE id = ?`,
        [payment.id],
      );

      await conn.execute(
        `INSERT INTO payment_callbacks (
           payment_id, payment_transaction_id, provider, callback_channel,
           idempotency_digest, txn_ref, provider_transaction_no, response_code,
           signature_valid, processing_outcome, raw_payload_json
         )
         VALUES (?, ?, 'VNPAY', 'IPN', ?, ?, ?, ?, 1, 'FAILED', ?)`,
        [
          payment.id,
          attempt.id,
          baseDigest,
          input.txnRef,
          input.providerTransactionNo,
          input.responseCode,
          JSON.stringify(input.rawPayload),
        ],
      );

      const [updated] = await conn.execute<PaymentRow[]>('SELECT * FROM payments WHERE id = ?', [
        payment.id,
      ]);
      return {
        outcome: 'FAILED',
        payment: this.mapPaymentRow(updated[0]),
      };
    });
  }
}
