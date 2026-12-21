import { randomBytes } from 'node:crypto';
import type {
  OrderPaymentStatus,
  OrderStatusHistoryDto,
  PaginationMeta,
  PaymentMethodCode,
  ProductOrderAddressDto,
  ProductOrderDto,
  ProductOrderItemDto,
  ProductOrderStatus,
  ServiceOrderAddressDto,
  ServiceOrderDto,
  ServiceOrderItemDto,
  ServiceOrderStatus,
} from '@cleanhome/contracts';
import {
  AppHttpError,
  type IsolatedMysqlDatabase,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from '@cleanhome/shared';
import type { ListOrdersQuery } from './validation.js';

const SERVICE_TRANSITIONS: Record<ServiceOrderStatus, readonly ServiceOrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

const PRODUCT_TRANSITIONS: Record<ProductOrderStatus, readonly ProductOrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

interface ServiceOrderRow extends RowDataPacket {
  id: number;
  order_code: string;
  idempotency_key: string;
  customer_id: number;
  scheduled_start_at: Date;
  scheduled_end_at: Date;
  estimated_duration_minutes: number;
  required_staff_count: number;
  subtotal_amount: string;
  discount_amount: string;
  total_amount: string;
  currency: string;
  order_status: string;
  payment_status: OrderPaymentStatus;
  payment_method: PaymentMethodCode;
  customer_note: string | null;
  cancellation_reason: string | null;
  cancelled_at: Date | null;
  completed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface ServiceOrderItemRow extends RowDataPacket {
  id: number;
  service_order_id: number;
  service_id: number;
  service_option_id: number | null;
  service_code_snapshot: string;
  service_name_snapshot: string;
  option_name_snapshot: string | null;
  unit_label_snapshot: string;
  quantity: string;
  unit_price: string;
  line_total: string;
  duration_minutes_snapshot: number;
}

interface ServiceOrderAddressRow extends RowDataPacket {
  service_order_id: number;
  source_address_id: number | null;
  contact_name: string;
  contact_phone: string;
  province_name: string;
  district_name: string;
  ward_name: string;
  street_address: string;
  full_address: string;
}

interface ProductOrderRow extends RowDataPacket {
  id: number;
  order_code: string;
  idempotency_key: string;
  customer_id: number;
  subtotal_amount: string;
  shipping_fee: string;
  discount_amount: string;
  total_amount: string;
  currency: string;
  order_status: string;
  payment_status: OrderPaymentStatus;
  payment_method: PaymentMethodCode;
  customer_note: string | null;
  cancellation_reason: string | null;
  shipped_at: Date | null;
  delivered_at: Date | null;
  cancelled_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface ProductOrderItemRow extends RowDataPacket {
  id: number;
  product_order_id: number;
  product_id: number;
  variant_id: number | null;
  sku_snapshot: string;
  product_name_snapshot: string;
  variant_name_snapshot: string | null;
  unit_label_snapshot: string;
  quantity: number;
  unit_price: string;
  line_total: string;
}

interface ProductOrderAddressRow extends RowDataPacket {
  product_order_id: number;
  source_address_id: number | null;
  recipient_name: string;
  recipient_phone: string;
  province_name: string;
  district_name: string;
  ward_name: string;
  street_address: string;
  full_address: string;
  delivery_note: string | null;
}

interface StatusHistoryRow extends RowDataPacket {
  id: number;
  from_status: string | null;
  to_status: string;
  actor_type: 'CUSTOMER' | 'STAFF' | 'ADMIN' | 'SYSTEM';
  actor_user_id: number | null;
  reason: string | null;
  created_at: Date;
}

function toFixedDecimal(val: string | number): string {
  return Number(val).toFixed(2);
}

function generateOrderCode(prefix: string): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

function normalizeServiceStatus(status: string): ServiceOrderStatus {
  if (status === 'PENDING_CONFIRMATION') return 'PENDING';
  return status as ServiceOrderStatus;
}

function normalizeProductStatus(status: string): ProductOrderStatus {
  if (status === 'PENDING_CONFIRMATION') return 'PENDING';
  if (status === 'PACKING') return 'PROCESSING';
  if (status === 'SHIPPING') return 'SHIPPED';
  if (status === 'COMPLETED') return 'DELIVERED';
  return status as ProductOrderStatus;
}

export interface CreateServiceOrderRecord {
  customerId: number;
  idempotencyKey: string;
  scheduledStartAt: Date;
  scheduledEndAt: Date;
  estimatedDurationMinutes: number;
  requiredStaffCount: number;
  subtotalAmount: string;
  discountAmount: string;
  totalAmount: string;
  currency: string;
  paymentMethod: PaymentMethodCode;
  customerNote: string | null;
  items: Array<{
    serviceId: number;
    serviceOptionId: number | null;
    serviceCodeSnapshot: string;
    serviceNameSnapshot: string;
    optionNameSnapshot: string | null;
    unitLabelSnapshot: string;
    quantity: string;
    unitPrice: string;
    lineTotal: string;
    durationMinutesSnapshot: number;
  }>;
  address: ServiceOrderAddressDto;
}

export interface CreateProductOrderRecord {
  customerId: number;
  idempotencyKey: string;
  subtotalAmount: string;
  shippingFee: string;
  discountAmount: string;
  totalAmount: string;
  currency: string;
  paymentMethod: PaymentMethodCode;
  customerNote: string | null;
  items: Array<{
    productId: number;
    variantId: number | null;
    skuSnapshot: string;
    productNameSnapshot: string;
    variantNameSnapshot: string | null;
    unitLabelSnapshot: string;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
  }>;
  address: ProductOrderAddressDto;
  reservations?: Array<{
    reservationId: number;
    reservationCode: string;
    sku: string;
    quantity: number;
    status: 'RESERVED' | 'COMMITTED' | 'RELEASED' | 'EXPIRED';
    idempotencyKey: string;
  }>;
}

export class OrderRepository {
  private readonly db: IsolatedMysqlDatabase;

  constructor(db: IsolatedMysqlDatabase) {
    this.db = db;
  }

  private mapServiceOrder(
    row: ServiceOrderRow,
    items: ServiceOrderItemDto[],
    address: ServiceOrderAddressDto | null,
    statusHistory?: OrderStatusHistoryDto[],
  ): ServiceOrderDto {
    return {
      id: Number(row.id),
      orderCode: String(row.order_code),
      idempotencyKey: String(row.idempotency_key),
      customerId: Number(row.customer_id),
      scheduledStartAt: new Date(row.scheduled_start_at).toISOString(),
      scheduledEndAt: new Date(row.scheduled_end_at).toISOString(),
      estimatedDurationMinutes: Number(row.estimated_duration_minutes),
      requiredStaffCount: Number(row.required_staff_count),
      subtotalAmount: toFixedDecimal(row.subtotal_amount),
      discountAmount: toFixedDecimal(row.discount_amount),
      totalAmount: toFixedDecimal(row.total_amount),
      currency: String(row.currency),
      orderStatus: normalizeServiceStatus(String(row.order_status)),
      paymentStatus: row.payment_status,
      paymentMethod: row.payment_method,
      customerNote: row.customer_note === null ? null : String(row.customer_note),
      cancellationReason: row.cancellation_reason === null ? null : String(row.cancellation_reason),
      cancelledAt: row.cancelled_at === null ? null : new Date(row.cancelled_at).toISOString(),
      completedAt: row.completed_at === null ? null : new Date(row.completed_at).toISOString(),
      items,
      address,
      ...(statusHistory ? { statusHistory } : {}),
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapServiceItem(row: ServiceOrderItemRow): ServiceOrderItemDto {
    return {
      id: Number(row.id),
      serviceId: Number(row.service_id),
      serviceOptionId: row.service_option_id === null ? null : Number(row.service_option_id),
      serviceCodeSnapshot: String(row.service_code_snapshot),
      serviceNameSnapshot: String(row.service_name_snapshot),
      optionNameSnapshot:
        row.option_name_snapshot === null ? null : String(row.option_name_snapshot),
      unitLabelSnapshot: String(row.unit_label_snapshot),
      quantity: toFixedDecimal(row.quantity),
      unitPrice: toFixedDecimal(row.unit_price),
      lineTotal: toFixedDecimal(row.line_total),
      durationMinutesSnapshot: Number(row.duration_minutes_snapshot),
    };
  }

  private mapServiceAddress(row: ServiceOrderAddressRow): ServiceOrderAddressDto {
    return {
      sourceAddressId: row.source_address_id === null ? null : Number(row.source_address_id),
      contactName: String(row.contact_name),
      contactPhone: String(row.contact_phone),
      provinceName: String(row.province_name),
      districtName: String(row.district_name),
      wardName: String(row.ward_name),
      streetAddress: String(row.street_address),
      fullAddress: String(row.full_address),
    };
  }

  private mapProductOrder(
    row: ProductOrderRow,
    items: ProductOrderItemDto[],
    address: ProductOrderAddressDto | null,
    statusHistory?: OrderStatusHistoryDto[],
  ): ProductOrderDto {
    return {
      id: Number(row.id),
      orderCode: String(row.order_code),
      idempotencyKey: String(row.idempotency_key),
      customerId: Number(row.customer_id),
      subtotalAmount: toFixedDecimal(row.subtotal_amount),
      shippingFee: toFixedDecimal(row.shipping_fee),
      discountAmount: toFixedDecimal(row.discount_amount),
      totalAmount: toFixedDecimal(row.total_amount),
      currency: String(row.currency),
      orderStatus: normalizeProductStatus(String(row.order_status)),
      paymentStatus: row.payment_status,
      paymentMethod: row.payment_method,
      customerNote: row.customer_note === null ? null : String(row.customer_note),
      cancellationReason: row.cancellation_reason === null ? null : String(row.cancellation_reason),
      shippedAt: row.shipped_at === null ? null : new Date(row.shipped_at).toISOString(),
      deliveredAt: row.delivered_at === null ? null : new Date(row.delivered_at).toISOString(),
      cancelledAt: row.cancelled_at === null ? null : new Date(row.cancelled_at).toISOString(),
      items,
      address,
      ...(statusHistory ? { statusHistory } : {}),
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapProductItem(row: ProductOrderItemRow): ProductOrderItemDto {
    return {
      id: Number(row.id),
      productId: Number(row.product_id),
      variantId: row.variant_id === null ? null : Number(row.variant_id),
      skuSnapshot: String(row.sku_snapshot),
      productNameSnapshot: String(row.product_name_snapshot),
      variantNameSnapshot:
        row.variant_name_snapshot === null ? null : String(row.variant_name_snapshot),
      unitLabelSnapshot: String(row.unit_label_snapshot),
      quantity: Number(row.quantity),
      unitPrice: toFixedDecimal(row.unit_price),
      lineTotal: toFixedDecimal(row.line_total),
    };
  }

  private mapProductAddress(row: ProductOrderAddressRow): ProductOrderAddressDto {
    return {
      sourceAddressId: row.source_address_id === null ? null : Number(row.source_address_id),
      recipientName: String(row.recipient_name),
      recipientPhone: String(row.recipient_phone),
      provinceName: String(row.province_name),
      districtName: String(row.district_name),
      wardName: String(row.ward_name),
      streetAddress: String(row.street_address),
      fullAddress: String(row.full_address),
      deliveryNote: row.delivery_note === null ? null : String(row.delivery_note),
    };
  }

  private mapHistory(row: StatusHistoryRow): OrderStatusHistoryDto {
    return {
      id: Number(row.id),
      fromStatus: row.from_status === null ? null : String(row.from_status),
      toStatus: String(row.to_status),
      actorType: row.actor_type,
      actorUserId: row.actor_user_id === null ? null : Number(row.actor_user_id),
      reason: row.reason === null ? null : String(row.reason),
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  private async loadServiceOrderDetails(
    conn: PoolConnection | IsolatedMysqlDatabase,
    orderRow: ServiceOrderRow,
    includeHistory = true,
  ): Promise<ServiceOrderDto> {
    const orderId = Number(orderRow.id);
    const exec =
      'queryRows' in conn
        ? <T extends RowDataPacket[]>(sql: string, params: (string | number | null)[]) =>
            conn.queryRows<T>(sql, params)
        : async <T extends RowDataPacket[]>(sql: string, params: (string | number | null)[]) => {
            const [rows] = await conn.execute<T>(sql, params);
            return rows;
          };

    const [itemRows, addrRows, histRows] = await Promise.all([
      exec<ServiceOrderItemRow[]>(
        `SELECT id, service_order_id, service_id, service_option_id, service_code_snapshot,
                service_name_snapshot, option_name_snapshot, unit_label_snapshot,
                quantity, unit_price, line_total, duration_minutes_snapshot
         FROM service_order_items WHERE service_order_id = ? ORDER BY id ASC`,
        [orderId],
      ),
      exec<ServiceOrderAddressRow[]>(
        `SELECT service_order_id, source_address_id, contact_name, contact_phone,
                province_name, district_name, ward_name, street_address, full_address
         FROM service_order_addresses WHERE service_order_id = ? LIMIT 1`,
        [orderId],
      ),
      includeHistory
        ? exec<StatusHistoryRow[]>(
            `SELECT id, from_status, to_status, actor_type, actor_user_id, reason, created_at
             FROM service_order_status_history WHERE service_order_id = ? ORDER BY id ASC`,
            [orderId],
          )
        : Promise.resolve([] as StatusHistoryRow[]),
    ]);

    return this.mapServiceOrder(
      orderRow,
      itemRows.map((i) => this.mapServiceItem(i)),
      addrRows.length > 0 ? this.mapServiceAddress(addrRows[0]) : null,
      includeHistory ? histRows.map((h) => this.mapHistory(h)) : undefined,
    );
  }

  private async loadProductOrderDetails(
    conn: PoolConnection | IsolatedMysqlDatabase,
    orderRow: ProductOrderRow,
    includeHistory = true,
  ): Promise<ProductOrderDto> {
    const orderId = Number(orderRow.id);
    const exec =
      'queryRows' in conn
        ? <T extends RowDataPacket[]>(sql: string, params: (string | number | null)[]) =>
            conn.queryRows<T>(sql, params)
        : async <T extends RowDataPacket[]>(sql: string, params: (string | number | null)[]) => {
            const [rows] = await conn.execute<T>(sql, params);
            return rows;
          };

    const [itemRows, addrRows, histRows] = await Promise.all([
      exec<ProductOrderItemRow[]>(
        `SELECT id, product_order_id, product_id, variant_id, sku_snapshot,
                product_name_snapshot, variant_name_snapshot, unit_label_snapshot,
                quantity, unit_price, line_total
         FROM product_order_items WHERE product_order_id = ? ORDER BY id ASC`,
        [orderId],
      ),
      exec<ProductOrderAddressRow[]>(
        `SELECT product_order_id, source_address_id, recipient_name, recipient_phone,
                province_name, district_name, ward_name, street_address, full_address, delivery_note
         FROM product_order_addresses WHERE product_order_id = ? LIMIT 1`,
        [orderId],
      ),
      includeHistory
        ? exec<StatusHistoryRow[]>(
            `SELECT id, from_status, to_status, actor_type, actor_user_id, reason, created_at
             FROM product_order_status_history WHERE product_order_id = ? ORDER BY id ASC`,
            [orderId],
          )
        : Promise.resolve([] as StatusHistoryRow[]),
    ]);

    return this.mapProductOrder(
      orderRow,
      itemRows.map((i) => this.mapProductItem(i)),
      addrRows.length > 0 ? this.mapProductAddress(addrRows[0]) : null,
      includeHistory ? histRows.map((h) => this.mapHistory(h)) : undefined,
    );
  }

  // ---------------------------------------------------------------------------
  // Service Orders
  // ---------------------------------------------------------------------------

  public async findServiceOrderByIdempotencyKey(
    customerId: number,
    idempotencyKey: string,
  ): Promise<ServiceOrderDto | null> {
    const rows = await this.db.queryRows<ServiceOrderRow[]>(
      `SELECT * FROM service_orders WHERE customer_id = ? AND idempotency_key = ? LIMIT 1`,
      [customerId, idempotencyKey],
    );
    if (rows.length === 0) return null;
    return this.loadServiceOrderDetails(this.db, rows[0], true);
  }

  public async createServiceOrder(
    record: CreateServiceOrderRecord,
  ): Promise<{ order: ServiceOrderDto; created: boolean }> {
    try {
      const order = await this.db.withTransaction(async (conn) => {
        const orderCode = generateOrderCode('SVO');
        const [result] = await conn.execute<ResultSetHeader>(
          `INSERT INTO service_orders (
             order_code, idempotency_key, customer_id,
             scheduled_start_at, scheduled_end_at, estimated_duration_minutes,
             required_staff_count, subtotal_amount, discount_amount, total_amount,
             currency, order_status, payment_status, payment_method, customer_note
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 'UNPAID', ?, ?)`,
          [
            orderCode,
            record.idempotencyKey,
            record.customerId,
            record.scheduledStartAt,
            record.scheduledEndAt,
            record.estimatedDurationMinutes,
            record.requiredStaffCount,
            record.subtotalAmount,
            record.discountAmount,
            record.totalAmount,
            record.currency,
            record.paymentMethod,
            record.customerNote,
          ],
        );
        const orderId = result.insertId;

        for (const item of record.items) {
          await conn.execute(
            `INSERT INTO service_order_items (
               service_order_id, service_id, service_option_id,
               service_code_snapshot, service_name_snapshot, option_name_snapshot,
               unit_label_snapshot, quantity, unit_price, line_total, duration_minutes_snapshot
             )
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              orderId,
              item.serviceId,
              item.serviceOptionId,
              item.serviceCodeSnapshot,
              item.serviceNameSnapshot,
              item.optionNameSnapshot,
              item.unitLabelSnapshot,
              item.quantity,
              item.unitPrice,
              item.lineTotal,
              item.durationMinutesSnapshot,
            ],
          );
        }

        await conn.execute(
          `INSERT INTO service_order_addresses (
             service_order_id, source_address_id, contact_name, contact_phone,
             province_name, district_name, ward_name, street_address, full_address
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            orderId,
            record.address.sourceAddressId,
            record.address.contactName,
            record.address.contactPhone,
            record.address.provinceName,
            record.address.districtName,
            record.address.wardName,
            record.address.streetAddress,
            record.address.fullAddress,
          ],
        );

        await conn.execute(
          `INSERT INTO service_order_status_history (
             service_order_id, from_status, to_status, actor_type, actor_user_id, reason
           )
           VALUES (?, NULL, 'PENDING', 'CUSTOMER', ?, 'Service order created')`,
          [orderId, record.customerId],
        );

        const [orderRows] = await conn.execute<ServiceOrderRow[]>(
          'SELECT * FROM service_orders WHERE id = ? LIMIT 1',
          [orderId],
        );
        return this.loadServiceOrderDetails(conn, orderRows[0], true);
      });
      return { order, created: true };
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
      if (code === 'ER_DUP_ENTRY') {
        const existing = await this.findServiceOrderByIdempotencyKey(
          record.customerId,
          record.idempotencyKey,
        );
        if (existing) {
          return { order: existing, created: false };
        }
      }
      throw err;
    }
  }

  public async listServiceOrders(
    query: ListOrdersQuery<ServiceOrderStatus>,
    filter: { customerId?: number; staffId?: number } = {},
  ): Promise<{ items: ServiceOrderDto[]; meta: PaginationMeta }> {
    const conditions: string[] = ['1 = 1'];
    const params: (string | number)[] = [];
    let joinSql = '';

    if (filter.customerId !== undefined) {
      conditions.push('o.customer_id = ?');
      params.push(filter.customerId);
    }

    if (filter.staffId !== undefined) {
      joinSql =
        "INNER JOIN service_order_assignments a ON a.service_order_id = o.id AND a.staff_id = ? AND a.assignment_status IN ('ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED')";
      params.push(filter.staffId);
    }

    if (query.status) {
      conditions.push('o.order_status = ?');
      params.push(query.status);
    }

    const whereSql = conditions.join(' AND ');
    const countRows = await this.db.queryRows<RowDataPacket[]>(
      `SELECT COUNT(DISTINCT o.id) AS total FROM service_orders o ${joinSql} WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const offset = (query.page - 1) * query.limit;

    const orderRows = await this.db.queryRows<ServiceOrderRow[]>(
      `SELECT DISTINCT o.* FROM service_orders o ${joinSql}
       WHERE ${whereSql}
       ORDER BY o.created_at ${query.sortOrder}, o.id ${query.sortOrder}
       LIMIT ${Number(query.limit)} OFFSET ${Number(offset)}`,
      params,
    );

    const items = await Promise.all(
      orderRows.map((row) => this.loadServiceOrderDetails(this.db, row, false)),
    );

    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  public async getServiceOrderById(orderId: number, customerId?: number): Promise<ServiceOrderDto> {
    const sql =
      customerId !== undefined
        ? 'SELECT * FROM service_orders WHERE id = ? AND customer_id = ? LIMIT 1'
        : 'SELECT * FROM service_orders WHERE id = ? LIMIT 1';
    const params = customerId !== undefined ? [orderId, customerId] : [orderId];
    const rows = await this.db.queryRows<ServiceOrderRow[]>(sql, params);
    if (rows.length === 0) {
      throw new AppHttpError(404, 'ORDER_NOT_FOUND', 'Service order not found.');
    }
    return this.loadServiceOrderDetails(this.db, rows[0], true);
  }

  public async cancelServiceOrder(
    orderId: number,
    customerId: number,
    reason: string | null,
  ): Promise<ServiceOrderDto> {
    return this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<ServiceOrderRow[]>(
        'SELECT * FROM service_orders WHERE id = ? AND customer_id = ? FOR UPDATE',
        [orderId, customerId],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'ORDER_NOT_FOUND', 'Service order not found.');
      }
      const currentStatus = normalizeServiceStatus(String(rows[0].order_status));
      if (currentStatus !== 'PENDING' && currentStatus !== 'CONFIRMED') {
        throw new AppHttpError(
          400,
          'INVALID_ORDER_TRANSITION',
          `Cannot cancel service order in "${currentStatus}" status.`,
        );
      }

      await conn.execute(
        `UPDATE service_orders
         SET order_status = 'CANCELLED',
             cancellation_reason = ?,
             cancelled_at = UTC_TIMESTAMP(3)
         WHERE id = ?`,
        [reason, orderId],
      );

      await conn.execute(
        `INSERT INTO service_order_status_history (
           service_order_id, from_status, to_status, actor_type, actor_user_id, reason
         )
         VALUES (?, ?, 'CANCELLED', 'CUSTOMER', ?, ?)`,
        [orderId, currentStatus, customerId, reason ?? 'Cancelled by customer'],
      );

      const [updatedRows] = await conn.execute<ServiceOrderRow[]>(
        'SELECT * FROM service_orders WHERE id = ? LIMIT 1',
        [orderId],
      );
      return this.loadServiceOrderDetails(conn, updatedRows[0], true);
    });
  }

  public async updateServiceOrderStatusByAdmin(
    orderId: number,
    targetStatus: ServiceOrderStatus,
    adminUserId: number,
    reason: string | null,
  ): Promise<ServiceOrderDto> {
    return this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<ServiceOrderRow[]>(
        'SELECT * FROM service_orders WHERE id = ? FOR UPDATE',
        [orderId],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'ORDER_NOT_FOUND', 'Service order not found.');
      }
      const currentStatus = normalizeServiceStatus(String(rows[0].order_status));
      const allowed = SERVICE_TRANSITIONS[currentStatus] ?? [];
      if (!allowed.includes(targetStatus)) {
        throw new AppHttpError(
          400,
          'INVALID_ORDER_TRANSITION',
          `Invalid transition from "${currentStatus}" to "${targetStatus}".`,
        );
      }

      const extraSet =
        targetStatus === 'COMPLETED'
          ? ', completed_at = UTC_TIMESTAMP(3)'
          : targetStatus === 'CANCELLED'
            ? ', cancelled_at = UTC_TIMESTAMP(3), cancellation_reason = ?'
            : '';
      const updateParams: (string | number | null)[] =
        targetStatus === 'CANCELLED' ? [targetStatus, reason, orderId] : [targetStatus, orderId];

      await conn.execute(
        `UPDATE service_orders SET order_status = ?${extraSet} WHERE id = ?`,
        updateParams,
      );

      await conn.execute(
        `INSERT INTO service_order_status_history (
           service_order_id, from_status, to_status, actor_type, actor_user_id, reason
         )
         VALUES (?, ?, ?, 'ADMIN', ?, ?)`,
        [orderId, currentStatus, targetStatus, adminUserId, reason],
      );

      const [updatedRows] = await conn.execute<ServiceOrderRow[]>(
        'SELECT * FROM service_orders WHERE id = ? LIMIT 1',
        [orderId],
      );
      return this.loadServiceOrderDetails(conn, updatedRows[0], true);
    });
  }

  // ---------------------------------------------------------------------------
  // Product Orders
  // ---------------------------------------------------------------------------

  public async findProductOrderByIdempotencyKey(
    customerId: number,
    idempotencyKey: string,
  ): Promise<ProductOrderDto | null> {
    const rows = await this.db.queryRows<ProductOrderRow[]>(
      `SELECT * FROM product_orders WHERE customer_id = ? AND idempotency_key = ? LIMIT 1`,
      [customerId, idempotencyKey],
    );
    if (rows.length === 0) return null;
    return this.loadProductOrderDetails(this.db, rows[0], true);
  }

  public async createProductOrder(
    record: CreateProductOrderRecord,
  ): Promise<{ order: ProductOrderDto; created: boolean }> {
    try {
      const order = await this.db.withTransaction(async (conn) => {
        const orderCode = generateOrderCode('PDO');
        const [result] = await conn.execute<ResultSetHeader>(
          `INSERT INTO product_orders (
             order_code, idempotency_key, customer_id,
             subtotal_amount, shipping_fee, discount_amount, total_amount,
             currency, order_status, payment_status, payment_method, customer_note
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 'UNPAID', ?, ?)`,
          [
            orderCode,
            record.idempotencyKey,
            record.customerId,
            record.subtotalAmount,
            record.shippingFee,
            record.discountAmount,
            record.totalAmount,
            record.currency,
            record.paymentMethod,
            record.customerNote,
          ],
        );
        const orderId = result.insertId;

        for (const item of record.items) {
          await conn.execute(
            `INSERT INTO product_order_items (
               product_order_id, product_id, variant_id, sku_snapshot,
               product_name_snapshot, variant_name_snapshot, unit_label_snapshot,
               quantity, unit_price, line_total
             )
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              orderId,
              item.productId,
              item.variantId,
              item.skuSnapshot,
              item.productNameSnapshot,
              item.variantNameSnapshot,
              item.unitLabelSnapshot,
              item.quantity,
              item.unitPrice,
              item.lineTotal,
            ],
          );
        }

        await conn.execute(
          `INSERT INTO product_order_addresses (
             product_order_id, source_address_id, recipient_name, recipient_phone,
             province_name, district_name, ward_name, street_address, full_address, delivery_note
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            orderId,
            record.address.sourceAddressId,
            record.address.recipientName,
            record.address.recipientPhone,
            record.address.provinceName,
            record.address.districtName,
            record.address.wardName,
            record.address.streetAddress,
            record.address.fullAddress,
            record.address.deliveryNote,
          ],
        );

        await conn.execute(
          `INSERT INTO product_order_status_history (
             product_order_id, from_status, to_status, actor_type, actor_user_id, reason
           )
           VALUES (?, NULL, 'PENDING', 'CUSTOMER', ?, 'Product order created')`,
          [orderId, record.customerId],
        );

        if (record.reservations && record.reservations.length > 0) {
          for (const resv of record.reservations) {
            await conn.execute(
              `INSERT INTO product_order_inventory_reservations (
                 product_order_id, reservation_id, reservation_code, sku, quantity, status, idempotency_key
               )
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [
                orderId,
                resv.reservationId,
                resv.reservationCode,
                resv.sku,
                resv.quantity,
                resv.status,
                resv.idempotencyKey,
              ],
            );
          }
        }

        const [orderRows] = await conn.execute<ProductOrderRow[]>(
          'SELECT * FROM product_orders WHERE id = ? LIMIT 1',
          [orderId],
        );
        return this.loadProductOrderDetails(conn, orderRows[0], true);
      });
      return { order, created: true };
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
      if (code === 'ER_DUP_ENTRY') {
        const existing = await this.findProductOrderByIdempotencyKey(
          record.customerId,
          record.idempotencyKey,
        );
        if (existing) {
          return { order: existing, created: false };
        }
      }
      throw err;
    }
  }

  public async listProductOrders(
    query: ListOrdersQuery<ProductOrderStatus>,
    customerId?: number,
  ): Promise<{ items: ProductOrderDto[]; meta: PaginationMeta }> {
    const conditions: string[] = ['1 = 1'];
    const params: (string | number)[] = [];

    if (customerId !== undefined) {
      conditions.push('customer_id = ?');
      params.push(customerId);
    }

    if (query.status) {
      conditions.push('order_status = ?');
      params.push(query.status);
    }

    const whereSql = conditions.join(' AND ');
    const countRows = await this.db.queryRows<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM product_orders WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const offset = (query.page - 1) * query.limit;

    const orderRows = await this.db.queryRows<ProductOrderRow[]>(
      `SELECT * FROM product_orders
       WHERE ${whereSql}
       ORDER BY created_at ${query.sortOrder}, id ${query.sortOrder}
       LIMIT ${Number(query.limit)} OFFSET ${Number(offset)}`,
      params,
    );

    const items = await Promise.all(
      orderRows.map((row) => this.loadProductOrderDetails(this.db, row, false)),
    );

    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  public async getProductOrderById(orderId: number, customerId?: number): Promise<ProductOrderDto> {
    const sql =
      customerId !== undefined
        ? 'SELECT * FROM product_orders WHERE id = ? AND customer_id = ? LIMIT 1'
        : 'SELECT * FROM product_orders WHERE id = ? LIMIT 1';
    const params = customerId !== undefined ? [orderId, customerId] : [orderId];
    const rows = await this.db.queryRows<ProductOrderRow[]>(sql, params);
    if (rows.length === 0) {
      throw new AppHttpError(404, 'ORDER_NOT_FOUND', 'Product order not found.');
    }
    return this.loadProductOrderDetails(this.db, rows[0], true);
  }

  public async cancelProductOrder(
    orderId: number,
    customerId: number,
    reason: string | null,
  ): Promise<ProductOrderDto> {
    return this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<ProductOrderRow[]>(
        'SELECT * FROM product_orders WHERE id = ? AND customer_id = ? FOR UPDATE',
        [orderId, customerId],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'ORDER_NOT_FOUND', 'Product order not found.');
      }
      const currentStatus = normalizeProductStatus(String(rows[0].order_status));
      if (currentStatus !== 'PENDING' && currentStatus !== 'CONFIRMED') {
        throw new AppHttpError(
          400,
          'INVALID_ORDER_TRANSITION',
          `Cannot cancel product order in "${currentStatus}" status.`,
        );
      }

      await conn.execute(
        `UPDATE product_orders
         SET order_status = 'CANCELLED',
             cancellation_reason = ?,
             cancelled_at = UTC_TIMESTAMP(3)
         WHERE id = ?`,
        [reason, orderId],
      );

      await conn.execute(
        `INSERT INTO product_order_status_history (
           product_order_id, from_status, to_status, actor_type, actor_user_id, reason
         )
         VALUES (?, ?, 'CANCELLED', 'CUSTOMER', ?, ?)`,
        [orderId, currentStatus, customerId, reason ?? 'Cancelled by customer'],
      );

      const [updatedRows] = await conn.execute<ProductOrderRow[]>(
        'SELECT * FROM product_orders WHERE id = ? LIMIT 1',
        [orderId],
      );
      return this.loadProductOrderDetails(conn, updatedRows[0], true);
    });
  }

  public async updateProductOrderStatusByAdmin(
    orderId: number,
    targetStatus: ProductOrderStatus,
    adminUserId: number,
    reason: string | null,
  ): Promise<ProductOrderDto> {
    return this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<ProductOrderRow[]>(
        'SELECT * FROM product_orders WHERE id = ? FOR UPDATE',
        [orderId],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'ORDER_NOT_FOUND', 'Product order not found.');
      }
      const currentStatus = normalizeProductStatus(String(rows[0].order_status));
      const allowed = PRODUCT_TRANSITIONS[currentStatus] ?? [];
      if (!allowed.includes(targetStatus)) {
        throw new AppHttpError(
          400,
          'INVALID_ORDER_TRANSITION',
          `Invalid transition from "${currentStatus}" to "${targetStatus}".`,
        );
      }

      const extraSet =
        targetStatus === 'SHIPPED'
          ? ', shipped_at = UTC_TIMESTAMP(3)'
          : targetStatus === 'DELIVERED'
            ? ', delivered_at = UTC_TIMESTAMP(3)'
            : targetStatus === 'CANCELLED'
              ? ', cancelled_at = UTC_TIMESTAMP(3), cancellation_reason = ?'
              : '';
      const updateParams: (string | number | null)[] =
        targetStatus === 'CANCELLED' ? [targetStatus, reason, orderId] : [targetStatus, orderId];

      await conn.execute(
        `UPDATE product_orders SET order_status = ?${extraSet} WHERE id = ?`,
        updateParams,
      );

      await conn.execute(
        `INSERT INTO product_order_status_history (
           product_order_id, from_status, to_status, actor_type, actor_user_id, reason
         )
         VALUES (?, ?, ?, 'ADMIN', ?, ?)`,
        [orderId, currentStatus, targetStatus, adminUserId, reason],
      );

      const [updatedRows] = await conn.execute<ProductOrderRow[]>(
        'SELECT * FROM product_orders WHERE id = ? LIMIT 1',
        [orderId],
      );
      return this.loadProductOrderDetails(conn, updatedRows[0], true);
    });
  }

  // ---------------------------------------------------------------------------
  // Inventory Reservation Links & Integration Reconciliation Tasks
  // ---------------------------------------------------------------------------

  public async getProductOrderReservations(productOrderId: number): Promise<
    Array<{
      id: number;
      productOrderId: number;
      reservationId: number;
      reservationCode: string;
      sku: string;
      quantity: number;
      status: 'RESERVED' | 'COMMITTED' | 'RELEASED' | 'EXPIRED';
      idempotencyKey: string;
    }>
  > {
    const rows = await this.db.queryRows<RowDataPacket[]>(
      `SELECT id, product_order_id, reservation_id, reservation_code, sku, quantity, status, idempotency_key
       FROM product_order_inventory_reservations
       WHERE product_order_id = ?
       ORDER BY id ASC`,
      [productOrderId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      productOrderId: Number(r.product_order_id),
      reservationId: Number(r.reservation_id),
      reservationCode: String(r.reservation_code),
      sku: String(r.sku),
      quantity: Number(r.quantity),
      status: String(r.status) as 'RESERVED' | 'COMMITTED' | 'RELEASED' | 'EXPIRED',
      idempotencyKey: String(r.idempotency_key),
    }));
  }

  public async updateProductOrderReservationStatus(
    reservationId: number,
    status: 'RESERVED' | 'COMMITTED' | 'RELEASED' | 'EXPIRED',
  ): Promise<void> {
    await this.db.executeMutation(
      'UPDATE product_order_inventory_reservations SET status = ? WHERE reservation_id = ?',
      [status, reservationId],
    );
  }

  public async recordIntegrationTask(params: {
    taskType: 'RELEASE_RESERVATION';
    productOrderId: number | null;
    reservationId: number;
    reason: string;
    lastError: string | null;
  }): Promise<number> {
    const res = await this.db.executeMutation(
      `INSERT INTO order_integration_tasks (task_type, product_order_id, reservation_id, reason, status, attempts, last_error)
       VALUES (?, ?, ?, ?, 'PENDING', 0, ?)`,
      [
        params.taskType,
        params.productOrderId,
        params.reservationId,
        params.reason,
        params.lastError,
      ],
    );
    return res.insertId;
  }

  public async listPendingIntegrationTasks(): Promise<
    Array<{
      id: number;
      taskType: string;
      productOrderId: number | null;
      reservationId: number;
      reason: string;
      attempts: number;
    }>
  > {
    const rows = await this.db.queryRows<RowDataPacket[]>(
      `SELECT id, task_type, product_order_id, reservation_id, reason, attempts
       FROM order_integration_tasks
       WHERE status = 'PENDING'
       ORDER BY id ASC
       LIMIT 100`,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      taskType: String(r.task_type),
      productOrderId: r.product_order_id === null ? null : Number(r.product_order_id),
      reservationId: Number(r.reservation_id),
      reason: String(r.reason),
      attempts: Number(r.attempts),
    }));
  }

  public async markIntegrationTaskResult(
    taskId: number,
    status: 'PENDING' | 'COMPLETED' | 'FAILED',
    lastError: string | null,
  ): Promise<void> {
    await this.db.executeMutation(
      `UPDATE order_integration_tasks
       SET status = ?, attempts = attempts + 1, last_error = ?
       WHERE id = ?`,
      [status, lastError ? lastError.slice(0, 500) : null, taskId],
    );
  }

  public async updateOrderPaymentStatus(
    orderType: 'SERVICE_ORDER' | 'PRODUCT_ORDER',
    orderId: number,
    paymentStatus: OrderPaymentStatus,
  ): Promise<void> {
    const table = orderType === 'SERVICE_ORDER' ? 'service_orders' : 'product_orders';
    await this.db.executeMutation(`UPDATE ${table} SET payment_status = ? WHERE id = ?`, [
      paymentStatus,
      orderId,
    ]);
  }

  public async getAdminAnalytics(rangeStart: Date): Promise<{
    serviceOrders: {
      total: number;
      awaitingAssignment: number;
      inProgress: number;
      completed: number;
      completionRate: number;
      byStatus: Record<string, number>;
      topServices: Array<{ serviceName: string; orderCount: number; revenue: string }>;
    };
    productOrders: {
      total: number;
      byStatus: Record<string, number>;
      topProducts: Array<{
        productName: string;
        sku: string;
        quantitySold: number;
        revenue: string;
      }>;
    };
    dailyOrders: Array<{ date: string; serviceCount: number; productCount: number }>;
  }> {
    const [svcStatusRows, prodStatusRows, topSvcRows, topProdRows, svcDailyRows, prodDailyRows] =
      await Promise.all([
        this.db.queryRows<RowDataPacket[]>(
          `SELECT order_status, COUNT(*) AS cnt
           FROM service_orders
           WHERE created_at >= ?
           GROUP BY order_status`,
          [rangeStart],
        ),
        this.db.queryRows<RowDataPacket[]>(
          `SELECT order_status, COUNT(*) AS cnt
           FROM product_orders
           WHERE created_at >= ?
           GROUP BY order_status`,
          [rangeStart],
        ),
        this.db.queryRows<RowDataPacket[]>(
          `SELECT i.service_name_snapshot AS service_name,
                  COUNT(DISTINCT i.service_order_id) AS order_count,
                  COALESCE(SUM(i.line_total), 0) AS revenue
           FROM service_order_items i
           INNER JOIN service_orders o ON o.id = i.service_order_id
           WHERE o.created_at >= ? AND o.order_status <> 'CANCELLED'
           GROUP BY i.service_name_snapshot
           ORDER BY order_count DESC, revenue DESC
           LIMIT 5`,
          [rangeStart],
        ),
        this.db.queryRows<RowDataPacket[]>(
          `SELECT i.product_name_snapshot AS product_name,
                  i.sku_snapshot AS sku,
                  COALESCE(SUM(i.quantity), 0) AS qty_sold,
                  COALESCE(SUM(i.line_total), 0) AS revenue
           FROM product_order_items i
           INNER JOIN product_orders o ON o.id = i.product_order_id
           WHERE o.created_at >= ? AND o.order_status <> 'CANCELLED'
           GROUP BY i.product_name_snapshot, i.sku_snapshot
           ORDER BY qty_sold DESC, revenue DESC
           LIMIT 5`,
          [rangeStart],
        ),
        this.db.queryRows<RowDataPacket[]>(
          `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day, COUNT(*) AS cnt
           FROM service_orders
           WHERE created_at >= ?
           GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
           ORDER BY day ASC`,
          [rangeStart],
        ),
        this.db.queryRows<RowDataPacket[]>(
          `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day, COUNT(*) AS cnt
           FROM product_orders
           WHERE created_at >= ?
           GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
           ORDER BY day ASC`,
          [rangeStart],
        ),
      ]);

    const svcByStatus: Record<string, number> = {};
    let svcTotal = 0;
    for (const r of svcStatusRows) {
      const st = String(r.order_status);
      const cnt = Number(r.cnt);
      svcByStatus[st] = cnt;
      svcTotal += cnt;
    }

    const awaitingAssignment = (svcByStatus.PENDING ?? 0) + (svcByStatus.CONFIRMED ?? 0);
    const inProgress = svcByStatus.IN_PROGRESS ?? 0;
    const completed = svcByStatus.COMPLETED ?? 0;
    const completionRate = svcTotal > 0 ? Math.round((completed / svcTotal) * 1000) / 10 : 0;

    const prodByStatus: Record<string, number> = {};
    let prodTotal = 0;
    for (const r of prodStatusRows) {
      const st = String(r.order_status);
      const cnt = Number(r.cnt);
      prodByStatus[st] = cnt;
      prodTotal += cnt;
    }

    const dailyMap = new Map<
      string,
      { date: string; serviceCount: number; productCount: number }
    >();
    for (const r of svcDailyRows) {
      const day = String(r.day);
      dailyMap.set(day, { date: day, serviceCount: Number(r.cnt), productCount: 0 });
    }
    for (const r of prodDailyRows) {
      const day = String(r.day);
      const existing = dailyMap.get(day) ?? { date: day, serviceCount: 0, productCount: 0 };
      existing.productCount = Number(r.cnt);
      dailyMap.set(day, existing);
    }

    return {
      serviceOrders: {
        total: svcTotal,
        awaitingAssignment,
        inProgress,
        completed,
        completionRate,
        byStatus: svcByStatus,
        topServices: topSvcRows.map((r) => ({
          serviceName: String(r.service_name),
          orderCount: Number(r.order_count),
          revenue: Number(r.revenue).toFixed(2),
        })),
      },
      productOrders: {
        total: prodTotal,
        byStatus: prodByStatus,
        topProducts: topProdRows.map((r) => ({
          productName: String(r.product_name),
          sku: String(r.sku),
          quantitySold: Number(r.qty_sold),
          revenue: Number(r.revenue).toFixed(2),
        })),
      },
      dailyOrders: [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    };
  }
}
