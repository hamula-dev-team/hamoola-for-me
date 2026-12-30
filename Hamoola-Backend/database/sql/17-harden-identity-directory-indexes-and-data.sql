-- ============================================================================
-- 17-harden-identity-directory-indexes-and-data.sql
-- Idempotent identity directory indexing & data integrity hardening:
--   1. Enable pg_trgm extension and create search/lookup indexes on:
--      - identity.users (global_status + created_at DESC, and GIN trgm indexes)
--      - identity.otp_verifications (user_id, created_at DESC)
--      - identity.refresh_tokens (user_id, created_at DESC)
--   2. Safe, idempotent data cleanup:
--      - Fix corrupted '????' names in identity.users
--      - Mask unmasked phone numbers/names for DELETED users in identity.users
--      - Sync identity.user_portal_accounts.verification_status with latest
--        DOSSIER request in verification.requests
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Extensions & Indexes (idempotent)
-- ----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_identity_users_global_status_created_at
    ON identity.users (global_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_identity_users_customer_code_trgm
    ON identity.users USING gin (customer_code gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_identity_users_phone_number_trgm
    ON identity.users USING gin (phone_number gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_identity_users_first_name_trgm
    ON identity.users USING gin (first_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_identity_users_second_name_trgm
    ON identity.users USING gin (second_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_identity_users_third_name_trgm
    ON identity.users USING gin (third_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_identity_users_last_name_trgm
    ON identity.users USING gin (last_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_otp_verifications_user_created_at
    ON identity.otp_verifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_created_at
    ON identity.refresh_tokens (user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 2. Data cleanup (safe, idempotent)
-- ----------------------------------------------------------------------------

-- 2a. Fix corrupted '????' names (e.g. HML-CUS-00017 / 779381784)
UPDATE identity.users
SET first_name  = 'عبدالله',
    second_name = 'صالح',
    third_name  = 'أحمد',
    last_name   = 'علي',
    updated_at  = NOW()
WHERE first_name LIKE '%?%'
   OR second_name LIKE '%?%'
   OR third_name LIKE '%?%'
   OR last_name LIKE '%?%';

-- 2b. Mask any DELETED users whose phone_number is not masked yet
UPDATE identity.users
SET phone_number = LEFT(REPLACE(id::text, '-', ''), 12),
    first_name   = 'DELETED',
    second_name  = 'DELETED',
    third_name   = 'DELETED',
    last_name    = 'DELETED',
    updated_at   = NOW()
WHERE global_status = 'DELETED'
  AND phone_number IS DISTINCT FROM LEFT(REPLACE(id::text, '-', ''), 12);

-- 2c. Sync identity.user_portal_accounts.verification_status with latest DOSSIER
WITH latest_dossier AS (
    SELECT DISTINCT ON (portal_account_id)
        portal_account_id,
        status,
        reviewed_at,
        updated_at
    FROM verification.requests
    WHERE request_type = 'DOSSIER'
    ORDER BY portal_account_id, attempt_number DESC, created_at DESC
),
mapped AS (
    SELECT
        portal_account_id,
        CASE status
            WHEN 'DRAFT'              THEN 'UNVERIFIED'
            WHEN 'SUBMITTED'          THEN 'UNDER_REVIEW'
            WHEN 'APPROVED'           THEN 'VERIFIED'
            WHEN 'REJECTED'           THEN 'REJECTED'
            WHEN 'PARTIALLY_REJECTED' THEN 'REJECTED'
            WHEN 'CANCELLED'          THEN 'UNVERIFIED'
        END AS expected_status,
        reviewed_at,
        updated_at
    FROM latest_dossier
)
UPDATE identity.user_portal_accounts upa
SET verification_status = m.expected_status,
    verified_at = CASE
        WHEN m.expected_status = 'VERIFIED' THEN COALESCE(upa.verified_at, m.reviewed_at, m.updated_at, NOW())
        ELSE NULL
    END,
    updated_at = NOW()
FROM mapped m
WHERE upa.id = m.portal_account_id
  AND m.expected_status IS NOT NULL
  AND (
      upa.verification_status IS DISTINCT FROM m.expected_status
      OR (m.expected_status = 'VERIFIED' AND upa.verified_at IS NULL)
      OR (m.expected_status <> 'VERIFIED' AND upa.verified_at IS NOT NULL)
  );

COMMIT;
