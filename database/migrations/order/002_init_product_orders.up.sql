-- ============================================================================
-- Service: order-service
-- Schema:  cleanhome_order
-- Migration: 002_init_product_orders (UP)
-- Purpose: Aggregate B — Cleaning Product E-Commerce Orders, line items,
--          delivery addresses, and status history.
--          Note: Staff are NEVER assigned to product orders.
-- ============================================================================

CREATE TABLE product_orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_code VARCHAR(32) NOT NULL,
  idempotency_key VARCHAR(64) NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  reservation_code VARCHAR(64) NULL,
  subtotal_amount DECIMAL(15, 2) NOT NULL,
  shipping_fee DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  discount_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(15, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'VND',
  order_status ENUM(
    'PENDING_CONFIRMATION',
    'CONFIRMED',
    'PACKING',
    'SHIPPING',
    'DELIVERED',
    'COMPLETED',
    'CANCELLED'
  ) NOT NULL DEFAULT 'PENDING_CONFIRMATION',
  payment_status ENUM('UNPAID', 'PENDING', 'PAID', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'UNPAID',
  payment_method ENUM('CASH', 'BANK_TRANSFER', 'VNPAY') NOT NULL,
  customer_note TEXT NULL,
  cancellation_reason VARCHAR(500) NULL,
  shipped_at DATETIME(3) NULL,
  delivered_at DATETIME(3) NULL,
  cancelled_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_product_orders_code UNIQUE (order_code),
  CONSTRAINT uq_product_orders_idempotency UNIQUE (customer_id, idempotency_key),
  KEY idx_product_orders_customer_created (customer_id, created_at),
  KEY idx_product_orders_status_created (order_status, created_at),
  KEY idx_product_orders_payment_status (payment_status),
  KEY idx_product_orders_reservation (reservation_code),
  CONSTRAINT chk_product_orders_amounts CHECK (
    subtotal_amount >= 0
    AND shipping_fee >= 0
    AND discount_amount >= 0
    AND discount_amount <= (subtotal_amount + shipping_fee)
    AND total_amount = (subtotal_amount + shipping_fee - discount_amount)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE product_order_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_order_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  variant_id BIGINT UNSIGNED NULL,
  sku_snapshot VARCHAR(64) NOT NULL,
  product_name_snapshot VARCHAR(200) NOT NULL,
  variant_name_snapshot VARCHAR(150) NULL,
  unit_label_snapshot VARCHAR(40) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  unit_price DECIMAL(15, 2) NOT NULL,
  line_total DECIMAL(15, 2) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_product_order_items_sku UNIQUE (product_order_id, sku_snapshot),
  KEY idx_product_order_items_product (product_id),
  CONSTRAINT fk_poi_order FOREIGN KEY (product_order_id) REFERENCES product_orders (id) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT chk_poi_values CHECK (quantity > 0 AND unit_price >= 0 AND line_total = quantity * unit_price)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE product_order_addresses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_order_id BIGINT UNSIGNED NOT NULL,
  source_address_id BIGINT UNSIGNED NULL,
  recipient_name VARCHAR(120) NOT NULL,
  recipient_phone VARCHAR(20) NOT NULL,
  province_name VARCHAR(100) NOT NULL,
  district_name VARCHAR(100) NOT NULL,
  ward_name VARCHAR(100) NOT NULL,
  street_address VARCHAR(255) NOT NULL,
  full_address VARCHAR(500) NOT NULL,
  delivery_note VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_product_order_addresses_order UNIQUE (product_order_id),
  CONSTRAINT fk_poa_order FOREIGN KEY (product_order_id) REFERENCES product_orders (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE product_order_status_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_order_id BIGINT UNSIGNED NOT NULL,
  from_status VARCHAR(40) NULL,
  to_status VARCHAR(40) NOT NULL,
  actor_type ENUM('CUSTOMER', 'ADMIN', 'SYSTEM') NOT NULL,
  actor_user_id BIGINT UNSIGNED NULL,
  reason VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_posh_order_created (product_order_id, created_at),
  CONSTRAINT fk_posh_order FOREIGN KEY (product_order_id) REFERENCES product_orders (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
