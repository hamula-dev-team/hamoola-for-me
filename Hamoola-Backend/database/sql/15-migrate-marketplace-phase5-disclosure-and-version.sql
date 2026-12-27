-- Phase 5: Marketplace Disclosure Gate Acknowledgement & Audit Columns
-- Idempotent migration (safe to re-run). Does NOT modify Shehab's schemas (identity.*, profiles.*, transport_resources.*).

BEGIN;

ALTER TABLE marketplace.bids
    ADD COLUMN IF NOT EXISTS disclosure_acknowledged boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS disclosure_acknowledged_at_utc timestamptz NULL,
    ADD COLUMN IF NOT EXISTS disclosure_snapshot_hash text NULL;

ALTER TABLE marketplace.load_awards
    ADD COLUMN IF NOT EXISTS disclosure_acknowledged boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS disclosure_acknowledged_at_utc timestamptz NULL,
    ADD COLUMN IF NOT EXISTS disclosure_snapshot_hash text NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_bids_disclosure_consistency'
          AND conrelid = 'marketplace.bids'::regclass
    ) THEN
        ALTER TABLE marketplace.bids
            ADD CONSTRAINT chk_bids_disclosure_consistency CHECK (
                disclosure_acknowledged = false
                OR (
                    disclosure_acknowledged_at_utc IS NOT NULL
                    AND btrim(COALESCE(disclosure_snapshot_hash, '')) <> ''
                )
            );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_load_awards_disclosure_consistency'
          AND conrelid = 'marketplace.load_awards'::regclass
    ) THEN
        ALTER TABLE marketplace.load_awards
            ADD CONSTRAINT chk_load_awards_disclosure_consistency CHECK (
                disclosure_acknowledged = false
                OR (
                    disclosure_acknowledged_at_utc IS NOT NULL
                    AND btrim(COALESCE(disclosure_snapshot_hash, '')) <> ''
                )
            );
    END IF;
END $$;

COMMIT;
