-- ============================================================================
-- Service: order-service
-- Schema:  cleanhome_order
-- Migration: 003_order_status_enums_and_idempotency (DOWN)
-- ============================================================================

UPDATE service_orders SET order_status = 'PENDING_CONFIRMATION' WHERE order_status = 'PENDING';
ALTER TABLE service_orders
  MODIFY COLUMN order_status ENUM(
    'PENDING_CONFIRMATION',
    'CONFIRMED',
    'ASSIGNED',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED'
  ) NOT NULL DEFAULT 'PENDING_CONFIRMATION';

UPDATE product_orders SET order_status = 'PENDING_CONFIRMATION' WHERE order_status = 'PENDING';
UPDATE product_orders SET order_status = 'PACKING' WHERE order_status = 'PROCESSING';
UPDATE product_orders SET order_status = 'SHIPPING' WHERE order_status = 'SHIPPED';
ALTER TABLE product_orders
  MODIFY COLUMN order_status ENUM(
    'PENDING_CONFIRMATION',
    'CONFIRMED',
    'PACKING',
    'SHIPPING',
    'DELIVERED',
    'COMPLETED',
    'CANCELLED'
  ) NOT NULL DEFAULT 'PENDING_CONFIRMATION';
