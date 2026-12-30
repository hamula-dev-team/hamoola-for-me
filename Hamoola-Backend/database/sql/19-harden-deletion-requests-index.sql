-- 19-harden-deletion-requests-index.sql
-- Adds the missing index declared by AccountDeletionRequestConfiguration on identity.account_deletion_requests(user_id).

BEGIN;

CREATE INDEX IF NOT EXISTS idx_account_deletion_requests_user
    ON identity.account_deletion_requests (user_id);

COMMIT;
