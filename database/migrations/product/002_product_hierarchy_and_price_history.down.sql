-- ============================================================================
-- Service: product-service
-- Schema:  cleanhome_product
-- Migration: 002_product_hierarchy_and_price_history (DOWN)
-- ============================================================================

DROP TABLE IF EXISTS product_price_history;

ALTER TABLE product_variants
  DROP CHECK chk_product_variants_compare_price,
  DROP COLUMN compare_at_price;

UPDATE products
SET status = 'DISCONTINUED'
WHERE status = 'ARCHIVED';

ALTER TABLE products
  MODIFY COLUMN status ENUM('ACTIVE', 'INACTIVE', 'DISCONTINUED') NOT NULL DEFAULT 'ACTIVE';

ALTER TABLE product_categories
  DROP FOREIGN KEY fk_product_categories_parent,
  DROP INDEX idx_product_categories_parent,
  DROP COLUMN image_url,
  DROP COLUMN parent_id;
