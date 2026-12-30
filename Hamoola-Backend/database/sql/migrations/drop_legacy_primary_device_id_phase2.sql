-- Idempotent Phase 2 migration: Remove legacy identity.users.primary_device_id column
-- Safe to run after Hamoola-Backend has been updated to use identity.trusted_devices exclusively.
BEGIN;

ALTER TABLE identity.users
    DROP COLUMN IF EXISTS primary_device_id;

COMMIT;
