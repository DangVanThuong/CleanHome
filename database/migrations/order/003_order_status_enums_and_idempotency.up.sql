-- ============================================================================
-- Service: order-service
-- Schema:  cleanhome_order
-- Migration: 003_order_status_enums_and_idempotency (UP)
-- Purpose:
--   Align service_orders.order_status and product_orders.order_status ENUMs
--   with Task 07 lifecycle states (PENDING default) while preserving existing
--   enum values for backward compatibility.
-- ============================================================================

ALTER TABLE service_orders
  MODIFY COLUMN order_status ENUM(
    'PENDING',
    'PENDING_CONFIRMATION',
    'CONFIRMED',
    'ASSIGNED',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED'
  ) NOT NULL DEFAULT 'PENDING';

ALTER TABLE product_orders
  MODIFY COLUMN order_status ENUM(
    'PENDING',
    'PENDING_CONFIRMATION',
    'CONFIRMED',
    'PROCESSING',
    'PACKING',
    'SHIPPED',
    'SHIPPING',
    'DELIVERED',
    'COMPLETED',
    'CANCELLED'
  ) NOT NULL DEFAULT 'PENDING';
