import { randomUUID } from 'node:crypto';
import {
  AppHttpError,
  type IsolatedMysqlDatabase,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from '@cleanhome/shared';

export interface InventoryStockSnapshot {
  inventoryItemId: number;
  warehouseId: number;
  sku: string;
  onHandQty: number;
  reservedQty: number;
  availableQty: number;
  version: number;
}

export interface InboundOutboundInput {
  warehouseCode: string;
  sku: string;
  productId: number;
  variantId?: number | null;
  quantity: number;
  idempotencyKey: string;
  referenceType: string;
  referenceId: string;
  actorUserId?: number | null;
  note?: string;
}

export interface ReserveStockInput {
  warehouseCode: string;
  sku: string;
  quantity: number;
  idempotencyKey: string;
  productOrderCode: string;
  productOrderId?: number | null;
  customerId: number;
  ttlMinutes?: number;
}

export interface ReservationResult {
  reservationCode: string;
  status: 'RESERVED' | 'RELEASED' | 'CONSUMED' | 'EXPIRED';
  quantity: number;
  expiresAt: Date;
  stock: InventoryStockSnapshot;
}

interface InventoryItemRow extends RowDataPacket {
  id: number;
  warehouse_id: number;
  sku: string;
  on_hand_qty: number;
  reserved_qty: number;
  available_qty: number;
  version: number;
}

interface ReservationRow extends RowDataPacket {
  id: number;
  reservation_code: string;
  inventory_item_id: number;
  product_order_code: string;
  quantity: number;
  status: 'RESERVED' | 'CONSUMED' | 'RELEASED' | 'EXPIRED';
  expires_at: Date;
}

function assertPositiveInteger(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new AppHttpError(400, 'INVALID_QUANTITY', `${fieldName} must be a positive integer.`);
  }
}

export class InventoryFoundationRepository {
  private readonly db: IsolatedMysqlDatabase;

  constructor(db: IsolatedMysqlDatabase) {
    this.db = db;
  }

  private async resolveWarehouseId(conn: PoolConnection, warehouseCode: string): Promise<number> {
    const [rows] = await conn.execute<RowDataPacket[]>(
      'SELECT id FROM warehouses WHERE code = ? AND status = ? AND deleted_at IS NULL LIMIT 1',
      [warehouseCode, 'ACTIVE'],
    );
    if (rows.length === 0) {
      throw new AppHttpError(
        404,
        'WAREHOUSE_NOT_FOUND',
        `Active warehouse "${warehouseCode}" not found.`,
      );
    }
    return Number(rows[0].id);
  }

  private mapStockRow(row: InventoryItemRow): InventoryStockSnapshot {
    const onHandQty = Number(row.on_hand_qty);
    const reservedQty = Number(row.reserved_qty);
    return {
      inventoryItemId: Number(row.id),
      warehouseId: Number(row.warehouse_id),
      sku: String(row.sku),
      onHandQty,
      reservedQty,
      availableQty: onHandQty - reservedQty,
      version: Number(row.version),
    };
  }

  public async getStockBySku(
    warehouseCode: string,
    sku: string,
  ): Promise<InventoryStockSnapshot | null> {
    const rows = await this.db.queryRows<InventoryItemRow[]>(
      `SELECT i.id, i.warehouse_id, i.sku, i.on_hand_qty, i.reserved_qty, i.available_qty, i.version
       FROM inventory_items i
       INNER JOIN warehouses w ON w.id = i.warehouse_id
       WHERE w.code = ? AND i.sku = ?
       LIMIT 1`,
      [warehouseCode, sku],
    );
    if (rows.length === 0) return null;
    return this.mapStockRow(rows[0]);
  }

