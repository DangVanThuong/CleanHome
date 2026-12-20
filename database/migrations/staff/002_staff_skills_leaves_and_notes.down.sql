-- ============================================================================
-- Service: staff-service
-- Schema:  cleanhome_staff
-- Migration: 002_staff_skills_leaves_and_notes (DOWN)
-- ============================================================================

DROP TABLE IF EXISTS staff_job_notes;
DROP TABLE IF EXISTS staff_leave_requests;
DROP TABLE IF EXISTS staff_profile_skills;
DROP TABLE IF EXISTS staff_skills;

ALTER TABLE staff_profiles
  DROP COLUMN avatar_url,
  DROP COLUMN bio;
