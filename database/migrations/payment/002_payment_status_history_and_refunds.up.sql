-- ============================================================================
-- Service: payment-service
-- Schema:  cleanhome_payment
-- Migration: 002_payment_status_history_and_refunds (UP)
-- Purpose:
--   1. Add refund tracking, expiry, and bank transfer content to payments.
--   2. Add payment_status_history for immutable audit trail.
--   3. Add payment_refunds for full & partial refunds.
-- ============================================================================

ALTER TABLE payments
  ADD COLUMN refunded_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00 AFTER paid_amount,
  ADD COLUMN refund_status ENUM('NONE', 'PARTIALLY_REFUNDED', 'REFUNDED') NOT NULL DEFAULT 'NONE' AFTER payment_status,
  ADD COLUMN bank_transfer_content VARCHAR(200) NULL AFTER bank_transfer_reference,
  ADD COLUMN expires_at DATETIME(3) NULL AFTER confirmed_by_user_id,
  ADD CONSTRAINT chk_payments_refund_amount CHECK (refunded_amount >= 0 AND refunded_amount <= paid_amount);

CREATE TABLE payment_status_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  payment_id BIGINT UNSIGNED NOT NULL,
  from_status VARCHAR(40) NULL,
  to_status VARCHAR(40) NOT NULL,
  actor_type ENUM('CUSTOMER', 'STAFF', 'ADMIN', 'SYSTEM', 'PROVIDER') NOT NULL,
  actor_user_id BIGINT UNSIGNED NULL,
  reason VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_psh_payment_created (payment_id, created_at),
  CONSTRAINT fk_psh_payment FOREIGN KEY (payment_id) REFERENCES payments (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE payment_refunds (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  refund_code VARCHAR(36) NOT NULL,
  payment_id BIGINT UNSIGNED NOT NULL,
  idempotency_key VARCHAR(80) NOT NULL,
  amount DECIMAL(15, 2) NOT NULL,
  reason VARCHAR(500) NOT NULL,
  status ENUM('SUCCEEDED', 'FAILED') NOT NULL DEFAULT 'SUCCEEDED',
  refunded_by_user_id BIGINT UNSIGNED NOT NULL,
  provider_refund_no VARCHAR(80) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_payment_refunds_code UNIQUE (refund_code),
  CONSTRAINT uq_payment_refunds_idempotency UNIQUE (idempotency_key),
  KEY idx_payment_refunds_payment (payment_id, created_at),
  CONSTRAINT fk_payment_refunds_payment FOREIGN KEY (payment_id) REFERENCES payments (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_payment_refunds_amount CHECK (amount > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
