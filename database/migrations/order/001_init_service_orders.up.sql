-- ============================================================================
-- Service: order-service
-- Schema:  cleanhome_order
-- Migration: 001_init_service_orders (UP)
-- Purpose: Aggregate A — Home Cleaning Service Orders, snapshots, addresses,
--          staff assignments, and status history.
--          Strictly separates order_status from payment_status.
-- ============================================================================

CREATE TABLE service_orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_code VARCHAR(32) NOT NULL,
  idempotency_key VARCHAR(64) NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  scheduled_start_at DATETIME(3) NOT NULL,
  scheduled_end_at DATETIME(3) NOT NULL,
  estimated_duration_minutes INT UNSIGNED NOT NULL,
  required_staff_count SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  subtotal_amount DECIMAL(15, 2) NOT NULL,
  discount_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(15, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'VND',
  order_status ENUM(
    'PENDING_CONFIRMATION',
    'CONFIRMED',
    'ASSIGNED',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED'
  ) NOT NULL DEFAULT 'PENDING_CONFIRMATION',
  payment_status ENUM('UNPAID', 'PENDING', 'PAID', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'UNPAID',
  payment_method ENUM('CASH', 'BANK_TRANSFER', 'VNPAY') NOT NULL,
  customer_note TEXT NULL,
  cancellation_reason VARCHAR(500) NULL,
  cancelled_at DATETIME(3) NULL,
  completed_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_service_orders_code UNIQUE (order_code),
  CONSTRAINT uq_service_orders_idempotency UNIQUE (customer_id, idempotency_key),
  KEY idx_service_orders_customer_created (customer_id, created_at),
  KEY idx_service_orders_status_schedule (order_status, scheduled_start_at),
  KEY idx_service_orders_payment_status (payment_status),
  CONSTRAINT chk_service_orders_schedule CHECK (scheduled_end_at > scheduled_start_at AND estimated_duration_minutes > 0),
  CONSTRAINT chk_service_orders_staff_count CHECK (required_staff_count >= 1),
  CONSTRAINT chk_service_orders_amounts CHECK (
    subtotal_amount >= 0
    AND discount_amount >= 0
    AND discount_amount <= subtotal_amount
    AND total_amount = subtotal_amount - discount_amount
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE service_order_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  service_order_id BIGINT UNSIGNED NOT NULL,
  service_id BIGINT UNSIGNED NOT NULL,
  service_option_id BIGINT UNSIGNED NULL,
  service_code_snapshot VARCHAR(40) NOT NULL,
  service_name_snapshot VARCHAR(160) NOT NULL,
  option_name_snapshot VARCHAR(150) NULL,
  unit_label_snapshot VARCHAR(40) NOT NULL,
  quantity DECIMAL(10, 2) NOT NULL,
  unit_price DECIMAL(15, 2) NOT NULL,
  line_total DECIMAL(15, 2) NOT NULL,
  duration_minutes_snapshot INT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_service_order_items_order (service_order_id),
  KEY idx_service_order_items_service (service_id),
  CONSTRAINT fk_soi_order FOREIGN KEY (service_order_id) REFERENCES service_orders (id) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT chk_soi_values CHECK (quantity > 0 AND unit_price >= 0 AND line_total >= 0 AND duration_minutes_snapshot > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE service_order_addresses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  service_order_id BIGINT UNSIGNED NOT NULL,
  source_address_id BIGINT UNSIGNED NULL,
  contact_name VARCHAR(120) NOT NULL,
  contact_phone VARCHAR(20) NOT NULL,
  province_name VARCHAR(100) NOT NULL,
  district_name VARCHAR(100) NOT NULL,
  ward_name VARCHAR(100) NOT NULL,
  street_address VARCHAR(255) NOT NULL,
  full_address VARCHAR(500) NOT NULL,
  dwelling_type VARCHAR(40) NULL,
  area_sqm DECIMAL(8, 2) NULL,
  has_pets TINYINT(1) NOT NULL DEFAULT 0,
  latitude DECIMAL(10, 7) NULL,
  longitude DECIMAL(10, 7) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_service_order_addresses_order UNIQUE (service_order_id),
  CONSTRAINT fk_soa_order FOREIGN KEY (service_order_id) REFERENCES service_orders (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE service_order_assignments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  service_order_id BIGINT UNSIGNED NOT NULL,
  staff_id BIGINT UNSIGNED NOT NULL,
  assigned_by_user_id BIGINT UNSIGNED NOT NULL,
  assignment_status ENUM(
    'ASSIGNED',
    'ACCEPTED',
    'IN_PROGRESS',
    'COMPLETED',
    'REPLACED',
    'CANCELLED'
  ) NOT NULL DEFAULT 'ASSIGNED',
  assigned_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  accepted_at DATETIME(3) NULL,
  started_at DATETIME(3) NULL,
  completed_at DATETIME(3) NULL,
  unassigned_at DATETIME(3) NULL,
  note VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_so_assign_order_status (service_order_id, assignment_status),
  KEY idx_so_assign_staff_status (staff_id, assignment_status),
  CONSTRAINT fk_so_assign_order FOREIGN KEY (service_order_id) REFERENCES service_orders (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE service_order_status_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  service_order_id BIGINT UNSIGNED NOT NULL,
  from_status VARCHAR(40) NULL,
  to_status VARCHAR(40) NOT NULL,
  actor_type ENUM('CUSTOMER', 'STAFF', 'ADMIN', 'SYSTEM') NOT NULL,
  actor_user_id BIGINT UNSIGNED NULL,
  reason VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_sosh_order_created (service_order_id, created_at),
  CONSTRAINT fk_sosh_order FOREIGN KEY (service_order_id) REFERENCES service_orders (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
