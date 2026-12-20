-- ============================================================================
-- Service: payment-service
-- Schema:  cleanhome_payment
-- Migration: 001_init_payment_schema (UP)
-- Purpose: Payment methods (CASH, BANK_TRANSFER, VNPAY), payments linked
--          strictly to one order type, payment transactions, idempotent
--          server-side callbacks, and manual/bank reconciliations.
-- ============================================================================

CREATE TABLE payment_methods (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code ENUM('CASH', 'BANK_TRANSFER', 'VNPAY') NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  description VARCHAR(500) NULL,
  requires_online_callback TINYINT(1) NOT NULL DEFAULT 0,
  requires_manual_verification TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_payment_methods_code UNIQUE (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  payment_code VARCHAR(36) NOT NULL,
  idempotency_key VARCHAR(80) NOT NULL,
  order_type ENUM('SERVICE_ORDER', 'PRODUCT_ORDER') NOT NULL,
  service_order_id BIGINT UNSIGNED NULL,
  product_order_id BIGINT UNSIGNED NULL,
  order_code_snapshot VARCHAR(32) NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  payment_method_id BIGINT UNSIGNED NOT NULL,
  method_code ENUM('CASH', 'BANK_TRANSFER', 'VNPAY') NOT NULL,
  amount DECIMAL(15, 2) NOT NULL,
  paid_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  currency CHAR(3) NOT NULL DEFAULT 'VND',
  payment_status ENUM(
    'PENDING',
    'AWAITING_VERIFICATION',
    'PAID',
    'FAILED',
    'CANCELLED',
    'EXPIRED'
  ) NOT NULL DEFAULT 'PENDING',
  bank_transfer_reference VARCHAR(64) NULL,
  paid_at DATETIME(3) NULL,
  confirmed_by_user_id BIGINT UNSIGNED NULL,
  version BIGINT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_payments_code UNIQUE (payment_code),
  CONSTRAINT uq_payments_idempotency UNIQUE (idempotency_key),
  CONSTRAINT uq_payments_service_order UNIQUE (service_order_id),
  CONSTRAINT uq_payments_product_order UNIQUE (product_order_id),
  CONSTRAINT uq_payments_bank_ref UNIQUE (bank_transfer_reference),
  KEY idx_payments_customer_created (customer_id, created_at),
  KEY idx_payments_status_method (payment_status, method_code),
  KEY idx_payments_method_fk (payment_method_id),
  CONSTRAINT fk_payments_method FOREIGN KEY (payment_method_id) REFERENCES payment_methods (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_payments_single_order_link CHECK (
    (order_type = 'SERVICE_ORDER' AND service_order_id IS NOT NULL AND product_order_id IS NULL)
    OR (order_type = 'PRODUCT_ORDER' AND product_order_id IS NOT NULL AND service_order_id IS NULL)
  ),
  CONSTRAINT chk_payments_amounts CHECK (amount > 0 AND paid_amount >= 0 AND paid_amount <= amount),
  CONSTRAINT chk_payments_paid_invariant CHECK (
    (payment_status = 'PAID' AND paid_amount = amount AND paid_at IS NOT NULL)
    OR (payment_status <> 'PAID' AND paid_amount = 0.00 AND paid_at IS NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE payment_transactions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  payment_id BIGINT UNSIGNED NOT NULL,
  transaction_ref VARCHAR(80) NOT NULL,
  idempotency_key VARCHAR(80) NOT NULL,
  transaction_type ENUM(
    'INITIATION',
    'GATEWAY_ATTEMPT',
    'CASH_COLLECTION',
    'BANK_RECONCILIATION',
    'GATEWAY_CONFIRMATION',
    'CANCELLATION'
  ) NOT NULL,
  provider ENUM('INTERNAL_CASH', 'BANK_MANUAL', 'VNPAY') NOT NULL,
  provider_transaction_no VARCHAR(80) NULL,
  amount DECIMAL(15, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'VND',
  transaction_status ENUM('PENDING', 'SUCCEEDED', 'FAILED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
  actor_user_id BIGINT UNSIGNED NULL,
  note VARCHAR(500) NULL,
  processed_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_payment_tx_ref UNIQUE (transaction_ref),
  CONSTRAINT uq_payment_tx_idempotency UNIQUE (idempotency_key),
  CONSTRAINT uq_payment_tx_provider_no UNIQUE (provider, provider_transaction_no),
  KEY idx_payment_tx_payment_created (payment_id, created_at),
  CONSTRAINT fk_payment_tx_payment FOREIGN KEY (payment_id) REFERENCES payments (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_payment_tx_amount CHECK (amount > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE payment_callbacks (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  payment_id BIGINT UNSIGNED NULL,
  payment_transaction_id BIGINT UNSIGNED NULL,
  provider ENUM('VNPAY', 'BANK_WEBHOOK') NOT NULL DEFAULT 'VNPAY',
  callback_channel ENUM('IPN', 'RETURN_URL') NOT NULL,
  idempotency_digest CHAR(64) NOT NULL,
  txn_ref VARCHAR(80) NOT NULL,
  provider_transaction_no VARCHAR(80) NULL,
  response_code VARCHAR(16) NOT NULL,
  signature_valid TINYINT(1) NOT NULL,
  processing_outcome ENUM(
    'APPLIED',
    'DUPLICATE_IGNORED',
    'REJECTED_SIGNATURE',
    'REJECTED_STATE',
    'FAILED'
  ) NOT NULL,
  raw_payload_json JSON NOT NULL,
  received_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_payment_callbacks_digest UNIQUE (idempotency_digest),
  KEY idx_payment_callbacks_txn_ref (txn_ref, received_at),
  KEY idx_payment_callbacks_payment (payment_id),
  KEY idx_payment_callbacks_tx (payment_transaction_id),
  CONSTRAINT fk_payment_callbacks_payment FOREIGN KEY (payment_id) REFERENCES payments (id) ON DELETE SET NULL ON UPDATE RESTRICT,
  CONSTRAINT fk_payment_callbacks_tx FOREIGN KEY (payment_transaction_id) REFERENCES payment_transactions (id) ON DELETE SET NULL ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE payment_reconciliations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  reconciliation_code VARCHAR(64) NOT NULL,
  payment_id BIGINT UNSIGNED NOT NULL,
  payment_transaction_id BIGINT UNSIGNED NULL,
  method_code ENUM('CASH', 'BANK_TRANSFER', 'VNPAY') NOT NULL,
  expected_amount DECIMAL(15, 2) NOT NULL,
  verified_amount DECIMAL(15, 2) NOT NULL,
  external_reference VARCHAR(100) NOT NULL,
  reconciliation_status ENUM('MATCHED', 'MISMATCH', 'REJECTED') NOT NULL,
  verified_by_user_id BIGINT UNSIGNED NOT NULL,
  note VARCHAR(500) NULL,
  verified_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_payment_reconciliations_code UNIQUE (reconciliation_code),
  CONSTRAINT uq_payment_reconciliations_ext_ref UNIQUE (method_code, external_reference),
  KEY idx_payment_reconciliations_payment (payment_id),
  KEY idx_payment_reconciliations_tx (payment_transaction_id),
  CONSTRAINT fk_payment_recon_payment FOREIGN KEY (payment_id) REFERENCES payments (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_payment_recon_tx FOREIGN KEY (payment_transaction_id) REFERENCES payment_transactions (id) ON DELETE SET NULL ON UPDATE RESTRICT,
  CONSTRAINT chk_payment_recon_amounts CHECK (expected_amount > 0 AND verified_amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
