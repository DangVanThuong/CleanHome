-- ============================================================================
-- Service: order-service
-- Schema:  cleanhome_order
-- Migration: 004_order_inventory_integration (DOWN)
-- ============================================================================

DROP TABLE IF EXISTS order_integration_tasks;
DROP TABLE IF EXISTS product_order_inventory_reservations;
