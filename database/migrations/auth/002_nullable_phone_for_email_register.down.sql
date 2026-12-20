-- ============================================================================
-- Service: auth-service
-- Migration: 002_nullable_phone_for_email_register (DOWN)
-- ============================================================================

ALTER TABLE user_credentials
  MODIFY COLUMN phone VARCHAR(20) NOT NULL;
