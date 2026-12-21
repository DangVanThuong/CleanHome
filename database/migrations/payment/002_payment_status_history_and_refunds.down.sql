-- ============================================================================
-- Service: payment-service
-- Schema:  cleanhome_payment
-- Migration: 002_payment_status_history_and_refunds (DOWN)
-- ============================================================================

DROP TABLE IF EXISTS payment_refunds;
DROP TABLE IF EXISTS payment_status_history;

ALTER TABLE payments
  DROP CHECK chk_payments_refund_amount,
  DROP COLUMN expires_at,
  DROP COLUMN bank_transfer_content,
  DROP COLUMN refund_status,
  DROP COLUMN refunded_amount;
