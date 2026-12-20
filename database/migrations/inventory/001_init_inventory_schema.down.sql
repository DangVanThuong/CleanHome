-- ============================================================================
-- Service: inventory-service
-- Migration: 001_init_inventory_schema (DOWN)
-- ============================================================================

DROP TABLE IF EXISTS stock_adjustments;
DROP TABLE IF EXISTS stock_reservations;
DROP TABLE IF EXISTS stock_movements;
DROP TABLE IF EXISTS inventory_transactions;
DROP TABLE IF EXISTS inventory_items;
DROP TABLE IF EXISTS warehouses;
