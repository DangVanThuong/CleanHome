-- ============================================================================
-- Service: user-service
-- Schema:  cleanhome_user
-- Migration: 001_init_user_schema (UP)
-- Purpose: User directory, personal profiles, and multiple service/delivery
--          addresses. Password hashes are strictly excluded from this service.
-- ============================================================================

CREATE TABLE users (
  id BIGINT UNSIGNED NOT NULL,
  user_code VARCHAR(32) NOT NULL,
  email VARCHAR(191) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  role_code ENUM('CUSTOMER', 'STAFF', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER',
  status ENUM('ACTIVE', 'LOCKED', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_user_users_code UNIQUE (user_code),
  CONSTRAINT uq_user_users_email UNIQUE (email),
  CONSTRAINT uq_user_users_phone UNIQUE (phone),
  KEY idx_user_users_role_status (role_code, status),
  KEY idx_user_users_deleted (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE user_profiles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  avatar_url VARCHAR(500) NULL,
  gender ENUM('MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED') NOT NULL DEFAULT 'UNSPECIFIED',
  date_of_birth DATE NULL,
  preferred_language VARCHAR(10) NOT NULL DEFAULT 'vi',
  note VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_user_profiles_user UNIQUE (user_id),
  KEY idx_user_profiles_full_name (full_name),
  CONSTRAINT fk_user_profiles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE user_addresses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  label VARCHAR(60) NULL,
  address_usage ENUM('SERVICE', 'DELIVERY', 'BOTH') NOT NULL DEFAULT 'BOTH',
  contact_name VARCHAR(120) NOT NULL,
  contact_phone VARCHAR(20) NOT NULL,
  province_name VARCHAR(100) NOT NULL,
  district_name VARCHAR(100) NOT NULL,
  ward_name VARCHAR(100) NOT NULL,
  street_address VARCHAR(255) NOT NULL,
  full_address VARCHAR(500) NOT NULL,
  dwelling_type ENUM('APARTMENT', 'TOWNHOUSE', 'VILLA', 'BOARDING_ROOM', 'OFFICE', 'OTHER') NULL,
  area_sqm DECIMAL(8, 2) NULL,
  latitude DECIMAL(10, 7) NULL,
  longitude DECIMAL(10, 7) NULL,
  is_default_service TINYINT(1) NOT NULL DEFAULT 0,
  is_default_delivery TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  KEY idx_user_addresses_user_usage (user_id, address_usage, deleted_at),
  KEY idx_user_addresses_defaults (user_id, is_default_service, is_default_delivery),
  CONSTRAINT fk_user_addresses_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT chk_user_addresses_area CHECK (area_sqm IS NULL OR area_sqm > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