  public async recordInboundStock(input: InboundOutboundInput): Promise<InventoryStockSnapshot> {
    assertPositiveInteger(input.quantity, 'quantity');

    return this.db.withTransaction(async (conn) => {
      const warehouseId = await this.resolveWarehouseId(conn, input.warehouseCode);

      const [existingTx] = await conn.execute<RowDataPacket[]>(
        'SELECT id FROM inventory_transactions WHERE idempotency_key = ? LIMIT 1',
        [input.idempotencyKey],
      );
      if (existingTx.length > 0) {
        const [currentRows] = await conn.execute<InventoryItemRow[]>(
          'SELECT id, warehouse_id, sku, on_hand_qty, reserved_qty, available_qty, version FROM inventory_items WHERE warehouse_id = ? AND sku = ? LIMIT 1',
          [warehouseId, input.sku],
        );
        return this.mapStockRow(currentRows[0]);
      }

      await conn.execute(
        `INSERT INTO inventory_items (warehouse_id, product_id, variant_id, sku, on_hand_qty, reserved_qty)
         VALUES (?, ?, ?, ?, 0, 0)
         ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP(3)`,
        [warehouseId, input.productId, input.variantId ?? null, input.sku],
      );

      const [lockedRows] = await conn.execute<InventoryItemRow[]>(
        `SELECT id, warehouse_id, sku, on_hand_qty, reserved_qty, available_qty, version
         FROM inventory_items
         WHERE warehouse_id = ? AND sku = ?
         FOR UPDATE`,
        [warehouseId, input.sku],
      );
      const item = lockedRows[0];
      const beforeOnHand = Number(item.on_hand_qty);
      const afterOnHand = beforeOnHand + input.quantity;
      const reserved = Number(item.reserved_qty);

      await conn.execute(
        'UPDATE inventory_items SET on_hand_qty = ?, version = version + 1 WHERE id = ?',
        [afterOnHand, item.id],
      );

      const txCode = `ITX-IN-${randomUUID().slice(0, 12).toUpperCase()}`;
      const [txHeader] = await conn.execute<ResultSetHeader>(
        `INSERT INTO inventory_transactions (
           transaction_code, idempotency_key, warehouse_id, transaction_type,
           reference_type, reference_id, actor_user_id, note
         )
         VALUES (?, ?, ?, 'INBOUND', ?, ?, ?, ?)`,
        [
          txCode,
          input.idempotencyKey,
          warehouseId,
          input.referenceType,
          input.referenceId,
          input.actorUserId ?? null,
          input.note ?? null,
        ],
      );

      await conn.execute(
        `INSERT INTO stock_movements (
           inventory_transaction_id, inventory_item_id, movement_type,
           quantity, on_hand_before, on_hand_after, reserved_before, reserved_after
         )
         VALUES (?, ?, 'INBOUND', ?, ?, ?, ?, ?)`,
        [txHeader.insertId, item.id, input.quantity, beforeOnHand, afterOnHand, reserved, reserved],
      );

      const [updatedRows] = await conn.execute<InventoryItemRow[]>(
        'SELECT id, warehouse_id, sku, on_hand_qty, reserved_qty, available_qty, version FROM inventory_items WHERE id = ?',
        [item.id],
      );
      return this.mapStockRow(updatedRows[0]);
    });
  }

