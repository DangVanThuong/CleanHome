-- ============================================================================
-- Service: order-service
-- Schema:  cleanhome_order
-- Migration: 004_order_inventory_integration (UP)
-- Purpose:
--   1. Store SKU reservation links for PRODUCT_ORDER (product_order_inventory_reservations).
--   2. Store pending compensation/reconciliation tasks (order_integration_tasks).
-- ============================================================================

CREATE TABLE product_order_inventory_reservations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_order_id BIGINT UNSIGNED NOT NULL,
  reservation_id BIGINT UNSIGNED NOT NULL,
  reservation_code VARCHAR(64) NOT NULL,
  sku VARCHAR(64) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  status ENUM('RESERVED', 'COMMITTED', 'RELEASED', 'EXPIRED') NOT NULL DEFAULT 'RESERVED',
  idempotency_key VARCHAR(80) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_poir_order_sku UNIQUE (product_order_id, sku),
  CONSTRAINT uq_poir_reservation UNIQUE (reservation_id),
  KEY idx_poir_order_status (product_order_id, status),
  CONSTRAINT fk_poir_order FOREIGN KEY (product_order_id) REFERENCES product_orders (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE order_integration_tasks (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  task_type ENUM('RELEASE_RESERVATION') NOT NULL,
  product_order_id BIGINT UNSIGNED NULL,
  reservation_id BIGINT UNSIGNED NOT NULL,
  reason VARCHAR(255) NOT NULL,
  status ENUM('PENDING', 'COMPLETED', 'FAILED') NOT NULL DEFAULT 'PENDING',
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  last_error VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_oit_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
