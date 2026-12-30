BEGIN;

-- 1a. Revoke older duplicate active sessions per (user_id, portal_account_id, trusted_device_id)
WITH ranked_trusted AS (
    SELECT
        id,
        ROW_NUMBER() OVER (
            PARTITION BY user_id, portal_account_id, trusted_device_id
            ORDER BY created_at DESC, id DESC
        ) AS rn
    FROM identity.refresh_tokens
    WHERE revoked_at IS NULL
      AND trusted_device_id IS NOT NULL
)
UPDATE identity.refresh_tokens rt
SET revoked_at = now(),
    revoke_reason = 'DEDUP_DEVICE_SESSION'
FROM ranked_trusted r
WHERE rt.id = r.id
  AND r.rn > 1
  AND rt.revoked_at IS NULL;

-- 1b. Revoke older duplicate active sessions per (user_id, portal_account_id, device_id) when untrusted
WITH ranked_untrusted AS (
    SELECT
        id,
        ROW_NUMBER() OVER (
            PARTITION BY user_id, portal_account_id, device_id
            ORDER BY created_at DESC, id DESC
        ) AS rn
    FROM identity.refresh_tokens
    WHERE revoked_at IS NULL
      AND trusted_device_id IS NULL
      AND device_id IS NOT NULL
)
UPDATE identity.refresh_tokens rt
SET revoked_at = now(),
    revoke_reason = 'DEDUP_DEVICE_SESSION'
FROM ranked_untrusted r
WHERE rt.id = r.id
  AND r.rn > 1
  AND rt.revoked_at IS NULL;

-- 2. Enforce at most one active session per (user, portal_account, device)
CREATE UNIQUE INDEX IF NOT EXISTS uq_identity_refresh_tokens_one_active_per_trusted_device
    ON identity.refresh_tokens (user_id, portal_account_id, trusted_device_id)
    WHERE (revoked_at IS NULL AND trusted_device_id IS NOT NULL);

CREATE UNIQUE INDEX IF NOT EXISTS uq_identity_refresh_tokens_one_active_per_untrusted_device
    ON identity.refresh_tokens (user_id, portal_account_id, device_id)
    WHERE (revoked_at IS NULL AND trusted_device_id IS NULL AND device_id IS NOT NULL);

COMMIT;