  public async recordOutboundStock(input: InboundOutboundInput): Promise<InventoryStockSnapshot> {
    assertPositiveInteger(input.quantity, 'quantity');

    return this.db.withTransaction(async (conn) => {
      const warehouseId = await this.resolveWarehouseId(conn, input.warehouseCode);

      const [existingTx] = await conn.execute<RowDataPacket[]>(
        'SELECT id FROM inventory_transactions WHERE idempotency_key = ? LIMIT 1',
        [input.idempotencyKey],
      );
      if (existingTx.length > 0) {
        const [currentRows] = await conn.execute<InventoryItemRow[]>(
          'SELECT id, warehouse_id, sku, on_hand_qty, reserved_qty, available_qty, version FROM inventory_items WHERE warehouse_id = ? AND sku = ? LIMIT 1',
          [warehouseId, input.sku],
        );
        return this.mapStockRow(currentRows[0]);
      }

      const [lockedRows] = await conn.execute<InventoryItemRow[]>(
        `SELECT id, warehouse_id, sku, on_hand_qty, reserved_qty, available_qty, version
         FROM inventory_items
         WHERE warehouse_id = ? AND sku = ?
         FOR UPDATE`,
        [warehouseId, input.sku],
      );
      if (lockedRows.length === 0) {
        throw new AppHttpError(
          404,
          'INVENTORY_ITEM_NOT_FOUND',
          `SKU "${input.sku}" not found in warehouse.`,
        );
      }

      const item = lockedRows[0];
      const beforeOnHand = Number(item.on_hand_qty);
      const reserved = Number(item.reserved_qty);
      const available = beforeOnHand - reserved;

      if (available < input.quantity) {
        throw new AppHttpError(
          409,
          'INSUFFICIENT_AVAILABLE_STOCK',
          `Cannot outbound ${input.quantity} units of ${input.sku}; only ${available} available.`,
        );
      }

      const afterOnHand = beforeOnHand - input.quantity;
      await conn.execute(
        'UPDATE inventory_items SET on_hand_qty = ?, version = version + 1 WHERE id = ?',
        [afterOnHand, item.id],
      );

      const txCode = `ITX-OUT-${randomUUID().slice(0, 12).toUpperCase()}`;
      const [txHeader] = await conn.execute<ResultSetHeader>(
        `INSERT INTO inventory_transactions (
           transaction_code, idempotency_key, warehouse_id, transaction_type,
           reference_type, reference_id, actor_user_id, note
         )
         VALUES (?, ?, ?, 'OUTBOUND', ?, ?, ?, ?)`,
        [
          txCode,
          input.idempotencyKey,
          warehouseId,
          input.referenceType,
          input.referenceId,
          input.actorUserId ?? null,
          input.note ?? null,
        ],
      );

      await conn.execute(
        `INSERT INTO stock_movements (
           inventory_transaction_id, inventory_item_id, movement_type,
           quantity, on_hand_before, on_hand_after, reserved_before, reserved_after
         )
         VALUES (?, ?, 'OUTBOUND', ?, ?, ?, ?, ?)`,
        [txHeader.insertId, item.id, input.quantity, beforeOnHand, afterOnHand, reserved, reserved],
      );

      const [updatedRows] = await conn.execute<InventoryItemRow[]>(
        'SELECT id, warehouse_id, sku, on_hand_qty, reserved_qty, available_qty, version FROM inventory_items WHERE id = ?',
        [item.id],
      );
      return this.mapStockRow(updatedRows[0]);
    });
  }

