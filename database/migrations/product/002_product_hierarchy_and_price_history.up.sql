-- ============================================================================
-- Service: product-service
-- Schema:  cleanhome_product
-- Migration: 002_product_hierarchy_and_price_history (UP)
-- Purpose:
--   1. Add parent_id (parent/child hierarchy) and image_url to product_categories.
--   2. Add ARCHIVED status to products.status ENUM (preserving existing values).
--   3. Add compare_at_price to product_variants with non-negative CHECK constraint.
--   4. Add product_price_history for immutable price versioning on products & variants.
--   5. Backfill initial active price history rows for existing products & variants.
-- Note: Stock quantities remain strictly owned by inventory-service.
-- ============================================================================

ALTER TABLE product_categories
  ADD COLUMN parent_id BIGINT UNSIGNED NULL AFTER id,
  ADD COLUMN image_url VARCHAR(500) NULL AFTER description,
  ADD KEY idx_product_categories_parent (parent_id, status, sort_order),
  ADD CONSTRAINT fk_product_categories_parent
    FOREIGN KEY (parent_id) REFERENCES product_categories (id)
    ON DELETE SET NULL
    ON UPDATE RESTRICT;

ALTER TABLE products
  MODIFY COLUMN status ENUM('ACTIVE', 'INACTIVE', 'ARCHIVED', 'DISCONTINUED') NOT NULL DEFAULT 'ACTIVE';

ALTER TABLE product_variants
  ADD COLUMN compare_at_price DECIMAL(15, 2) NULL AFTER price,
  ADD CONSTRAINT chk_product_variants_compare_price
    CHECK (compare_at_price IS NULL OR compare_at_price >= price);

CREATE TABLE product_price_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id BIGINT UNSIGNED NOT NULL,
  variant_id BIGINT UNSIGNED NULL,
  price DECIMAL(15, 2) NOT NULL,
  compare_at_price DECIMAL(15, 2) NULL,
  currency CHAR(3) NOT NULL DEFAULT 'VND',
  effective_from DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  effective_to DATETIME(3) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  change_reason VARCHAR(200) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_product_price_history_lookup (product_id, variant_id, is_active, effective_from),
  KEY idx_product_price_history_variant (variant_id, is_active),
  CONSTRAINT fk_product_price_history_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,
  CONSTRAINT fk_product_price_history_variant
    FOREIGN KEY (variant_id) REFERENCES product_variants (id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,
  CONSTRAINT chk_product_price_history_price
    CHECK (price >= 0 AND (compare_at_price IS NULL OR compare_at_price >= price)),
  CONSTRAINT chk_product_price_history_window
    CHECK (effective_to IS NULL OR effective_to > effective_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO product_price_history (product_id, variant_id, price, compare_at_price, currency, is_active, change_reason)
SELECT id, NULL, base_price, compare_at_price, currency, 1, 'Initial price backfill'
FROM products
WHERE deleted_at IS NULL;

INSERT INTO product_price_history (product_id, variant_id, price, compare_at_price, currency, is_active, change_reason)
SELECT pv.product_id, pv.id, pv.price, pv.compare_at_price, p.currency, 1, 'Initial variant price backfill'
FROM product_variants pv
INNER JOIN products p ON p.id = pv.product_id
WHERE pv.deleted_at IS NULL AND p.deleted_at IS NULL;
