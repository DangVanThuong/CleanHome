import { createHash, randomUUID } from 'node:crypto';
import type {
  AuthenticatedPrincipal,
  BankTransferInstructionDto,
  PaginationMeta,
  PaymentDto,
  PaymentLifecycleStatus,
  PaymentMethodCode,
  PaymentRefundDto,
} from '@cleanhome/contracts';
import {
  AppHttpError,
  type IsolatedMysqlDatabase,
  type ResultSetHeader,
  type RowDataPacket,
} from '@cleanhome/shared';
import type { PaymentServiceConfig } from './config.js';
import type { PaymentOrderClient } from './order-client.js';
import { buildVnpayPaymentUrl, verifyVnpaySignature } from './vnpay.js';

interface PaymentRow extends RowDataPacket {
  id: number;
  payment_code: string;
  idempotency_key: string;
  order_type: 'SERVICE_ORDER' | 'PRODUCT_ORDER';
  service_order_id: number | null;
  product_order_id: number | null;
  order_code_snapshot: string;
  customer_id: number;
  method_code: PaymentMethodCode;
  amount: string;
  paid_amount: string;
  refunded_amount: string;
  payment_status: string;
  refund_status: 'NONE' | 'PARTIALLY_REFUNDED' | 'REFUNDED';
  bank_transfer_reference: string | null;
  bank_transfer_content: string | null;
  expires_at: Date | null;
  paid_at: Date | null;
  confirmed_by_user_id: number | null;
  created_at: Date;
  updated_at: Date;
}

interface RefundRow extends RowDataPacket {
  id: number;
  refund_code: string;
  payment_id: number;
  amount: string;
  reason: string;
  status: 'SUCCEEDED' | 'FAILED';
  refunded_by_user_id: number;
  created_at: Date;
}

function mapLifecycleStatus(row: PaymentRow): PaymentLifecycleStatus {
  if (row.refund_status === 'REFUNDED') return 'REFUNDED';
  if (row.refund_status === 'PARTIALLY_REFUNDED') return 'PARTIALLY_REFUNDED';
  if (row.payment_status === 'PAID') return 'SUCCESS';
  if (row.payment_status === 'AWAITING_VERIFICATION') return 'PROCESSING';
  return row.payment_status as PaymentLifecycleStatus;
}

export class PaymentService {
  private readonly db: IsolatedMysqlDatabase;
  private readonly config: PaymentServiceConfig;
  private readonly orderClient: PaymentOrderClient;

  constructor(
    db: IsolatedMysqlDatabase,
    config: PaymentServiceConfig,
    orderClient: PaymentOrderClient,
  ) {
    this.db = db;
    this.config = config;
    this.orderClient = orderClient;
  }

