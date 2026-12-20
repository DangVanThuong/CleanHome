-- ============================================================================
-- Service: auth-service
-- Schema:  cleanhome_auth
-- Migration: 002_nullable_phone_for_email_register (UP)
-- Purpose: Allows email-based CUSTOMER registration when phone is not provided
--          upfront, while keeping UNIQUE enforcement for all non-null phones.
-- ============================================================================

ALTER TABLE user_credentials
  MODIFY COLUMN phone VARCHAR(20) NULL;
