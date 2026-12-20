-- ============================================================================
-- Service: staff-service
-- Schema:  cleanhome_staff
-- Migration: 001_init_staff_schema (UP)
-- Purpose: Cleaning staff profiles, assigned service schedules, availability
--          windows, and service execution history.
--          Note: Staff strictly execute home cleaning service orders only.
-- ============================================================================

CREATE TABLE staff_profiles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  staff_code VARCHAR(32) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(191) NULL,
  service_zone VARCHAR(150) NOT NULL,
  specialties_json JSON NULL,
  experience_years SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  verification_status ENUM('PENDING', 'VERIFIED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  work_status ENUM('ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  is_accepting_jobs TINYINT(1) NOT NULL DEFAULT 1,
  joined_at DATE NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_staff_profiles_user UNIQUE (user_id),
  CONSTRAINT uq_staff_profiles_code UNIQUE (staff_code),
  CONSTRAINT uq_staff_profiles_phone UNIQUE (phone),
  CONSTRAINT uq_staff_profiles_email UNIQUE (email),
  KEY idx_staff_profiles_dispatch (work_status, verification_status, is_accepting_jobs, deleted_at),
  KEY idx_staff_profiles_zone (service_zone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE staff_schedules (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  staff_id BIGINT UNSIGNED NOT NULL,
  service_order_id BIGINT UNSIGNED NOT NULL,
  service_order_code VARCHAR(32) NOT NULL,
  scheduled_start_at DATETIME(3) NOT NULL,
  scheduled_end_at DATETIME(3) NOT NULL,
  schedule_status ENUM('ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'ASSIGNED',
  customer_address_summary VARCHAR(500) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_staff_schedules_order UNIQUE (staff_id, service_order_id),
  KEY idx_staff_schedules_window (staff_id, scheduled_start_at, scheduled_end_at),
  KEY idx_staff_schedules_status (schedule_status, scheduled_start_at),
  CONSTRAINT fk_staff_schedules_profile FOREIGN KEY (staff_id) REFERENCES staff_profiles (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_staff_schedules_window CHECK (scheduled_end_at > scheduled_start_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE staff_availability (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  staff_id BIGINT UNSIGNED NOT NULL,
  day_of_week TINYINT UNSIGNED NULL,
  specific_date DATE NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  availability_status ENUM('AVAILABLE', 'UNAVAILABLE') NOT NULL DEFAULT 'AVAILABLE',
  note VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_staff_avail_lookup (staff_id, specific_date, day_of_week, availability_status),
  CONSTRAINT fk_staff_avail_profile FOREIGN KEY (staff_id) REFERENCES staff_profiles (id) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT chk_staff_avail_day CHECK (day_of_week IS NULL OR day_of_week BETWEEN 0 AND 6),
  CONSTRAINT chk_staff_avail_target CHECK (day_of_week IS NOT NULL OR specific_date IS NOT NULL),
  CONSTRAINT chk_staff_avail_time CHECK (end_time > start_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE staff_service_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  staff_id BIGINT UNSIGNED NOT NULL,
  service_order_id BIGINT UNSIGNED NOT NULL,
  service_order_code VARCHAR(32) NOT NULL,
  event_type ENUM(
    'JOB_ASSIGNED',
    'JOB_ACCEPTED',
    'JOB_STARTED',
    'JOB_COMPLETED',
    'JOB_CANCELLED',
    'JOB_REPLACED'
  ) NOT NULL,
  occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  duration_minutes INT UNSIGNED NULL,
  note VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_staff_history_staff_time (staff_id, occurred_at),
  KEY idx_staff_history_service_order (service_order_id),
  CONSTRAINT fk_staff_history_profile FOREIGN KEY (staff_id) REFERENCES staff_profiles (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
