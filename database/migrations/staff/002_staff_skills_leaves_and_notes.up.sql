-- ============================================================================
-- Service: staff-service
-- Schema:  cleanhome_staff
-- Migration: 002_staff_skills_leaves_and_notes (UP)
-- Purpose:
--   1. Add bio and avatar_url to staff_profiles.
--   2. Add staff_skills and staff_profile_skills for skill-based matching.
--   3. Add staff_leave_requests for leave submission and ADMIN review.
--   4. Add staff_job_notes for staff job execution notes/reports.
-- ============================================================================

ALTER TABLE staff_profiles
  ADD COLUMN bio TEXT NULL AFTER service_zone,
  ADD COLUMN avatar_url VARCHAR(500) NULL AFTER bio;

CREATE TABLE staff_skills (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(500) NULL,
  service_code VARCHAR(40) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_staff_skills_code UNIQUE (code),
  KEY idx_staff_skills_service_code (service_code, is_active, deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE staff_profile_skills (
  staff_id BIGINT UNSIGNED NOT NULL,
  skill_id BIGINT UNSIGNED NOT NULL,
  proficiency_level ENUM('BASIC', 'INTERMEDIATE', 'EXPERT') NOT NULL DEFAULT 'INTERMEDIATE',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (staff_id, skill_id),
  KEY idx_sps_skill (skill_id),
  CONSTRAINT fk_sps_staff FOREIGN KEY (staff_id) REFERENCES staff_profiles (id) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT fk_sps_skill FOREIGN KEY (skill_id) REFERENCES staff_skills (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE staff_leave_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  staff_id BIGINT UNSIGNED NOT NULL,
  start_at DATETIME(3) NOT NULL,
  end_at DATETIME(3) NOT NULL,
  reason VARCHAR(500) NOT NULL,
  status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  reviewed_by_user_id BIGINT UNSIGNED NULL,
  reviewed_at DATETIME(3) NULL,
  review_note VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_slr_staff_status (staff_id, status, start_at, end_at),
  CONSTRAINT fk_slr_staff FOREIGN KEY (staff_id) REFERENCES staff_profiles (id) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT chk_slr_window CHECK (end_at > start_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE staff_job_notes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  schedule_id BIGINT UNSIGNED NOT NULL,
  staff_id BIGINT UNSIGNED NOT NULL,
  service_order_id BIGINT UNSIGNED NOT NULL,
  note TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_sjn_schedule (schedule_id, created_at),
  CONSTRAINT fk_sjn_schedule FOREIGN KEY (schedule_id) REFERENCES staff_schedules (id) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT fk_sjn_staff FOREIGN KEY (staff_id) REFERENCES staff_profiles (id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
