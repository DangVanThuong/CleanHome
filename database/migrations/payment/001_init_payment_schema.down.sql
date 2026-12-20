-- ============================================================================
-- Service: payment-service
-- Migration: 001_init_payment_schema (DOWN)
-- ============================================================================

DROP TABLE IF EXISTS payment_reconciliations;
DROP TABLE IF EXISTS payment_callbacks;
DROP TABLE IF EXISTS payment_transactions;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS payment_methods;
