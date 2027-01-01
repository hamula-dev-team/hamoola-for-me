-- Rule 18 idempotent migration (Task 2C / DEC-PROD-028):
-- Persist the owner's preferred publishing audience on each independent load.
-- Legacy loads remain NULL and resolve their audience against the live role policy at publish time.

BEGIN;

ALTER TABLE transport_requests.loads
    ADD COLUMN IF NOT EXISTS draft_audience text NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_loads_draft_audience'
          AND conrelid = 'transport_requests.loads'::regclass
    ) THEN
        ALTER TABLE transport_requests.loads
            ADD CONSTRAINT chk_loads_draft_audience
            CHECK (draft_audience IS NULL OR draft_audience IN (
                'AllProviders',
                'IndependentDriversOnly',
                'TransportPartnersOnly'
            ));
    END IF;
END $$;

COMMIT;
