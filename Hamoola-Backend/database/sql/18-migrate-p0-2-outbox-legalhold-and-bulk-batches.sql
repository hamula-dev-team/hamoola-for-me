-- =============================================================================
-- Migration 18 (Wave 1 / P0-2 + PH01 Bulk Load Creation)
-- Additive, idempotent, safe on both clean DB (00..18) and upgraded DB.
-- Covers:
--   1. marketplace.outbox_messages (Reliable post-commit sync & retry worker)
--   2. transport_requests.load_attachments Legal Hold columns (DEC-PROD-014)
--   3. transport_requests.load_creation_batches + loads.creation_batch_id /
--      batch_sequence_number (PH01 Bulk Load Creation, DEC-PROD-004/005)
--   4. administration.system_settings.max_bulk_loads_per_batch (default 30)
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. marketplace.outbox_messages
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS marketplace.outbox_messages (
    outbox_message_id   uuid            NOT NULL DEFAULT uuidv7(),
    event_type          text            NOT NULL,
    aggregate_type      text            NOT NULL,
    aggregate_id        uuid            NOT NULL,
    idempotency_key     text            NULL,
    payload_json        jsonb           NOT NULL DEFAULT '{}'::jsonb,
    message_status      text            NOT NULL DEFAULT 'Pending',
    attempt_count       integer         NOT NULL DEFAULT 0,
    max_attempts        integer         NOT NULL DEFAULT 5,
    next_retry_at_utc   timestamptz     NULL,
    last_attempt_at_utc timestamptz     NULL,
    published_at_utc    timestamptz     NULL,
    dead_lettered_at_utc timestamptz    NULL,
    last_error_code     text            NULL,
    last_error_message  text            NULL,
    concurrency_version integer         NOT NULL DEFAULT 1,
    created_at_utc      timestamptz     NOT NULL DEFAULT now(),
    updated_at_utc      timestamptz     NOT NULL DEFAULT now(),

    CONSTRAINT pk_mkt_outbox_messages PRIMARY KEY (outbox_message_id),
    CONSTRAINT chk_mkt_outbox_event_nonempty CHECK (btrim(event_type) <> '' AND btrim(aggregate_type) <> ''),
    CONSTRAINT chk_mkt_outbox_status CHECK (
        message_status IN ('Pending', 'Processing', 'Published', 'RetryScheduled', 'DeadLetter')
    ),
    CONSTRAINT chk_mkt_outbox_attempts CHECK (attempt_count >= 0 AND max_attempts >= 1)
);

CREATE INDEX IF NOT EXISTS ix_mkt_outbox_dispatchable
    ON marketplace.outbox_messages (next_retry_at_utc NULLS FIRST, created_at_utc)
    WHERE message_status IN ('Pending', 'RetryScheduled');

CREATE INDEX IF NOT EXISTS ix_mkt_outbox_aggregate
    ON marketplace.outbox_messages (aggregate_type, aggregate_id, created_at_utc DESC);

CREATE UNIQUE INDEX IF NOT EXISTS ux_mkt_outbox_idempotency
    ON marketplace.outbox_messages (event_type, idempotency_key)
    WHERE idempotency_key IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 2. Legal Hold columns on transport_requests.load_attachments (DEC-PROD-014)
-- -----------------------------------------------------------------------------
ALTER TABLE transport_requests.load_attachments
    ADD COLUMN IF NOT EXISTS legal_hold_active          boolean     NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS legal_hold_reason          text        NULL,
    ADD COLUMN IF NOT EXISTS legal_hold_dispute_id      uuid        NULL,
    ADD COLUMN IF NOT EXISTS legal_hold_set_at_utc      timestamptz NULL,
    ADD COLUMN IF NOT EXISTS legal_hold_set_by_actor_id uuid        NULL;

CREATE INDEX IF NOT EXISTS ix_load_attachments_legal_hold
    ON transport_requests.load_attachments (load_id, legal_hold_dispute_id)
    WHERE legal_hold_active = true AND is_deleted = false;

-- -----------------------------------------------------------------------------
-- 3. PH01 Bulk Load Creation (load_creation_batches + lightweight batch link)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transport_requests.load_creation_batches (
    creation_batch_id       uuid            NOT NULL DEFAULT uuidv7(),
    owner_account_id        uuid            NOT NULL,
    created_by_actor_user_id uuid           NOT NULL,
    idempotency_key         text            NOT NULL,
    payload_hash_sha256     text            NOT NULL,
    requested_count         integer         NOT NULL,
    created_count           integer         NOT NULL DEFAULT 0,
    total_planned_weight_kg numeric(14,3)   NULL,
    batch_label             text            NULL,
    created_at_utc          timestamptz     NOT NULL DEFAULT now(),

    CONSTRAINT pk_load_creation_batches PRIMARY KEY (creation_batch_id),
    CONSTRAINT chk_lcb_idempotency_nonempty CHECK (btrim(idempotency_key) <> '' AND btrim(payload_hash_sha256) <> ''),
    CONSTRAINT chk_lcb_counts CHECK (requested_count >= 1 AND requested_count <= 200 AND created_count >= 0 AND created_count <= requested_count)
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_lcb_owner_idempotency
    ON transport_requests.load_creation_batches (owner_account_id, idempotency_key);

CREATE INDEX IF NOT EXISTS ix_lcb_owner_created
    ON transport_requests.load_creation_batches (owner_account_id, created_at_utc DESC);

ALTER TABLE transport_requests.loads
    ADD COLUMN IF NOT EXISTS creation_batch_id      uuid    NULL,
    ADD COLUMN IF NOT EXISTS batch_sequence_number  integer NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_loads_creation_batch'
          AND conrelid = 'transport_requests.loads'::regclass
    ) THEN
        ALTER TABLE transport_requests.loads
            ADD CONSTRAINT fk_loads_creation_batch
            FOREIGN KEY (creation_batch_id)
            REFERENCES transport_requests.load_creation_batches (creation_batch_id)
            ON DELETE RESTRICT;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_loads_batch_seq_positive'
          AND conrelid = 'transport_requests.loads'::regclass
    ) THEN
        ALTER TABLE transport_requests.loads
            ADD CONSTRAINT chk_loads_batch_seq_positive
            CHECK (
                (creation_batch_id IS NULL AND batch_sequence_number IS NULL)
                OR (creation_batch_id IS NOT NULL AND batch_sequence_number >= 1)
            );
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS ux_loads_batch_seq
    ON transport_requests.loads (creation_batch_id, batch_sequence_number)
    WHERE creation_batch_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_loads_creation_batch
    ON transport_requests.loads (creation_batch_id)
    WHERE creation_batch_id IS NOT NULL AND is_deleted = false;

-- -----------------------------------------------------------------------------
-- 4. Configurable Bulk Load Creation cap on administration.system_settings
-- -----------------------------------------------------------------------------
ALTER TABLE administration.system_settings
    ADD COLUMN IF NOT EXISTS max_bulk_loads_per_batch integer NOT NULL DEFAULT 30;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_ss_max_bulk_loads_per_batch'
          AND conrelid = 'administration.system_settings'::regclass
    ) THEN
        ALTER TABLE administration.system_settings
            ADD CONSTRAINT chk_ss_max_bulk_loads_per_batch
            CHECK (max_bulk_loads_per_batch >= 1 AND max_bulk_loads_per_batch <= 200);
    END IF;
END $$;

COMMIT;
