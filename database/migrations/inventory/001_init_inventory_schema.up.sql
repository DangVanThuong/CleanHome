-- ============================================================================
-- Service: inventory-service
-- Schema:  cleanhome_inventory
-- Migration: 001_init_inventory_schema (UP)
-- Purpose: Warehouses, on-hand/reserved/available stock, atomic transactions,
--          stock movements, checkout reservations, and stock adjustments.
-- Formula: Available Stock = On-hand Stock - Reserved Stock (>= 0 enforced)
-- ============================================================================

CREATE TABLE warehouses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(32) NOT NULL,
  name VARCHAR(150) NOT NULL,
  address VARCHAR(500) NOT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_inv_warehouses_code UNIQUE (code),
  KEY idx_inv_warehouses_status (status, is_default, deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE inventory_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  warehouse_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  variant_id BIGINT UNSIGNED NULL,
  sku VARCHAR(64) NOT NULL,
  on_hand_qty INT NOT NULL DEFAULT 0,
  reserved_qty INT NOT NULL DEFAULT 0,
  available_qty INT GENERATED ALWAYS AS (on_hand_qty - reserved_qty) STORED,
  reorder_level INT NOT NULL DEFAULT 0,
  version BIGINT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_inv_items_warehouse_sku UNIQUE (warehouse_id, sku),
  KEY idx_inv_items_product_variant (product_id, variant_id),
  KEY idx_inv_items_low_stock (available_qty, reorder_level),
  CONSTRAINT fk_inv_items_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouses (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_inv_items_no_oversell CHECK (
    on_hand_qty >= 0
    AND reserved_qty >= 0
    AND on_hand_qty >= reserved_qty
    AND reorder_level >= 0
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE inventory_transactions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  transaction_code VARCHAR(64) NOT NULL,
  idempotency_key VARCHAR(80) NOT NULL,
  warehouse_id BIGINT UNSIGNED NOT NULL,
  transaction_type ENUM(
    'INBOUND',
    'OUTBOUND',
    'RESERVE',
    'RELEASE',
    'CONSUME_RESERVATION',
    'ADJUSTMENT'
  ) NOT NULL,
  reference_type VARCHAR(40) NOT NULL,
  reference_id VARCHAR(64) NOT NULL,
  actor_user_id BIGINT UNSIGNED NULL,
  note VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_inv_tx_code UNIQUE (transaction_code),
  CONSTRAINT uq_inv_tx_idempotency UNIQUE (idempotency_key),
  KEY idx_inv_tx_reference (reference_type, reference_id),
  KEY idx_inv_tx_warehouse_created (warehouse_id, created_at),
  CONSTRAINT fk_inv_tx_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouses (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE stock_movements (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  inventory_transaction_id BIGINT UNSIGNED NOT NULL,
  inventory_item_id BIGINT UNSIGNED NOT NULL,
  movement_type ENUM(
    'INBOUND',
    'OUTBOUND',
    'RESERVE',
    'RELEASE',
    'CONSUME_RESERVATION',
    'ADJUSTMENT_IN',
    'ADJUSTMENT_OUT'
  ) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  on_hand_before INT NOT NULL,
  on_hand_after INT NOT NULL,
  reserved_before INT NOT NULL,
  reserved_after INT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_stock_movements_item_created (inventory_item_id, created_at),
  KEY idx_stock_movements_tx (inventory_transaction_id),
  CONSTRAINT fk_stock_movements_tx FOREIGN KEY (inventory_transaction_id) REFERENCES inventory_transactions (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_stock_movements_item FOREIGN KEY (inventory_item_id) REFERENCES inventory_items (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_stock_movements_qty CHECK (quantity > 0),
  CONSTRAINT chk_stock_movements_snapshots CHECK (
    on_hand_before >= 0
    AND on_hand_after >= 0
    AND reserved_before >= 0
    AND reserved_after >= 0
    AND on_hand_after >= reserved_after
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE stock_reservations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  reservation_code VARCHAR(64) NOT NULL,
  idempotency_key VARCHAR(80) NOT NULL,
  inventory_item_id BIGINT UNSIGNED NOT NULL,
  product_order_id BIGINT UNSIGNED NULL,
  product_order_code VARCHAR(32) NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  status ENUM('RESERVED', 'CONSUMED', 'RELEASED', 'EXPIRED') NOT NULL DEFAULT 'RESERVED',
  expires_at DATETIME(3) NOT NULL,
  consumed_at DATETIME(3) NULL,
  released_at DATETIME(3) NULL,
  release_reason VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_stock_reservations_code UNIQUE (reservation_code),
  CONSTRAINT uq_stock_reservations_idempotency UNIQUE (idempotency_key),
  KEY idx_stock_reservations_order_status (product_order_code, status),
  KEY idx_stock_reservations_expiry (status, expires_at),
  KEY idx_stock_reservations_item_status (inventory_item_id, status),
  CONSTRAINT fk_stock_reservations_item FOREIGN KEY (inventory_item_id) REFERENCES inventory_items (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_stock_reservations_qty CHECK (quantity > 0),
  CONSTRAINT chk_stock_reservations_lifecycle CHECK (
    (status = 'RESERVED' AND consumed_at IS NULL AND released_at IS NULL)
    OR (status = 'CONSUMED' AND consumed_at IS NOT NULL AND released_at IS NULL)
    OR (status IN ('RELEASED', 'EXPIRED') AND released_at IS NOT NULL AND consumed_at IS NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE stock_adjustments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  adjustment_code VARCHAR(64) NOT NULL,
  inventory_transaction_id BIGINT UNSIGNED NOT NULL,
  inventory_item_id BIGINT UNSIGNED NOT NULL,
  counted_on_hand_qty INT NOT NULL,
  previous_on_hand_qty INT NOT NULL,
  quantity_delta INT NOT NULL,
  reason_code ENUM('CYCLE_COUNT', 'DAMAGED', 'EXPIRED', 'INITIAL_LOAD', 'CORRECTION') NOT NULL,
  reason_note VARCHAR(500) NOT NULL,
  approved_by_user_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_stock_adjustments_code UNIQUE (adjustment_code),
  CONSTRAINT uq_stock_adjustments_tx UNIQUE (inventory_transaction_id),
  KEY idx_stock_adjustments_item_created (inventory_item_id, created_at),
  CONSTRAINT fk_stock_adjustments_tx FOREIGN KEY (inventory_transaction_id) REFERENCES inventory_transactions (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_stock_adjustments_item FOREIGN KEY (inventory_item_id) REFERENCES inventory_items (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_stock_adjustments_math CHECK (
    counted_on_hand_qty >= 0
    AND previous_on_hand_qty >= 0
    AND quantity_delta <> 0
    AND counted_on_hand_qty = previous_on_hand_qty + quantity_delta
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