  /**
   * Reserves stock during checkout using InnoDB row-level `SELECT ... FOR UPDATE`
   * locking so concurrent checkouts can never oversell `on_hand_qty - reserved_qty`.
   */
  public async reserveStockForCheckout(input: ReserveStockInput): Promise<ReservationResult> {
    assertPositiveInteger(input.quantity, 'quantity');
    const ttlMinutes = input.ttlMinutes ?? 15;

    return this.db.withTransaction(async (conn) => {
      const warehouseId = await this.resolveWarehouseId(conn, input.warehouseCode);

      const [existingRes] = await conn.execute<ReservationRow[]>(
        `SELECT id, reservation_code, inventory_item_id, product_order_code, quantity, status, expires_at
         FROM stock_reservations
         WHERE idempotency_key = ?
         LIMIT 1`,
        [input.idempotencyKey],
      );
      if (existingRes.length > 0) {
        const resRow = existingRes[0];
        const [itemRows] = await conn.execute<InventoryItemRow[]>(
          'SELECT id, warehouse_id, sku, on_hand_qty, reserved_qty, available_qty, version FROM inventory_items WHERE id = ?',
          [resRow.inventory_item_id],
        );
        return {
          reservationCode: String(resRow.reservation_code),
          status: resRow.status,
          quantity: Number(resRow.quantity),
          expiresAt: new Date(resRow.expires_at),
          stock: this.mapStockRow(itemRows[0]),
        };
      }

      const [lockedRows] = await conn.execute<InventoryItemRow[]>(
        `SELECT id, warehouse_id, sku, on_hand_qty, reserved_qty, available_qty, version
         FROM inventory_items
         WHERE warehouse_id = ? AND sku = ?
         FOR UPDATE`,
        [warehouseId, input.sku],
      );
      if (lockedRows.length === 0) {
        throw new AppHttpError(404, 'INVENTORY_ITEM_NOT_FOUND', `SKU "${input.sku}" not found.`);
      }

      const item = lockedRows[0];
      const onHand = Number(item.on_hand_qty);
      const beforeReserved = Number(item.reserved_qty);
      const available = onHand - beforeReserved;

      if (available < input.quantity) {
        throw new AppHttpError(
          409,
          'INSUFFICIENT_AVAILABLE_STOCK',
          `Oversell prevented for SKU "${input.sku}": requested ${input.quantity}, available ${available}.`,
        );
      }

      const afterReserved = beforeReserved + input.quantity;
      const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);
      const reservationCode = `RSV-${randomUUID().slice(0, 12).toUpperCase()}`;

      await conn.execute(
        'UPDATE inventory_items SET reserved_qty = ?, version = version + 1 WHERE id = ?',
        [afterReserved, item.id],
      );

      await conn.execute(
        `INSERT INTO stock_reservations (
           reservation_code, idempotency_key, inventory_item_id, product_order_id,
           product_order_code, customer_id, quantity, status, expires_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, 'RESERVED', ?)`,
        [
          reservationCode,
          input.idempotencyKey,
          item.id,
          input.productOrderId ?? null,
          input.productOrderCode,
          input.customerId,
          input.quantity,
          expiresAt,
        ],
      );

      const txCode = `ITX-RSV-${randomUUID().slice(0, 12).toUpperCase()}`;
      const [txHeader] = await conn.execute<ResultSetHeader>(
        `INSERT INTO inventory_transactions (
           transaction_code, idempotency_key, warehouse_id, transaction_type,
           reference_type, reference_id, actor_user_id, note
         )
         VALUES (?, ?, ?, 'RESERVE', 'PRODUCT_ORDER', ?, ?, 'Checkout stock reservation')`,
        [
          txCode,
          `tx-rsv-${input.idempotencyKey}`,
          warehouseId,
          input.productOrderCode,
          input.customerId,
        ],
      );

      await conn.execute(
        `INSERT INTO stock_movements (
           inventory_transaction_id, inventory_item_id, movement_type,
           quantity, on_hand_before, on_hand_after, reserved_before, reserved_after
         )
         VALUES (?, ?, 'RESERVE', ?, ?, ?, ?, ?)`,
        [txHeader.insertId, item.id, input.quantity, onHand, onHand, beforeReserved, afterReserved],
      );

      const [updatedRows] = await conn.execute<InventoryItemRow[]>(
        'SELECT id, warehouse_id, sku, on_hand_qty, reserved_qty, available_qty, version FROM inventory_items WHERE id = ?',
        [item.id],
      );

      return {
        reservationCode,
        status: 'RESERVED',
        quantity: input.quantity,
        expiresAt,
        stock: this.mapStockRow(updatedRows[0]),
      };
    });
  }

  /**
   * Commits a RESERVED reservation: decreases on_hand and reserved atomically (outbound),
   * marks it CONSUMED. Idempotent: re-committing a CONSUMED reservation returns the same state.
   */
  public async consumeReservation(reservationCode: string): Promise<ReservationResult> {
    return this.db.withTransaction(async (conn) => {
      const [resRows] = await conn.execute<ReservationRow[]>(
        `SELECT id, reservation_code, inventory_item_id, product_order_code, quantity, status, expires_at
         FROM stock_reservations
         WHERE reservation_code = ?
         FOR UPDATE`,
        [reservationCode],
      );
      if (resRows.length === 0) {
        throw new AppHttpError(
          404,
          'RESERVATION_NOT_FOUND',
          `Reservation "${reservationCode}" not found.`,
        );
      }
      const resRow = resRows[0];

      const [itemRows] = await conn.execute<InventoryItemRow[]>(
        `SELECT id, warehouse_id, sku, on_hand_qty, reserved_qty, available_qty, version
         FROM inventory_items
         WHERE id = ?
         FOR UPDATE`,
        [resRow.inventory_item_id],
      );
      const item = itemRows[0];

      if (resRow.status === 'CONSUMED') {
        return {
          reservationCode,
          status: resRow.status,
          quantity: Number(resRow.quantity),
          expiresAt: new Date(resRow.expires_at),
          stock: this.mapStockRow(item),
        };
      }
      if (resRow.status !== 'RESERVED') {
        throw new AppHttpError(
          409,
          'INVALID_RESERVATION_STATE',
          `Cannot commit reservation in "${resRow.status}" status.`,
        );
      }

      const qty = Number(resRow.quantity);
      const beforeOnHand = Number(item.on_hand_qty);
      const beforeReserved = Number(item.reserved_qty);
      const afterOnHand = beforeOnHand - qty;
      const afterReserved = beforeReserved - qty;
      if (afterOnHand < 0 || afterReserved < 0) {
        throw new AppHttpError(409, 'INVENTORY_INCONSISTENT', 'Reservation exceeds stock.');
      }

      await conn.execute(
        'UPDATE inventory_items SET on_hand_qty = ?, reserved_qty = ?, version = version + 1 WHERE id = ?',
        [afterOnHand, afterReserved, item.id],
      );
      await conn.execute(
        `UPDATE stock_reservations SET status = 'CONSUMED', consumed_at = UTC_TIMESTAMP(3) WHERE id = ?`,
        [resRow.id],
      );

      const [txHeader] = await conn.execute<ResultSetHeader>(
        `INSERT INTO inventory_transactions (
           transaction_code, idempotency_key, warehouse_id, transaction_type,
           reference_type, reference_id, note
         )
         VALUES (?, ?, ?, 'CONSUME_RESERVATION', 'PRODUCT_ORDER', ?, 'Reservation committed (stock-out)')`,
        [
          `ITX-CMT-${randomUUID().slice(0, 12).toUpperCase()}`,
          `tx-cmt-${reservationCode}`,
          item.warehouse_id,
          resRow.product_order_code,
        ],
      );
      await conn.execute(
        `INSERT INTO stock_movements (
           inventory_transaction_id, inventory_item_id, movement_type,
           quantity, on_hand_before, on_hand_after, reserved_before, reserved_after
         )
         VALUES (?, ?, 'CONSUME_RESERVATION', ?, ?, ?, ?, ?)`,
        [txHeader.insertId, item.id, qty, beforeOnHand, afterOnHand, beforeReserved, afterReserved],
      );

      const [updatedRows] = await conn.execute<InventoryItemRow[]>(
        'SELECT id, warehouse_id, sku, on_hand_qty, reserved_qty, available_qty, version FROM inventory_items WHERE id = ?',
        [item.id],
      );
      return {
        reservationCode,
        status: 'CONSUMED',
        quantity: qty,
        expiresAt: new Date(resRow.expires_at),
        stock: this.mapStockRow(updatedRows[0]),
      };
    });
  }

  /** Auto-releases every RESERVED reservation whose expires_at has passed (status -> EXPIRED). */
  public async releaseExpiredReservations(): Promise<number> {
    const expired = await this.db.queryRows<RowDataPacket[]>(
      `SELECT reservation_code FROM stock_reservations
       WHERE status = 'RESERVED' AND expires_at < ?
       ORDER BY id ASC LIMIT 100`,
      [new Date()],
    );
    let released = 0;
    for (const row of expired) {
      try {
        await this.releaseReservation(String(row.reservation_code), 'Reservation expired', true);
        released += 1;
      } catch {
        // Another request may have committed/released it concurrently; safe to skip.
      }
    }
    return released;
  }

  public async releaseReservation(
    reservationCode: string,
    reason: string,
    markExpired = false,
  ): Promise<ReservationResult> {
    return this.db.withTransaction(async (conn) => {
      const [resRows] = await conn.execute<ReservationRow[]>(
        `SELECT id, reservation_code, inventory_item_id, product_order_code, quantity, status, expires_at
         FROM stock_reservations
         WHERE reservation_code = ?
         FOR UPDATE`,
        [reservationCode],
      );
      if (resRows.length === 0) {
        throw new AppHttpError(
          404,
          'RESERVATION_NOT_FOUND',
          `Reservation "${reservationCode}" not found.`,
        );
      }
      const resRow = resRows[0];

      const [itemRows] = await conn.execute<InventoryItemRow[]>(
        `SELECT id, warehouse_id, sku, on_hand_qty, reserved_qty, available_qty, version
         FROM inventory_items
         WHERE id = ?
         FOR UPDATE`,
        [resRow.inventory_item_id],
      );
      const item = itemRows[0];

      if (resRow.status === 'RELEASED' || resRow.status === 'EXPIRED') {
        return {
          reservationCode,
          status: resRow.status,
          quantity: Number(resRow.quantity),
          expiresAt: new Date(resRow.expires_at),
          stock: this.mapStockRow(item),
        };
      }

      if (resRow.status === 'CONSUMED') {
        throw new AppHttpError(
          409,
          'RESERVATION_ALREADY_CONSUMED',
          `Reservation "${reservationCode}" was already consumed and cannot be released.`,
        );
      }

      const qty = Number(resRow.quantity);
      const onHand = Number(item.on_hand_qty);
      const beforeReserved = Number(item.reserved_qty);
      const afterReserved = beforeReserved - qty;
      const nextStatus: 'RELEASED' | 'EXPIRED' = markExpired ? 'EXPIRED' : 'RELEASED';

      await conn.execute(
        'UPDATE inventory_items SET reserved_qty = ?, version = version + 1 WHERE id = ?',
        [afterReserved, item.id],
      );

      await conn.execute(
        `UPDATE stock_reservations
         SET status = ?, released_at = UTC_TIMESTAMP(3), release_reason = ?
         WHERE id = ?`,
        [nextStatus, reason, resRow.id],
      );

      const txCode = `ITX-REL-${randomUUID().slice(0, 12).toUpperCase()}`;
      const [txHeader] = await conn.execute<ResultSetHeader>(
        `INSERT INTO inventory_transactions (
           transaction_code, idempotency_key, warehouse_id, transaction_type,
           reference_type, reference_id, note
         )
         VALUES (?, ?, ?, 'RELEASE', 'PRODUCT_ORDER', ?, ?)`,
        [txCode, `tx-rel-${reservationCode}`, item.warehouse_id, resRow.product_order_code, reason],
      );

      await conn.execute(
        `INSERT INTO stock_movements (
           inventory_transaction_id, inventory_item_id, movement_type,
           quantity, on_hand_before, on_hand_after, reserved_before, reserved_after
         )
         VALUES (?, ?, 'RELEASE', ?, ?, ?, ?, ?)`,
        [txHeader.insertId, item.id, qty, onHand, onHand, beforeReserved, afterReserved],
      );

      const [updatedRows] = await conn.execute<InventoryItemRow[]>(
        'SELECT id, warehouse_id, sku, on_hand_qty, reserved_qty, available_qty, version FROM inventory_items WHERE id = ?',
        [item.id],
      );

      return {
        reservationCode,
        status: nextStatus,
        quantity: qty,
        expiresAt: new Date(resRow.expires_at),
        stock: this.mapStockRow(updatedRows[0]),
      };
    });
  }
}
