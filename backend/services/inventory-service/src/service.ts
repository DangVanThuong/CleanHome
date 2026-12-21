import { randomUUID } from 'node:crypto';
import type {
  InventoryItemDto,
  InventoryMovementDto,
  InventoryReservationDto,
  InventoryReservationStatus,
  PaginationMeta,
} from '@cleanhome/contracts';
import {
  AppHttpError,
  type IsolatedMysqlDatabase,
  type ResultSetHeader,
  type RowDataPacket,
} from '@cleanhome/shared';
import { InventoryFoundationRepository } from './inventory-repository.js';

interface InventoryItemRow extends RowDataPacket {
  id: number;
  warehouse_id: number;
  product_id: number;
  variant_id: number | null;
  sku: string;
  on_hand_qty: number;
  reserved_qty: number;
  available_qty: number;
  reorder_level: number;
  quantity_sold?: number;
  updated_at: Date;
}

interface MovementJoinRow extends RowDataPacket {
  id: number;
  transaction_code: string;
  movement_type: string;
  quantity: number;
  on_hand_before: number;
  on_hand_after: number;
  reserved_before: number;
  reserved_after: number;
  reference_type: string;
  reference_id: string;
  actor_user_id: number | null;
  note: string | null;
  created_at: Date;
}

interface ReservationJoinRow extends RowDataPacket {
  id: number;
  reservation_code: string;
  idempotency_key: string;
  inventory_item_id: number;
  sku: string;
  product_order_id: number | null;
  product_order_code: string;
  customer_id: number;
  quantity: number;
  status: string;
  expires_at: Date;
  consumed_at: Date | null;
  released_at: Date | null;
  release_reason: string | null;
  created_at: Date;
}

function mapReservationStatus(dbStatus: string): InventoryReservationStatus {
  if (dbStatus === 'CONSUMED') return 'COMMITTED';
  return dbStatus as InventoryReservationStatus;
}

export class InventoryService {
  private readonly db: IsolatedMysqlDatabase;
  private readonly foundation: InventoryFoundationRepository;

  constructor(db: IsolatedMysqlDatabase) {
    this.db = db;
    this.foundation = new InventoryFoundationRepository(db);
  }