  private mapPayment(
    row: PaymentRow,
    opts: {
      transactionRef?: string | null;
      paymentUrl?: string | null;
      refunds?: PaymentRefundDto[];
    } = {},
  ): PaymentDto {
    const orderId =
      row.order_type === 'SERVICE_ORDER'
        ? Number(row.service_order_id)
        : Number(row.product_order_id);

    let bankTransfer: BankTransferInstructionDto | null = null;
    if (row.method_code === 'BANK_TRANSFER' && row.bank_transfer_reference) {
      bankTransfer = {
        bankName: this.config.bankName,
        accountNumber: this.config.bankAccountNumber,
        accountName: this.config.bankAccountName,
        reference: String(row.bank_transfer_reference),
        content: String(row.bank_transfer_content ?? row.bank_transfer_reference),
        amount: Number(row.amount).toFixed(2),
        expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
      };
    }

    return {
      id: Number(row.id),
      paymentCode: String(row.payment_code),
      idempotencyKey: String(row.idempotency_key),
      orderType: row.order_type,
      orderId,
      orderCode: String(row.order_code_snapshot),
      customerId: Number(row.customer_id),
      methodCode: row.method_code,
      amount: Number(row.amount).toFixed(2),
      paidAmount: Number(row.paid_amount).toFixed(2),
      refundedAmount: Number(row.refunded_amount).toFixed(2),
      status: mapLifecycleStatus(row),
      transactionRef: opts.transactionRef ?? row.bank_transfer_reference ?? null,
      ...(opts.paymentUrl !== undefined ? { paymentUrl: opts.paymentUrl } : {}),
      bankTransfer,
      paidAt: row.paid_at ? new Date(row.paid_at).toISOString() : null,
      confirmedByUserId:
        row.confirmed_by_user_id === null ? null : Number(row.confirmed_by_user_id),
      ...(opts.refunds ? { refunds: opts.refunds } : {}),
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private async getLatestTxnRef(paymentId: number): Promise<string | null> {
    const rows = await this.db.queryRows<RowDataPacket[]>(
      'SELECT transaction_ref FROM payment_transactions WHERE payment_id = ? ORDER BY id DESC LIMIT 1',
      [paymentId],
    );
    return rows.length > 0 ? String(rows[0].transaction_ref) : null;
  }

  private async getRefundsForPayment(paymentId: number): Promise<PaymentRefundDto[]> {
    const rows = await this.db.queryRows<RefundRow[]>(
      'SELECT * FROM payment_refunds WHERE payment_id = ? ORDER BY id ASC',
      [paymentId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      refundCode: String(r.refund_code),
      paymentId: Number(r.payment_id),
      amount: Number(r.amount).toFixed(2),
      reason: String(r.reason),
      status: r.status,
      refundedByUserId: Number(r.refunded_by_user_id),
      createdAt: new Date(r.created_at).toISOString(),
    }));
  }

  public async createPayment(
    principal: AuthenticatedPrincipal,
    authorizationHeader: string,
    idempotencyKey: string,
    clientIp: string,
    input: {
      orderId: number;
      orderType: 'SERVICE_ORDER' | 'PRODUCT_ORDER';
      method: PaymentMethodCode;
    },
  ): Promise<{ payment: PaymentDto; created: boolean }> {
    const existingRows = await this.db.queryRows<PaymentRow[]>(
      'SELECT * FROM payments WHERE idempotency_key = ? LIMIT 1',
      [idempotencyKey],
    );
    if (existingRows.length > 0) {
      const p = existingRows[0];
      if (Number(p.customer_id) !== principal.userId) {
        throw new AppHttpError(403, 'FORBIDDEN', 'Idempotency key belongs to another customer.');
      }
      const txnRef = await this.getLatestTxnRef(Number(p.id));
      return { payment: this.mapPayment(p, { transactionRef: txnRef }), created: false };
    }

    const order = await this.orderClient.fetchCustomerOrder(
      authorizationHeader,
      input.orderType,
      input.orderId,
    );
    if (order.orderStatus === 'CANCELLED') {
      throw new AppHttpError(
        400,
        'ORDER_CANCELLED',
        'Cannot create payment for a cancelled order.',
      );
    }

    const orderAmount = Number(order.totalAmount);
    if (!Number.isFinite(orderAmount) || orderAmount <= 0) {
      throw new AppHttpError(400, 'INVALID_ORDER_AMOUNT', 'Order amount must be positive.');
    }

    const orderCol = input.orderType === 'SERVICE_ORDER' ? 'service_order_id' : 'product_order_id';
    const dupOrderRows = await this.db.queryRows<PaymentRow[]>(
      `SELECT * FROM payments WHERE ${orderCol} = ? LIMIT 1`,
      [input.orderId],
    );
    if (dupOrderRows.length > 0) {
      const existing = dupOrderRows[0];
      if (existing.payment_status === 'PAID') {
        throw new AppHttpError(409, 'PAYMENT_ALREADY_COMPLETED', 'Order is already paid.');
      }
      throw new AppHttpError(
        409,
        'PAYMENT_ALREADY_EXISTS',
        'A payment record already exists for this order.',
      );
    }

    const paymentCode = `PAY-${randomUUID().slice(0, 12).toUpperCase()}`;
    const txnRef = `TXN-${randomUUID().slice(0, 14).toUpperCase()}`;
    const bankRef =
      input.method === 'BANK_TRANSFER' ? `CH${randomUUID().slice(0, 10).toUpperCase()}` : null;
    const bankContent = bankRef ? `CLEANHOME ${order.orderCode} ${bankRef}` : null;
    const expiresAt =
      input.method === 'BANK_TRANSFER' ? new Date(Date.now() + 24 * 3600_000) : null;

    const paymentRow = await this.db.withTransaction(async (conn) => {
      const [methodRows] = await conn.execute<RowDataPacket[]>(
        'SELECT id FROM payment_methods WHERE code = ? AND is_active = 1 LIMIT 1',
        [input.method],
      );
      if (methodRows.length === 0) {
        throw new AppHttpError(400, 'PAYMENT_METHOD_UNAVAILABLE', 'Payment method is not active.');
      }
      const methodId = Number(methodRows[0].id);

      const [res] = await conn.execute<ResultSetHeader>(
        `INSERT INTO payments (
           payment_code, idempotency_key, order_type, service_order_id, product_order_id,
           order_code_snapshot, customer_id, payment_method_id, method_code,
           amount, paid_amount, currency, payment_status,
           bank_transfer_reference, bank_transfer_content, expires_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.00, ?, 'PENDING', ?, ?, ?)`,
        [
          paymentCode,
          idempotencyKey,
          input.orderType,
          input.orderType === 'SERVICE_ORDER' ? input.orderId : null,
          input.orderType === 'PRODUCT_ORDER' ? input.orderId : null,
          order.orderCode,
          principal.userId,
          methodId,
          input.method,
          orderAmount.toFixed(2),
          order.currency,
          bankRef,
          bankContent,
          expiresAt,
        ],
      );
      const paymentId = res.insertId;

      const provider =
        input.method === 'CASH'
          ? 'INTERNAL_CASH'
          : input.method === 'BANK_TRANSFER'
            ? 'BANK_MANUAL'
            : 'VNPAY';

      await conn.execute(
        `INSERT INTO payment_transactions (
           payment_id, transaction_ref, idempotency_key, transaction_type,
           provider, amount, currency, transaction_status, actor_user_id, note
         )
         VALUES (?, ?, ?, 'INITIATION', ?, ?, ?, 'PENDING', ?, 'Payment initiated')`,
        [
          paymentId,
          txnRef,
          `init-${idempotencyKey}`,
          provider,
          orderAmount.toFixed(2),
          order.currency,
          principal.userId,
        ],
      );

      await conn.execute(
        `INSERT INTO payment_status_history (
           payment_id, from_status, to_status, actor_type, actor_user_id, reason
         )
         VALUES (?, NULL, 'PENDING', 'CUSTOMER', ?, ?)`,
        [paymentId, principal.userId, `Initiated ${input.method} payment`],
      );

      const [rows] = await conn.execute<PaymentRow[]>('SELECT * FROM payments WHERE id = ?', [
        paymentId,
      ]);
      return rows[0];
    });

    const paymentUrl =
      input.method === 'VNPAY'
        ? buildVnpayPaymentUrl(this.config, {
            txnRef,
            amountVnd: orderAmount,
            orderInfo: `Thanh toan don hang ${order.orderCode}`,
            ipAddr: clientIp,
          })
        : undefined;

    return {
      payment: this.mapPayment(paymentRow, { transactionRef: txnRef, paymentUrl }),
      created: true,
    };
  }

  public async getCustomerPaymentById(
    principal: AuthenticatedPrincipal,
    paymentId: number,
  ): Promise<PaymentDto> {
    const rows = await this.db.queryRows<PaymentRow[]>(
      'SELECT * FROM payments WHERE id = ? AND customer_id = ? LIMIT 1',
      [paymentId, principal.userId],
    );
    if (rows.length === 0) {
      throw new AppHttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
    }
    const [txnRef, refunds] = await Promise.all([
      this.getLatestTxnRef(paymentId),
      this.getRefundsForPayment(paymentId),
    ]);
    return this.mapPayment(rows[0], { transactionRef: txnRef, refunds });
  }

  public async getCustomerPaymentByOrderId(
    principal: AuthenticatedPrincipal,
    orderId: number,
  ): Promise<PaymentDto> {
    const rows = await this.db.queryRows<PaymentRow[]>(
      `SELECT * FROM payments
       WHERE customer_id = ? AND (service_order_id = ? OR product_order_id = ?)
       ORDER BY id DESC LIMIT 1`,
      [principal.userId, orderId, orderId],
    );
    if (rows.length === 0) {
      throw new AppHttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found for this order.');
    }
    const pid = Number(rows[0].id);
    const [txnRef, refunds] = await Promise.all([
      this.getLatestTxnRef(pid),
      this.getRefundsForPayment(pid),
    ]);
    return this.mapPayment(rows[0], { transactionRef: txnRef, refunds });
  }

  public async cancelCustomerPayment(
    principal: AuthenticatedPrincipal,
    paymentId: number,
  ): Promise<PaymentDto> {
    const updated = await this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<PaymentRow[]>(
        'SELECT * FROM payments WHERE id = ? AND customer_id = ? FOR UPDATE',
        [paymentId, principal.userId],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
      }
      const p = rows[0];
      if (p.payment_status !== 'PENDING') {
        throw new AppHttpError(
          400,
          'INVALID_PAYMENT_TRANSITION',
          `Cannot cancel payment in "${mapLifecycleStatus(p)}" status.`,
        );
      }

      await conn.execute(
        `UPDATE payments SET payment_status = 'CANCELLED', version = version + 1 WHERE id = ?`,
        [paymentId],
      );
      await conn.execute(
        `INSERT INTO payment_status_history (
           payment_id, from_status, to_status, actor_type, actor_user_id, reason
         )
         VALUES (?, 'PENDING', 'CANCELLED', 'CUSTOMER', ?, 'Cancelled by customer')`,
        [paymentId, principal.userId],
      );
      const [after] = await conn.execute<PaymentRow[]>('SELECT * FROM payments WHERE id = ?', [
        paymentId,
      ]);
      return after[0];
    });
    return this.mapPayment(updated);
  }

  public async listPaymentsForAdmin(
    page = 1,
    limit = 20,
  ): Promise<{ items: PaymentDto[]; meta: PaginationMeta }> {
    const countRows = await this.db.queryRows<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM payments',
    );
    const total = Number(countRows[0]?.total ?? 0);
    const offset = (page - 1) * limit;
    const rows = await this.db.queryRows<PaymentRow[]>(
      `SELECT * FROM payments ORDER BY id DESC LIMIT ${Number(limit)} OFFSET ${Number(offset)}`,
    );
    return {
      items: rows.map((r) => this.mapPayment(r)),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  public async getPaymentByIdForAdmin(paymentId: number): Promise<PaymentDto> {
    const rows = await this.db.queryRows<PaymentRow[]>(
      'SELECT * FROM payments WHERE id = ? LIMIT 1',
      [paymentId],
    );
    if (rows.length === 0) {
      throw new AppHttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
    }
    const [txnRef, refunds] = await Promise.all([
      this.getLatestTxnRef(paymentId),
      this.getRefundsForPayment(paymentId),
    ]);
    return this.mapPayment(rows[0], { transactionRef: txnRef, refunds });
  }

  public async confirmCashPayment(
    adminUserId: number,
    paymentId: number,
    input: { amount?: number; note: string | null },
  ): Promise<PaymentDto> {
    const updated = await this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<PaymentRow[]>(
        'SELECT * FROM payments WHERE id = ? FOR UPDATE',
        [paymentId],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
      }
      const p = rows[0];
      if (p.method_code !== 'CASH') {
        throw new AppHttpError(400, 'INVALID_PAYMENT_METHOD', 'Payment is not CASH.');
      }
      if (p.payment_status === 'PAID') {
        throw new AppHttpError(409, 'PAYMENT_ALREADY_COMPLETED', 'Cash payment already confirmed.');
      }
      if (p.payment_status !== 'PENDING') {
        throw new AppHttpError(
          400,
          'INVALID_PAYMENT_TRANSITION',
          `Cannot confirm CASH payment in "${mapLifecycleStatus(p)}" status.`,
        );
      }

      const expectedAmount = Number(p.amount);
      if (input.amount !== undefined && input.amount > expectedAmount) {
        throw new AppHttpError(
          400,
          'AMOUNT_EXCEEDS_ORDER',
          'Confirmed amount cannot exceed order amount.',
        );
      }

      await conn.execute(
        `UPDATE payments
         SET payment_status = 'PAID',
             paid_amount = amount,
             paid_at = UTC_TIMESTAMP(3),
             confirmed_by_user_id = ?,
             version = version + 1
         WHERE id = ?`,
        [adminUserId, paymentId],
      );

      await conn.execute(
        `INSERT INTO payment_transactions (
           payment_id, transaction_ref, idempotency_key, transaction_type,
           provider, amount, currency, transaction_status, actor_user_id, note, processed_at
         )
         VALUES (?, ?, ?, 'CASH_COLLECTION', 'INTERNAL_CASH', ?, ?, 'SUCCEEDED', ?, ?, UTC_TIMESTAMP(3))`,
        [
          paymentId,
          `CASH-${randomUUID().slice(0, 12).toUpperCase()}`,
          `cash-confirm-${paymentId}`,
          p.amount,
          p.currency,
          adminUserId,
          input.note ?? 'Cash collected',
        ],
      );

      await conn.execute(
        `INSERT INTO payment_status_history (
           payment_id, from_status, to_status, actor_type, actor_user_id, reason
         )
         VALUES (?, 'PENDING', 'SUCCESS', 'ADMIN', ?, ?)`,
        [paymentId, adminUserId, input.note ?? 'Cash collection confirmed'],
      );

      const [after] = await conn.execute<PaymentRow[]>('SELECT * FROM payments WHERE id = ?', [
        paymentId,
      ]);
      return after[0];
    });

    const orderId =
      updated.order_type === 'SERVICE_ORDER'
        ? Number(updated.service_order_id)
        : Number(updated.product_order_id);

    await this.orderClient.syncOrderAfterPaymentSuccess({
      orderType: updated.order_type,
      orderId,
      paymentStatus: 'PAID',
      confirmProductOrder: false, // CASH commits inventory when order is confirmed, not on cash collection
      actorUserId: adminUserId,
    });

    return this.mapPayment(updated);
  }

  public async confirmBankTransfer(
    adminUserId: number,
    paymentId: number,
    input: { amount?: number; bankTransactionNo?: string; note: string | null },
  ): Promise<PaymentDto> {
    const updated = await this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<PaymentRow[]>(
        'SELECT * FROM payments WHERE id = ? FOR UPDATE',
        [paymentId],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
      }
      const p = rows[0];
      if (p.method_code !== 'BANK_TRANSFER') {
        throw new AppHttpError(400, 'INVALID_PAYMENT_METHOD', 'Payment is not BANK_TRANSFER.');
      }
      if (p.payment_status === 'PAID') {
        throw new AppHttpError(409, 'PAYMENT_ALREADY_COMPLETED', 'Transfer already confirmed.');
      }
      if (p.payment_status !== 'PENDING' && p.payment_status !== 'AWAITING_VERIFICATION') {
        throw new AppHttpError(
          400,
          'INVALID_PAYMENT_TRANSITION',
          `Cannot confirm transfer in "${mapLifecycleStatus(p)}" status.`,
        );
      }

      const expectedAmount = Number(p.amount);
      if (input.amount !== undefined && input.amount !== expectedAmount) {
        throw new AppHttpError(
          400,
          'AMOUNT_MISMATCH',
          'Transfer amount does not match payment amount.',
        );
      }

      await conn.execute(
        `UPDATE payments
         SET payment_status = 'PAID',
             paid_amount = amount,
             paid_at = UTC_TIMESTAMP(3),
             confirmed_by_user_id = ?,
             version = version + 1
         WHERE id = ?`,
        [adminUserId, paymentId],
      );

      await conn.execute(
        `INSERT INTO payment_reconciliations (
           reconciliation_code, payment_id, method_code, expected_amount, verified_amount,
           external_reference, reconciliation_status, verified_by_user_id, note, verified_at
         )
         VALUES (?, ?, 'BANK_TRANSFER', ?, ?, ?, 'MATCHED', ?, ?, UTC_TIMESTAMP(3))`,
        [
          `REC-${randomUUID().slice(0, 12).toUpperCase()}`,
          paymentId,
          p.amount,
          p.amount,
          input.bankTransactionNo ?? p.bank_transfer_reference ?? p.payment_code,
          adminUserId,
          input.note ?? 'Bank transfer verified',
        ],
      );

      await conn.execute(
        `INSERT INTO payment_status_history (
           payment_id, from_status, to_status, actor_type, actor_user_id, reason
         )
         VALUES (?, ?, 'SUCCESS', 'ADMIN', ?, ?)`,
        [paymentId, mapLifecycleStatus(p), adminUserId, input.note ?? 'Bank transfer confirmed'],
      );

      const [after] = await conn.execute<PaymentRow[]>('SELECT * FROM payments WHERE id = ?', [
        paymentId,
      ]);
      return after[0];
    });

    const orderId =
      updated.order_type === 'SERVICE_ORDER'
        ? Number(updated.service_order_id)
        : Number(updated.product_order_id);

    await this.orderClient.syncOrderAfterPaymentSuccess({
      orderType: updated.order_type,
      orderId,
      paymentStatus: 'PAID',
      confirmProductOrder: true, // BANK_TRANSFER commits inventory upon payment confirmation
      actorUserId: adminUserId,
    });

    return this.mapPayment(updated);
  }

  public async rejectBankTransfer(
    adminUserId: number,
    paymentId: number,
    reason: string,
  ): Promise<PaymentDto> {
    const updated = await this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<PaymentRow[]>(
        'SELECT * FROM payments WHERE id = ? FOR UPDATE',
        [paymentId],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
      }
      const p = rows[0];
      if (p.method_code !== 'BANK_TRANSFER') {
        throw new AppHttpError(400, 'INVALID_PAYMENT_METHOD', 'Payment is not BANK_TRANSFER.');
      }
      if (p.payment_status === 'PAID') {
        throw new AppHttpError(409, 'PAYMENT_ALREADY_COMPLETED', 'Cannot reject a PAID transfer.');
      }
      if (p.payment_status !== 'PENDING' && p.payment_status !== 'AWAITING_VERIFICATION') {
        throw new AppHttpError(400, 'INVALID_PAYMENT_TRANSITION', 'Invalid transfer state.');
      }

      await conn.execute(
        `UPDATE payments SET payment_status = 'FAILED', version = version + 1 WHERE id = ?`,
        [paymentId],
      );
      await conn.execute(
        `INSERT INTO payment_reconciliations (
           reconciliation_code, payment_id, method_code, expected_amount, verified_amount,
           external_reference, reconciliation_status, verified_by_user_id, note, verified_at
         )
         VALUES (?, ?, 'BANK_TRANSFER', ?, 0.00, ?, 'REJECTED', ?, ?, UTC_TIMESTAMP(3))`,
        [
          `REC-${randomUUID().slice(0, 12).toUpperCase()}`,
          paymentId,
          p.amount,
          p.bank_transfer_reference ?? p.payment_code,
          adminUserId,
          reason,
        ],
      );
      await conn.execute(
        `INSERT INTO payment_status_history (
           payment_id, from_status, to_status, actor_type, actor_user_id, reason
         )
         VALUES (?, ?, 'FAILED', 'ADMIN', ?, ?)`,
        [paymentId, mapLifecycleStatus(p), adminUserId, reason],
      );

      const [after] = await conn.execute<PaymentRow[]>('SELECT * FROM payments WHERE id = ?', [
        paymentId,
      ]);
      return after[0];
    });

    return this.mapPayment(updated);
  }

  public async handleVnpayCallback(
    channel: 'IPN' | 'RETURN_URL',
    query: Record<string, unknown>,
  ): Promise<{ RspCode: string; Message: string; payment?: PaymentDto }> {
    const signatureValid = verifyVnpaySignature(this.config, query);
    const txnRef = typeof query.vnp_TxnRef === 'string' ? query.vnp_TxnRef : '';
    const vnpAmountRaw = typeof query.vnp_Amount === 'string' ? Number(query.vnp_Amount) : NaN;
    const responseCode = typeof query.vnp_ResponseCode === 'string' ? query.vnp_ResponseCode : '';
    const txnStatus =
      typeof query.vnp_TransactionStatus === 'string' ? query.vnp_TransactionStatus : responseCode;
    const providerTxnNo =
      typeof query.vnp_TransactionNo === 'string' ? query.vnp_TransactionNo : null;

    const digest = createHash('sha256')
      .update(`${channel}:${txnRef}:${providerTxnNo ?? ''}:${responseCode}:${vnpAmountRaw}`)
      .digest('hex');

    if (!signatureValid) {
      await this.db.executeMutation(
        `INSERT IGNORE INTO payment_callbacks (
           provider, callback_channel, idempotency_digest, txn_ref, provider_transaction_no,
           response_code, signature_valid, processing_outcome
         )
         VALUES ('VNPAY', ?, ?, ?, ?, ?, 0, 'REJECTED_SIGNATURE')`,
        [channel, digest, txnRef || 'UNKNOWN', providerTxnNo, responseCode || '97'],
      );
      return { RspCode: '97', Message: 'Invalid signature' };
    }

    const txRows = await this.db.queryRows<RowDataPacket[]>(
      'SELECT id, payment_id FROM payment_transactions WHERE transaction_ref = ? LIMIT 1',
      [txnRef],
    );
    if (txRows.length === 0) {
      return { RspCode: '01', Message: 'Order not found' };
    }
    const paymentId = Number(txRows[0].payment_id);

    const outcomeResult = await this.db.withTransaction(async (conn) => {
      const [pRows] = await conn.execute<PaymentRow[]>(
        'SELECT * FROM payments WHERE id = ? FOR UPDATE',
        [paymentId],
      );
      const p = pRows[0];
      const expectedVnpAmount = Math.round(Number(p.amount) * 100);

      if (!Number.isFinite(vnpAmountRaw) || vnpAmountRaw !== expectedVnpAmount) {
        await conn.execute(
          `INSERT IGNORE INTO payment_callbacks (
             payment_id, payment_transaction_id, provider, callback_channel,
             idempotency_digest, txn_ref, provider_transaction_no,
             response_code, signature_valid, processing_outcome
           )
           VALUES (?, ?, 'VNPAY', ?, ?, ?, ?, ?, 1, 'REJECTED_AMOUNT')`,
          [paymentId, txRows[0].id, channel, digest, txnRef, providerTxnNo, responseCode || '04'],
        );
        return { rspCode: '04', message: 'Invalid amount', payment: p, newlyPaid: false };
      }

      if (p.payment_status === 'PAID') {
        await conn.execute(
          `INSERT IGNORE INTO payment_callbacks (
             payment_id, payment_transaction_id, provider, callback_channel,
             idempotency_digest, txn_ref, provider_transaction_no,
             response_code, signature_valid, processing_outcome
           )
           VALUES (?, ?, 'VNPAY', ?, ?, ?, ?, ?, 1, 'DUPLICATE_IGNORED')`,
          [paymentId, txRows[0].id, channel, digest, txnRef, providerTxnNo, responseCode],
        );
        return { rspCode: '02', message: 'Order already confirmed', payment: p, newlyPaid: false };
      }

      const isSuccess = responseCode === '00' && txnStatus === '00';
      if (isSuccess) {
        await conn.execute(
          `UPDATE payments
           SET payment_status = 'PAID',
               paid_amount = amount,
               paid_at = UTC_TIMESTAMP(3),
               version = version + 1
           WHERE id = ?`,
          [paymentId],
        );
        await conn.execute(
          `UPDATE payment_transactions
           SET transaction_status = 'SUCCEEDED',
               provider_transaction_no = COALESCE(provider_transaction_no, ?),
               processed_at = UTC_TIMESTAMP(3)
           WHERE id = ?`,
          [providerTxnNo, txRows[0].id],
        );
        await conn.execute(
          `INSERT INTO payment_status_history (
             payment_id, from_status, to_status, actor_type, reason
           )
           VALUES (?, ?, 'SUCCESS', 'PROVIDER', ?)`,
          [paymentId, mapLifecycleStatus(p), `VNPay ${channel} confirmed (${responseCode})`],
        );
      } else {
        await conn.execute(
          `UPDATE payments SET payment_status = 'FAILED', version = version + 1 WHERE id = ?`,
          [paymentId],
        );
        await conn.execute(
          `INSERT INTO payment_status_history (
             payment_id, from_status, to_status, actor_type, reason
           )
           VALUES (?, ?, 'FAILED', 'PROVIDER', ?)`,
          [paymentId, mapLifecycleStatus(p), `VNPay ${channel} failed (${responseCode})`],
        );
      }

      await conn.execute(
        `INSERT IGNORE INTO payment_callbacks (
           payment_id, payment_transaction_id, provider, callback_channel,
           idempotency_digest, txn_ref, provider_transaction_no,
           response_code, signature_valid, processing_outcome
         )
         VALUES (?, ?, 'VNPAY', ?, ?, ?, ?, ?, 1, 'APPLIED')`,
        [paymentId, txRows[0].id, channel, digest, txnRef, providerTxnNo, responseCode],
      );

      const [after] = await conn.execute<PaymentRow[]>('SELECT * FROM payments WHERE id = ?', [
        paymentId,
      ]);
      return { rspCode: '00', message: 'Confirm Success', payment: after[0], newlyPaid: isSuccess };
    });

    if (outcomeResult.newlyPaid) {
      const p = outcomeResult.payment;
      const orderId =
        p.order_type === 'SERVICE_ORDER' ? Number(p.service_order_id) : Number(p.product_order_id);
      await this.orderClient.syncOrderAfterPaymentSuccess({
        orderType: p.order_type,
        orderId,
        paymentStatus: 'PAID',
        confirmProductOrder: true,
      });
    }

    return {
      RspCode: outcomeResult.rspCode,
      Message: outcomeResult.message,
      payment: this.mapPayment(outcomeResult.payment, { transactionRef: txnRef }),
    };
  }

  public async refundPayment(
    adminUserId: number,
    paymentId: number,
    idempotencyKey: string,
    input: { amount?: number; reason: string },
  ): Promise<PaymentDto> {
    const existingRefund = await this.db.queryRows<RefundRow[]>(
      'SELECT * FROM payment_refunds WHERE idempotency_key = ? LIMIT 1',
      [idempotencyKey],
    );
    if (existingRefund.length > 0) {
      return this.getPaymentByIdForAdmin(paymentId);
    }

    const updated = await this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<PaymentRow[]>(
        'SELECT * FROM payments WHERE id = ? FOR UPDATE',
        [paymentId],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
      }
      const p = rows[0];
      if (p.payment_status !== 'PAID') {
        throw new AppHttpError(400, 'PAYMENT_NOT_PAID', 'Only PAID payments can be refunded.');
      }

      const paidAmount = Number(p.paid_amount);
      const alreadyRefunded = Number(p.refunded_amount);
      const remaining = Number((paidAmount - alreadyRefunded).toFixed(2));
      if (remaining <= 0 || p.refund_status === 'REFUNDED') {
        throw new AppHttpError(409, 'ALREADY_REFUNDED', 'Payment is already fully refunded.');
      }

      const refundAmount = input.amount ?? remaining;
      if (refundAmount > remaining) {
        throw new AppHttpError(
          400,
          'REFUND_EXCEEDS_PAID_AMOUNT',
          `Refund amount (${refundAmount}) exceeds remaining refundable amount (${remaining}).`,
        );
      }

      const newRefundedTotal = Number((alreadyRefunded + refundAmount).toFixed(2));
      const newRefundStatus = newRefundedTotal >= paidAmount ? 'REFUNDED' : 'PARTIALLY_REFUNDED';

      await conn.execute(
        `INSERT INTO payment_refunds (
           refund_code, payment_id, idempotency_key, amount, reason, status, refunded_by_user_id
         )
         VALUES (?, ?, ?, ?, ?, 'SUCCEEDED', ?)`,
        [
          `RFD-${randomUUID().slice(0, 12).toUpperCase()}`,
          paymentId,
          idempotencyKey,
          refundAmount.toFixed(2),
          input.reason,
          adminUserId,
        ],
      );

      await conn.execute(
        `UPDATE payments
         SET refunded_amount = ?, refund_status = ?, version = version + 1
         WHERE id = ?`,
        [newRefundedTotal.toFixed(2), newRefundStatus, paymentId],
      );

      await conn.execute(
        `INSERT INTO payment_status_history (
           payment_id, from_status, to_status, actor_type, actor_user_id, reason
         )
         VALUES (?, ?, ?, 'ADMIN', ?, ?)`,
        [paymentId, mapLifecycleStatus(p), newRefundStatus, adminUserId, input.reason],
      );

      const [after] = await conn.execute<PaymentRow[]>('SELECT * FROM payments WHERE id = ?', [
        paymentId,
      ]);
      return after[0];
    });

    const refunds = await this.getRefundsForPayment(paymentId);
    return this.mapPayment(updated, { refunds });
  }

  public async getAdminAnalytics(range: 'today' | '7d' | '30d' | 'month' | 'year') {
    const now = new Date();
    let start: Date;
    if (range === 'today') {
      start = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0),
      );
    } else if (range === '7d') {
      start = new Date(now.getTime() - 7 * 86_400_000);
    } else if (range === 'month') {
      start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0));
    } else if (range === 'year') {
      start = new Date(Date.UTC(now.getUTCFullYear(), 0, 1, 0, 0, 0));
    } else {
      start = new Date(now.getTime() - 30 * 86_400_000);
    }

    const [statusRows, methodRows, dailyRows, refundRows] = await Promise.all([
      this.db.queryRows<RowDataPacket[]>(
        `SELECT payment_status, COUNT(*) AS cnt
         FROM payments
         WHERE created_at >= ?
         GROUP BY payment_status`,
        [start],
      ),
      this.db.queryRows<RowDataPacket[]>(
        `SELECT method_code,
                COUNT(*) AS cnt,
                SUM(CASE WHEN payment_status = 'PAID' THEN 1 ELSE 0 END) AS success_cnt,
                COALESCE(SUM(CASE WHEN payment_status = 'PAID' THEN paid_amount ELSE 0 END), 0) AS success_amount
         FROM payments
         WHERE created_at >= ?
         GROUP BY method_code`,
        [start],
      ),
      this.db.queryRows<RowDataPacket[]>(
        `SELECT DATE_FORMAT(COALESCE(paid_at, created_at), '%Y-%m-%d') AS day,
                order_type,
                COALESCE(SUM(paid_amount), 0) AS revenue
         FROM payments
         WHERE payment_status = 'PAID' AND COALESCE(paid_at, created_at) >= ?
         GROUP BY DATE_FORMAT(COALESCE(paid_at, created_at), '%Y-%m-%d'), order_type
         ORDER BY day ASC`,
        [start],
      ),
      this.db.queryRows<RowDataPacket[]>(
        `SELECT COALESCE(SUM(refunded_amount), 0) AS total_refunded
         FROM payments
         WHERE created_at >= ?`,
        [start],
      ),
    ]);

    const byStatus: Record<string, number> = {};
    for (const r of statusRows) {
      const mapped = mapLifecycleStatus(r as unknown as PaymentRow);
      byStatus[mapped] = (byStatus[mapped] ?? 0) + Number(r.cnt);
    }

    const dailyMap = new Map<
      string,
      { date: string; serviceRevenue: number; productRevenue: number; totalRevenue: number }
    >();
    let serviceSuccessRevenue = 0;
    let productSuccessRevenue = 0;

    for (const r of dailyRows) {
      const day = String(r.day);
      const rev = Number(r.revenue);
      const entry = dailyMap.get(day) ?? {
        date: day,
        serviceRevenue: 0,
        productRevenue: 0,
        totalRevenue: 0,
      };
      if (r.order_type === 'SERVICE_ORDER') {
        entry.serviceRevenue += rev;
        serviceSuccessRevenue += rev;
      } else {
        entry.productRevenue += rev;
        productSuccessRevenue += rev;
      }
      entry.totalRevenue = entry.serviceRevenue + entry.productRevenue;
      dailyMap.set(day, entry);
    }

    return {
      range,
      totalSuccessRevenue: Number((serviceSuccessRevenue + productSuccessRevenue).toFixed(2)),
      serviceSuccessRevenue: Number(serviceSuccessRevenue.toFixed(2)),
      productSuccessRevenue: Number(productSuccessRevenue.toFixed(2)),
      totalRefundedAmount: Number(refundRows[0]?.total_refunded ?? 0),
      pendingCount: (byStatus.PENDING ?? 0) + (byStatus.PROCESSING ?? 0),
      successCount: byStatus.SUCCESS ?? 0,
      failedCount: (byStatus.FAILED ?? 0) + (byStatus.CANCELLED ?? 0) + (byStatus.EXPIRED ?? 0),
      byStatus,
      byMethod: methodRows.map((r) => ({
        methodCode: String(r.method_code),
        count: Number(r.cnt),
        successCount: Number(r.success_cnt),
        successAmount: Number(r.success_amount).toFixed(2),
      })),
      dailyRevenue: [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    };
  }
}
