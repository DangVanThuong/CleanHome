-- ============================================================================
-- Service: user-service
-- Schema:  cleanhome_user
-- Migration: 002_user_address_note_and_default (UP)
-- Purpose:
--   1. Allow nullable users.phone for newly registered email accounts before
--      they update their phone in User Service.
--   2. Add `note` and unified `is_default` flag + composite index to
--      `user_addresses`, normalizing any existing seeded addresses so each
--      user has at most one active default address.
-- ============================================================================

ALTER TABLE users
  MODIFY COLUMN phone VARCHAR(20) NULL;

ALTER TABLE user_addresses
  ADD COLUMN note VARCHAR(500) NULL AFTER full_address,
  ADD COLUMN is_default TINYINT(1) NOT NULL DEFAULT 0 AFTER longitude,
  ADD KEY idx_user_addresses_user_default (user_id, is_default, deleted_at);

UPDATE user_addresses ua
INNER JOIN (
  SELECT user_id, MIN(id) AS keep_id
  FROM user_addresses
  WHERE deleted_at IS NULL
    AND (is_default_service = 1 OR is_default_delivery = 1)
  GROUP BY user_id
) chosen ON chosen.keep_id = ua.id
SET ua.is_default = 1;
