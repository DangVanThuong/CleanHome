-- ============================================================================
-- Service: catalog-service
-- Schema:  cleanhome_catalog
-- Migration: 002_category_parent_and_image (UP)
-- Purpose:
--   Add self-referencing parent_id (parent/child category hierarchy) and
--   image_url (category thumbnail) to service_categories.
-- ============================================================================

ALTER TABLE service_categories
  ADD COLUMN parent_id BIGINT UNSIGNED NULL AFTER id,
  ADD COLUMN image_url VARCHAR(500) NULL AFTER description,
  ADD KEY idx_catalog_categories_parent (parent_id, status, sort_order),
  ADD CONSTRAINT fk_catalog_categories_parent
    FOREIGN KEY (parent_id) REFERENCES service_categories (id)
    ON DELETE SET NULL
    ON UPDATE RESTRICT;
