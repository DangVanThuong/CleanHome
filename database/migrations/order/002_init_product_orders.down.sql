-- ============================================================================
-- Service: order-service
-- Migration: 002_init_product_orders (DOWN)
-- ============================================================================

DROP TABLE IF EXISTS product_order_status_history;
DROP TABLE IF EXISTS product_order_addresses;
DROP TABLE IF EXISTS product_order_items;
DROP TABLE IF EXISTS product_orders;
