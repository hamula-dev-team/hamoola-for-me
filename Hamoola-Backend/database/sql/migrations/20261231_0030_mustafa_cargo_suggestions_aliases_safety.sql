-- ============================================================================
-- Rule 18 Migration: Per-User Cargo Item Suggestions, Rejection Dedupe/Appeal,
-- Searchable Item Aliases (on Merge), and Safety & DG Review Queue
-- Author: track/mustafa
-- Idempotent: safe to run multiple times via migrate-db.ps1 on hamoola_db / hamoola_db_test
-- ============================================================================

BEGIN;

-- 1. Extend administration.cargo_item_suggestions with owner tracking & rejection appeal metadata
--    Note: AdminWeb UI remains strictly Zero-PII (never displays account name/phone/email).
ALTER TABLE administration.cargo_item_suggestions
    ADD COLUMN IF NOT EXISTS submitted_by_account_id uuid NULL,
    ADD COLUMN IF NOT EXISTS last_rejected_at_utc    timestamptz NULL,
    ADD COLUMN IF NOT EXISTS appeal_count            integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS appeal_justification    text NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_cis_appeal_count_nonneg'
          AND connamespace = 'administration'::regnamespace
    ) THEN
        ALTER TABLE administration.cargo_item_suggestions
            ADD CONSTRAINT chk_cis_appeal_count_nonneg CHECK (appeal_count >= 0);
    END IF;
END $$;

-- Fast lookup for previously rejected suggestions (prevent silent duplicate spam)
CREATE INDEX IF NOT EXISTS ix_cis_rejected_category_name
    ON administration.cargo_item_suggestions (cargo_category_id, normalized_name, last_rejected_at_utc DESC)
    WHERE status = 'Rejected';

-- Fast lookup for shipper's own suggestions
CREATE INDEX IF NOT EXISTS ix_cis_owner_account
    ON administration.cargo_item_suggestions (submitted_by_account_id, updated_at_utc DESC)
    WHERE submitted_by_account_id IS NOT NULL;

