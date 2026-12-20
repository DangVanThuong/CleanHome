-- ============================================================================
-- Service: order-service
-- Migration: 001_init_service_orders (DOWN)
-- ============================================================================

DROP TABLE IF EXISTS service_order_status_history;
DROP TABLE IF EXISTS service_order_assignments;
DROP TABLE IF EXISTS service_order_addresses;
DROP TABLE IF EXISTS service_order_items;
DROP TABLE IF EXISTS service_orders;