  private mapItem(row: InventoryItemRow): InventoryItemDto {
    const available = Number(row.available_qty);
    const minLevel = Number(row.reorder_level);
    return {
      id: Number(row.id),
      warehouseId: Number(row.warehouse_id),
      productId: Number(row.product_id),
      variantId: row.variant_id === null ? null : Number(row.variant_id),
      sku: String(row.sku),
      quantityOnHand: Number(row.on_hand_qty),
      quantityReserved: Number(row.reserved_qty),
      availableQuantity: available,
      minimumStockLevel: minLevel,
      isLowStock: available <= minLevel,
      quantitySold: Number(row.quantity_sold ?? 0),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapMovement(row: MovementJoinRow): InventoryMovementDto {
    return {
      id: Number(row.id),
      transactionCode: String(row.transaction_code),
      movementType: String(row.movement_type),
      quantity: Number(row.quantity),
      onHandBefore: Number(row.on_hand_before),
      onHandAfter: Number(row.on_hand_after),
      reservedBefore: Number(row.reserved_before),
      reservedAfter: Number(row.reserved_after),
      referenceType: String(row.reference_type),
      referenceId: String(row.reference_id),
      actorUserId: row.actor_user_id === null ? null : Number(row.actor_user_id),
      note: row.note === null ? null : String(row.note),
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  private mapReservation(row: ReservationJoinRow): InventoryReservationDto {
    return {
      id: Number(row.id),
      reservationCode: String(row.reservation_code),
      idempotencyKey: String(row.idempotency_key),
      inventoryItemId: Number(row.inventory_item_id),
      sku: String(row.sku),
      productOrderId: row.product_order_id === null ? null : Number(row.product_order_id),
      productOrderCode: String(row.product_order_code),
      customerId: Number(row.customer_id),
      quantity: Number(row.quantity),
      status: mapReservationStatus(String(row.status)),
      expiresAt: new Date(row.expires_at).toISOString(),
      committedAt: row.consumed_at === null ? null : new Date(row.consumed_at).toISOString(),
      releasedAt: row.released_at === null ? null : new Date(row.released_at).toISOString(),
      releaseReason: row.release_reason === null ? null : String(row.release_reason),
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  private async getDefaultWarehouseCode(): Promise<string> {
    const rows = await this.db.queryRows<RowDataPacket[]>(
      `SELECT code FROM warehouses WHERE status = 'ACTIVE' AND deleted_at IS NULL ORDER BY is_default DESC, id ASC LIMIT 1`,
    );
    if (rows.length === 0) {
      throw new AppHttpError(500, 'WAREHOUSE_NOT_FOUND', 'No active warehouse configured.');
    }
    return String(rows[0].code);
  }

  public async listItems(
    page = 1,
    limit = 20,
    search?: string,
  ): Promise<{ items: InventoryItemDto[]; meta: PaginationMeta }> {
    const conditions: string[] = ['1 = 1'];
    const params: string[] = [];
    if (search) {
      conditions.push('sku LIKE ?');
      params.push(`%${search.toUpperCase()}%`);
    }
    const whereSql = conditions.join(' AND ');
    const countRows = await this.db.queryRows<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM inventory_items WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const offset = (page - 1) * limit;

    const rows = await this.db.queryRows<InventoryItemRow[]>(
      `SELECT i.*, COALESCE(s.quantity_sold, 0) AS quantity_sold
       FROM inventory_items i
       LEFT JOIN (
         SELECT m.inventory_item_id, SUM(m.quantity) AS quantity_sold
         FROM stock_movements m
         INNER JOIN inventory_transactions t ON t.id = m.inventory_transaction_id
         WHERE m.movement_type = 'CONSUME_RESERVATION'
         GROUP BY m.inventory_item_id
       ) s ON s.inventory_item_id = i.id
       WHERE ${whereSql.replaceAll('sku', 'i.sku')} ORDER BY i.id DESC LIMIT ${Number(limit)} OFFSET ${Number(offset)}`,
      params,
    );
    return {
      items: rows.map((r) => this.mapItem(r)),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  public async listLowStock(): Promise<InventoryItemDto[]> {
    const rows = await this.db.queryRows<InventoryItemRow[]>(
      'SELECT * FROM inventory_items WHERE available_qty <= reorder_level ORDER BY available_qty ASC, id ASC',
    );
    return rows.map((r) => this.mapItem(r));
  }

  public async getBySku(sku: string): Promise<InventoryItemDto> {
    const rows = await this.db.queryRows<InventoryItemRow[]>(
      'SELECT * FROM inventory_items WHERE sku = ? LIMIT 1',
      [sku],
    );
    if (rows.length === 0) {
      throw new AppHttpError(404, 'INVENTORY_ITEM_NOT_FOUND', `SKU "${sku}" not found.`);
    }
    return this.mapItem(rows[0]);
  }

  public async stockIn(
    actorUserId: number,
    input: {
      sku: string;
      quantity: number;
      productId?: number;
      variantId?: number | null;
      referenceId?: string;
      note: string | null;
      idempotencyKey?: string;
    },
  ): Promise<InventoryItemDto> {
    const result = await this.foundation.recordInboundStock({
      warehouseCode: await this.getDefaultWarehouseCode(),
      productId: input.productId ?? 1,
      variantId: input.variantId ?? null,
      sku: input.sku,
      quantity: input.quantity,
      idempotencyKey: input.idempotencyKey ?? `IN-${input.sku}-${randomUUID()}`,
      referenceType: 'ADMIN_STOCK_IN',
      referenceId: input.referenceId ?? `ADM-${actorUserId}`,
      actorUserId,
      note: input.note ?? undefined,
    });
    return this.getBySku(result.sku);
  }

  public async stockOut(
    actorUserId: number,
    input: {
      sku: string;
      quantity: number;
      referenceId?: string;
      note: string | null;
      idempotencyKey?: string;
    },
  ): Promise<InventoryItemDto> {
    const result = await this.foundation.recordOutboundStock({
      warehouseCode: await this.getDefaultWarehouseCode(),
      productId: 1,
      sku: input.sku,
      quantity: input.quantity,
      idempotencyKey: input.idempotencyKey ?? `OUT-${input.sku}-${randomUUID()}`,
      referenceType: 'ADMIN_STOCK_OUT',
      referenceId: input.referenceId ?? `ADM-${actorUserId}`,
      actorUserId,
      note: input.note ?? undefined,
    });
    return this.getBySku(result.sku);
  }

  public async adjustStock(
    actorUserId: number,
    input: {
      sku: string;
      countedOnHandQty: number;
      reasonCode: 'CYCLE_COUNT' | 'DAMAGED' | 'EXPIRED' | 'INITIAL_LOAD' | 'CORRECTION';
      reasonNote: string;
    },
  ): Promise<InventoryItemDto> {
    await this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<InventoryItemRow[]>(
        'SELECT * FROM inventory_items WHERE sku = ? FOR UPDATE',
        [input.sku],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'INVENTORY_ITEM_NOT_FOUND', `SKU "${input.sku}" not found.`);
      }
      const item = rows[0];
      const prevOnHand = Number(item.on_hand_qty);
      const reserved = Number(item.reserved_qty);
      const delta = input.countedOnHandQty - prevOnHand;

      if (delta === 0) {
        return;
      }
      if (input.countedOnHandQty < reserved) {
        throw new AppHttpError(
          409,
          'INVALID_ADJUSTMENT_BELOW_RESERVED',
          `Counted quantity (${input.countedOnHandQty}) cannot be below reserved quantity (${reserved}).`,
        );
      }

      const [txRes] = await conn.execute<ResultSetHeader>(
        `INSERT INTO inventory_transactions (
           transaction_code, idempotency_key, warehouse_id, transaction_type,
           reference_type, reference_id, actor_user_id, note
         )
         VALUES (?, ?, ?, 'ADJUSTMENT', 'STOCK_ADJUSTMENT', ?, ?, ?)`,
        [
          `TX-ADJ-${randomUUID().slice(0, 12).toUpperCase()}`,
          `ADJ-${input.sku}-${randomUUID()}`,
          item.warehouse_id,
          input.sku,
          actorUserId,
          input.reasonNote,
        ],
      );

      await conn.execute(
        `UPDATE inventory_items SET on_hand_qty = ?, version = version + 1 WHERE id = ?`,
        [input.countedOnHandQty, item.id],
      );

      await conn.execute(
        `INSERT INTO stock_movements (
           inventory_transaction_id, inventory_item_id, movement_type,
           quantity, on_hand_before, on_hand_after, reserved_before, reserved_after
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          txRes.insertId,
          item.id,
          delta > 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT',
          Math.abs(delta),
          prevOnHand,
          input.countedOnHandQty,
          reserved,
          reserved,
        ],
      );

      await conn.execute(
        `INSERT INTO stock_adjustments (
           adjustment_code, inventory_transaction_id, inventory_item_id,
           counted_on_hand_qty, previous_on_hand_qty, quantity_delta,
           reason_code, reason_note, approved_by_user_id
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `ADJ-${randomUUID().slice(0, 12).toUpperCase()}`,
          txRes.insertId,
          item.id,
          input.countedOnHandQty,
          prevOnHand,
          delta,
          input.reasonCode,
          input.reasonNote,
          actorUserId,
        ],
      );
    });
    return this.getBySku(input.sku);
  }

  public async updateMinimumStock(
    sku: string,
    minimumStockLevel: number,
  ): Promise<InventoryItemDto> {
    await this.getBySku(sku);
    await this.db.executeMutation('UPDATE inventory_items SET reorder_level = ? WHERE sku = ?', [
      minimumStockLevel,
      sku,
    ]);
    return this.getBySku(sku);
  }

  public async getSkuHistory(sku: string): Promise<InventoryMovementDto[]> {
    const item = await this.getBySku(sku);
    const rows = await this.db.queryRows<MovementJoinRow[]>(
      `SELECT m.id, t.transaction_code, m.movement_type, m.quantity,
              m.on_hand_before, m.on_hand_after, m.reserved_before, m.reserved_after,
              t.reference_type, t.reference_id, t.actor_user_id, t.note, m.created_at
       FROM stock_movements m
       INNER JOIN inventory_transactions t ON t.id = m.inventory_transaction_id
       WHERE m.inventory_item_id = ?
       ORDER BY m.id DESC
       LIMIT 100`,
      [item.id],
    );
    return rows.map((r) => this.mapMovement(r));
  }

  // ---------------------------------------------------------------------------
  // Internal Reservation Lifecycle
  // ---------------------------------------------------------------------------

  private async getReservationById(reservationId: number): Promise<InventoryReservationDto> {
    const rows = await this.db.queryRows<ReservationJoinRow[]>(
      `SELECT r.*, i.sku
       FROM stock_reservations r
       INNER JOIN inventory_items i ON i.id = r.inventory_item_id
       WHERE r.id = ? LIMIT 1`,
      [reservationId],
    );
    if (rows.length === 0) {
      throw new AppHttpError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found.');
    }
    return this.mapReservation(rows[0]);
  }

  public async reserveStock(input: {
    sku: string;
    quantity: number;
    productOrderId: number;
    productOrderCode: string;
    customerId: number;
    idempotencyKey: string;
    expiresInSeconds: number;
  }): Promise<InventoryReservationDto> {
    // Auto-expire stale reservations before checking availability
    await this.foundation.releaseExpiredReservations();

    const result = await this.foundation.reserveStockForCheckout({
      warehouseCode: await this.getDefaultWarehouseCode(),
      sku: input.sku,
      quantity: input.quantity,
      productOrderId: input.productOrderId,
      productOrderCode: input.productOrderCode,
      customerId: input.customerId,
      idempotencyKey: input.idempotencyKey,
      ttlMinutes: Math.max(1, Math.ceil(input.expiresInSeconds / 60)),
    });
    const rows = await this.db.queryRows<RowDataPacket[]>(
      'SELECT id FROM stock_reservations WHERE reservation_code = ? LIMIT 1',
      [result.reservationCode],
    );
    return this.getReservationById(Number(rows[0].id));
  }

  public async commitReservation(reservationId: number): Promise<InventoryReservationDto> {
    await this.foundation.releaseExpiredReservations();

    const resRows = await this.db.queryRows<RowDataPacket[]>(
      'SELECT reservation_code, status FROM stock_reservations WHERE id = ? LIMIT 1',
      [reservationId],
    );
    if (resRows.length === 0) {
      throw new AppHttpError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found.');
    }
    const status = String(resRows[0].status);
    if (status === 'CONSUMED') {
      return this.getReservationById(reservationId);
    }
    if (status !== 'RESERVED') {
      throw new AppHttpError(
        409,
        'INVALID_RESERVATION_STATE',
        `Cannot commit reservation in "${status}" status.`,
      );
    }

    await this.foundation.consumeReservation(String(resRows[0].reservation_code));
    return this.getReservationById(reservationId);
  }

  public async releaseReservation(
    reservationId: number,
    reason?: string,
  ): Promise<InventoryReservationDto> {
    const resRows = await this.db.queryRows<RowDataPacket[]>(
      'SELECT reservation_code, status FROM stock_reservations WHERE id = ? LIMIT 1',
      [reservationId],
    );
    if (resRows.length === 0) {
      throw new AppHttpError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found.');
    }
    const status = String(resRows[0].status);
    if (status === 'RELEASED' || status === 'EXPIRED') {
      return this.getReservationById(reservationId);
    }
    if (status === 'CONSUMED') {
      throw new AppHttpError(
        409,
        'INVALID_RESERVATION_STATE',
        'Cannot release an already COMMITTED reservation.',
      );
    }

    await this.foundation.releaseReservation(
      String(resRows[0].reservation_code),
      reason ?? 'Released by Order Service',
    );
    return this.getReservationById(reservationId);
  }

  public async listReservationsByOrderId(orderId: number): Promise<InventoryReservationDto[]> {
    await this.foundation.releaseExpiredReservations();
    const rows = await this.db.queryRows<ReservationJoinRow[]>(
      `SELECT r.*, i.sku
       FROM stock_reservations r
       INNER JOIN inventory_items i ON i.id = r.inventory_item_id
       WHERE r.product_order_id = ?
       ORDER BY r.id ASC`,
      [orderId],
    );
    return rows.map((r) => this.mapReservation(r));
  }
}
