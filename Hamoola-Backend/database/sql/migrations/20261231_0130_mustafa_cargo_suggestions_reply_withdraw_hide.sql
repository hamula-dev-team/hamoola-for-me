-- ============================================================================
-- Rule 18 Migration: Cargo Item Suggestions Clarification Reply, Withdraw,
-- and Account-Scoped Hide (preserving 30-day rejection dedupe & audit log)
-- Author: track/mustafa
-- Idempotent: safe to run multiple times via migrate-db.ps1
-- ============================================================================

BEGIN;

-- 1. Extend status CHECK constraint to allow shipper-initiated 'Withdrawn'
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_cis_status'
          AND connamespace = 'administration'::regnamespace
    ) THEN
        ALTER TABLE administration.cargo_item_suggestions
            DROP CONSTRAINT chk_cis_status;
    END IF;

    ALTER TABLE administration.cargo_item_suggestions
        ADD CONSTRAINT chk_cis_status CHECK (
            status IN (
                'Pending',
                'NeedsClarification',
                'Approved',
                'MatchedExisting',
                'Rejected',
                'ReferredToSafety',
                'Withdrawn'
            )
        );
END $$;

-- 2. Add clarification reply and owner-scoped soft hide columns
ALTER TABLE administration.cargo_item_suggestions
    ADD COLUMN IF NOT EXISTS last_clarification_reply text NULL,
    ADD COLUMN IF NOT EXISTS last_clarified_at_utc    timestamptz NULL,
    ADD COLUMN IF NOT EXISTS owner_hidden_at_utc      timestamptz NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_cis_clarification_reply_nonempty'
          AND connamespace = 'administration'::regnamespace
    ) THEN
        ALTER TABLE administration.cargo_item_suggestions
            ADD CONSTRAINT chk_cis_clarification_reply_nonempty CHECK (
                last_clarification_reply IS NULL OR btrim(last_clarification_reply) <> ''
            );
    END IF;
END $$;

-- 3. Add follower-scoped soft hide column (does not affect global moderation or dedupe)
ALTER TABLE administration.cargo_item_suggestion_followers
    ADD COLUMN IF NOT EXISTS hidden_at_utc timestamptz NULL;

COMMIT;