-- 2. Followers table: tracks additional accounts that clicked "+1 / Follow" on an active suggestion
CREATE TABLE IF NOT EXISTS administration.cargo_item_suggestion_followers (
    suggestion_id   uuid        NOT NULL,
    account_id      uuid        NOT NULL,
    created_at_utc  timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT pk_cis_followers PRIMARY KEY (suggestion_id, account_id),
    CONSTRAINT fk_cis_followers_suggestion FOREIGN KEY (suggestion_id)
        REFERENCES administration.cargo_item_suggestions (suggestion_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_cis_followers_account
    ON administration.cargo_item_suggestion_followers (account_id, created_at_utc DESC);

-- 3. Flat, 1-hop searchable aliases created when merging a suggestion into an official CargoItemType
CREATE TABLE IF NOT EXISTS administration.cargo_item_aliases (
    alias_id             uuid        NOT NULL DEFAULT gen_random_uuid(),
    cargo_item_type_id   uuid        NOT NULL,
    alias_ar             text        NOT NULL,
    alias_en             text        NULL,
    normalized_alias     text        NOT NULL,
    source_suggestion_id uuid        NULL,
    created_by_staff_id  uuid        NULL,
    created_at_utc       timestamptz NOT NULL DEFAULT now(),
    reverted_at_utc      timestamptz NULL,

    CONSTRAINT pk_cargo_item_aliases PRIMARY KEY (alias_id),
    CONSTRAINT fk_cia_item_type FOREIGN KEY (cargo_item_type_id)
        REFERENCES administration.cargo_item_types (cargo_item_type_id) ON DELETE CASCADE,
    CONSTRAINT fk_cia_source_suggestion FOREIGN KEY (source_suggestion_id)
        REFERENCES administration.cargo_item_suggestions (suggestion_id) ON DELETE SET NULL,
    CONSTRAINT chk_cia_alias_nonempty CHECK (
        btrim(alias_ar) <> '' AND btrim(normalized_alias) <> ''
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_cia_active_normalized_alias
    ON administration.cargo_item_aliases (cargo_item_type_id, normalized_alias)
    WHERE reverted_at_utc IS NULL;

CREATE INDEX IF NOT EXISTS ix_cia_lookup_normalized
    ON administration.cargo_item_aliases (normalized_alias)
    WHERE reverted_at_utc IS NULL;

-- 4. Shared Safety & DG Review Queue (permission-gated AdminWeb screen, no separate microservice)
CREATE TABLE IF NOT EXISTS administration.safety_review_items (
    review_id            uuid        NOT NULL DEFAULT gen_random_uuid(),
    target_type          text        NOT NULL,
    target_id            uuid        NOT NULL,
    cargo_category_id    uuid        NULL,
    title_ar             text        NOT NULL,
    status               text        NOT NULL DEFAULT 'Open',
    priority             text        NOT NULL DEFAULT 'High',
    sla_due_at_utc       timestamptz NULL,
    un_number            varchar(10) NULL,
    hazard_class         varchar(16) NULL,
    packing_group        varchar(8)  NULL,
    sds_document_ref     text        NULL,
    decision_note        text        NULL,
    assigned_staff_id    uuid        NULL,
    resolved_by_staff_id uuid        NULL,
    resolved_at_utc      timestamptz NULL,
    created_at_utc       timestamptz NOT NULL DEFAULT now(),
    updated_at_utc       timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT pk_safety_review_items PRIMARY KEY (review_id),
    CONSTRAINT chk_sri_target_type CHECK (
        target_type IN ('CARGO_ITEM_SUGGESTION', 'CARGO_ITEM_TYPE', 'LOAD')
    ),
    CONSTRAINT chk_sri_status CHECK (
        status IN ('Open', 'Approved', 'Rejected', 'NeedsInfo')
    ),
    CONSTRAINT chk_sri_priority CHECK (
        priority IN ('Normal', 'High', 'Critical')
    ),
    CONSTRAINT chk_sri_packing_group CHECK (
        packing_group IS NULL OR packing_group IN ('I', 'II', 'III', 'N/A')
    ),
    CONSTRAINT chk_sri_title_nonempty CHECK (btrim(title_ar) <> '')
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_sri_open_target
    ON administration.safety_review_items (target_type, target_id)
    WHERE status IN ('Open', 'NeedsInfo');

CREATE INDEX IF NOT EXISTS ix_sri_status_sla
    ON administration.safety_review_items (status, sla_due_at_utc ASC NULLS LAST, created_at_utc DESC);

-- 5. Append-only audit timeline for Safety & DG reviews
CREATE TABLE IF NOT EXISTS administration.safety_review_events (
    event_id        uuid        NOT NULL DEFAULT gen_random_uuid(),
    review_id       uuid        NOT NULL,
    event_type      text        NOT NULL,
    actor_staff_id  uuid        NULL,
    note            text        NULL,
    payload_json    jsonb       NOT NULL DEFAULT '{}'::jsonb,
    created_at_utc  timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT pk_safety_review_events PRIMARY KEY (event_id),
    CONSTRAINT fk_sre_review FOREIGN KEY (review_id)
        REFERENCES administration.safety_review_items (review_id) ON DELETE CASCADE,
    CONSTRAINT chk_sre_event_type_nonempty CHECK (btrim(event_type) <> '')
);

CREATE INDEX IF NOT EXISTS ix_sre_review_created
    ON administration.safety_review_events (review_id, created_at_utc ASC);

-- 6. Mechanical immutability trigger on safety_review_events (append-only audit invariant)
CREATE OR REPLACE FUNCTION administration.trg_prevent_safety_review_events_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'safety_review_events is append-only and cannot be modified or deleted.';
END;
$$;

DROP TRIGGER IF EXISTS trg_sre_append_only ON administration.safety_review_events;
CREATE TRIGGER trg_sre_append_only
    BEFORE UPDATE OR DELETE ON administration.safety_review_events
    FOR EACH ROW
    EXECUTE FUNCTION administration.trg_prevent_safety_review_events_mutation();

-- 7. Backfill: create Open safety review tickets for any existing ReferredToSafety suggestions
INSERT INTO administration.safety_review_items (
    review_id, target_type, target_id, cargo_category_id, title_ar, status, priority, sla_due_at_utc, decision_note
)
SELECT
    gen_random_uuid(),
    'CARGO_ITEM_SUGGESTION',
    s.suggestion_id,
    s.cargo_category_id,
    s.proposed_name,
    'Open',
    'High',
    now() + interval '24 hours',
    s.admin_resolution_note
FROM administration.cargo_item_suggestions s
WHERE s.status = 'ReferredToSafety'
  AND NOT EXISTS (
      SELECT 1 FROM administration.safety_review_items r
      WHERE r.target_type = 'CARGO_ITEM_SUGGESTION'
        AND r.target_id = s.suggestion_id
        AND r.status IN ('Open', 'NeedsInfo')
  );

COMMIT;
