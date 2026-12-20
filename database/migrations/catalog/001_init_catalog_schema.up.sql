-- ============================================================================
-- Service: catalog-service
-- Schema:  cleanhome_catalog
-- Migration: 001_init_catalog_schema (UP)
-- Purpose: Cleaning service categories, services, configurable options/packages,
--          pricing tiers, and service gallery images.
-- ============================================================================

CREATE TABLE service_categories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(40) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  status ENUM('ACTIVE', 'HIDDEN', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_catalog_categories_code UNIQUE (code),
  CONSTRAINT uq_catalog_categories_slug UNIQUE (slug),
  KEY idx_catalog_categories_status_sort (status, sort_order, deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE services (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id BIGINT UNSIGNED NOT NULL,
  code VARCHAR(40) NOT NULL,
  slug VARCHAR(150) NOT NULL,
  name VARCHAR(160) NOT NULL,
  short_description VARCHAR(500) NULL,
  description TEXT NULL,
  unit_label VARCHAR(40) NOT NULL,
  base_price DECIMAL(15, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'VND',
  base_duration_minutes INT UNSIGNED NOT NULL,
  min_quantity DECIMAL(10, 2) NOT NULL DEFAULT 1.00,
  max_quantity DECIMAL(10, 2) NULL,
  required_staff_count SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  status ENUM('ACTIVE', 'HIDDEN', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_catalog_services_code UNIQUE (code),
  CONSTRAINT uq_catalog_services_slug UNIQUE (slug),
  KEY idx_catalog_services_category_status (category_id, status, sort_order),
  KEY idx_catalog_services_deleted (deleted_at),
  CONSTRAINT fk_catalog_services_category FOREIGN KEY (category_id) REFERENCES service_categories (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_catalog_services_price CHECK (base_price >= 0),
  CONSTRAINT chk_catalog_services_duration CHECK (base_duration_minutes > 0),
  CONSTRAINT chk_catalog_services_qty CHECK (min_quantity > 0 AND (max_quantity IS NULL OR max_quantity >= min_quantity)),
  CONSTRAINT chk_catalog_services_staff CHECK (required_staff_count >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE service_options (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  service_id BIGINT UNSIGNED NOT NULL,
  code VARCHAR(50) NOT NULL,
  name VARCHAR(150) NOT NULL,
  description VARCHAR(500) NULL,
  option_type ENUM('PACKAGE_TIER', 'ADDON', 'PROPERTY_SIZE') NOT NULL DEFAULT 'PACKAGE_TIER',
  price_delta DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  duration_delta_minutes INT NOT NULL DEFAULT 0,
  is_required TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_catalog_service_options_code UNIQUE (service_id, code),
  KEY idx_catalog_service_options_active (service_id, is_active, sort_order),
  CONSTRAINT fk_catalog_options_service FOREIGN KEY (service_id) REFERENCES services (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE service_prices (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  service_id BIGINT UNSIGNED NOT NULL,
  service_option_id BIGINT UNSIGNED NULL,
  price_name VARCHAR(120) NOT NULL,
  unit_price DECIMAL(15, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'VND',
  min_qty DECIMAL(10, 2) NOT NULL DEFAULT 1.00,
  max_qty DECIMAL(10, 2) NULL,
  effective_from DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  effective_to DATETIME(3) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_catalog_prices_lookup (service_id, is_active, effective_from, effective_to),
  KEY idx_catalog_prices_option (service_option_id),
  CONSTRAINT fk_catalog_prices_service FOREIGN KEY (service_id) REFERENCES services (id) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT fk_catalog_prices_option FOREIGN KEY (service_option_id) REFERENCES service_options (id) ON DELETE SET NULL ON UPDATE RESTRICT,
  CONSTRAINT chk_catalog_prices_amount CHECK (unit_price >= 0),
  CONSTRAINT chk_catalog_prices_qty_range CHECK (min_qty > 0 AND (max_qty IS NULL OR max_qty >= min_qty)),
  CONSTRAINT chk_catalog_prices_window CHECK (effective_to IS NULL OR effective_to > effective_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE service_images (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  service_id BIGINT UNSIGNED NOT NULL,
  image_url VARCHAR(500) NOT NULL,
  alt_text VARCHAR(200) NULL,
  is_primary TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_catalog_images_service_sort (service_id, is_primary, sort_order),
  CONSTRAINT fk_catalog_images_service FOREIGN KEY (service_id) REFERENCES services (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
