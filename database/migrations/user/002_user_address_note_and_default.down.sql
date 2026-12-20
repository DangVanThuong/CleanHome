-- ============================================================================
-- Service: user-service
-- Migration: 002_user_address_note_and_default (DOWN)
-- ============================================================================

ALTER TABLE user_addresses
  DROP INDEX idx_user_addresses_user_default,
  DROP COLUMN is_default,
  DROP COLUMN note;

UPDATE users
SET phone = CONCAT('099', LPAD(id, 7, '0'))
WHERE phone IS NULL;

ALTER TABLE users
  MODIFY COLUMN phone VARCHAR(20) NOT NULL;
