-- ============================================================================
-- Service: catalog-service
-- Schema:  cleanhome_catalog
-- Migration: 002_category_parent_and_image (DOWN)
-- ============================================================================

ALTER TABLE service_categories
  DROP FOREIGN KEY fk_catalog_categories_parent,
  DROP INDEX idx_catalog_categories_parent,
  DROP COLUMN image_url,
  DROP COLUMN parent_id;
