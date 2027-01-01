-- =============================================================================
-- Migration: 20270101_1630_mustafa_1c1_dispatch_docs_and_rule_archive.sql
-- Task: 1C.1 (DEC-PROD-026) — Post-Publish Dispatch Documents, Immutable Rule
--       Snapshots per Publishing Cycle, Safe Replacement Chain, and Rule Archival.
-- Rule 18: Strictly idempotent inside BEGIN..COMMIT; no destructive drops.
-- =============================================================================

BEGIN;

-- 1. Archive metadata on administration.document_requirement_rules (replaces physical delete)
ALTER TABLE administration.document_requirement_rules
    ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS archived_at_utc timestamptz NULL,
    ADD COLUMN IF NOT EXISTS archived_by_actor_id uuid NULL,
    ADD COLUMN IF NOT EXISTS archive_reason text NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_doc_req_rules_archive_invariant'
          AND conrelid = 'administration.document_requirement_rules'::regclass
    ) THEN
        ALTER TABLE administration.document_requirement_rules
            ADD CONSTRAINT chk_doc_req_rules_archive_invariant CHECK (
                is_archived = false
                OR (is_active = false AND archived_at_utc IS NOT NULL)
            );
    END IF;
END $$;

-- 2. Explicit snapshot presence flag on transport_requests.loads so newly published
--    dry loads (0 triggered rules) are distinguished from legacy pre-1C.1 loads.
ALTER TABLE transport_requests.loads
    ADD COLUMN IF NOT EXISTS has_doc_rules_snapshot boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS latest_doc_snapshot_cycle integer NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_loads_latest_doc_snapshot_cycle'
          AND conrelid = 'transport_requests.loads'::regclass
    ) THEN
        ALTER TABLE transport_requests.loads
            ADD CONSTRAINT chk_loads_latest_doc_snapshot_cycle CHECK (
                latest_doc_snapshot_cycle IS NULL OR latest_doc_snapshot_cycle >= 1
            );
    END IF;
END $$;

-- 3. Audit link for post-publish safe document replacements
ALTER TABLE transport_requests.load_attachments
    ADD COLUMN IF NOT EXISTS replaced_by_attachment_id uuid NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_load_attachments_replaced_by'
          AND conrelid = 'transport_requests.load_attachments'::regclass
    ) THEN
        ALTER TABLE transport_requests.load_attachments
            ADD CONSTRAINT fk_load_attachments_replaced_by
            FOREIGN KEY (replaced_by_attachment_id)
            REFERENCES transport_requests.load_attachments (attachment_id)
            ON DELETE SET NULL;
    END IF;
END $$;

-- 4. Immutable per-cycle document requirement snapshot table (owned by TransportRequests)
CREATE TABLE IF NOT EXISTS transport_requests.load_document_requirement_snapshots (
    snapshot_id                     uuid        NOT NULL DEFAULT uuidv7(),
    load_id                         uuid        NOT NULL,
    publishing_cycle_id             uuid        NULL,
    cycle_number                    integer     NOT NULL,
    rule_id                         uuid        NOT NULL,
    document_type_id                uuid        NOT NULL,
    document_type_code              text        NOT NULL,
    document_type_name_ar           text        NULL,
    document_type_name_en           text        NULL,
    trigger_kind                    text        NOT NULL,
    trigger_ref_id                  uuid        NULL,
    requirement_stage               text        NOT NULL,
    notes_ar                        text        NULL,
    notes_en                        text        NULL,
    visible_to_individual_shipper   boolean     NOT NULL DEFAULT true,
    captured_at_utc                 timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT pk_load_doc_req_snapshots PRIMARY KEY (snapshot_id),
    CONSTRAINT fk_load_doc_req_snapshots_load
        FOREIGN KEY (load_id)
        REFERENCES transport_requests.loads (load_id)
        ON DELETE CASCADE,
    CONSTRAINT chk_load_doc_req_snapshots_cycle_pos CHECK (cycle_number >= 1),
    CONSTRAINT chk_load_doc_req_snapshots_stage CHECK (
        requirement_stage IN ('Recommended', 'RequiredBeforePublish', 'RequiredBeforeDispatch')
    ),
    CONSTRAINT chk_load_doc_req_snapshots_trigger_kind CHECK (
        trigger_kind IN (
            'CargoCategory',
            'CargoHazardous',
            'PortPickup',
            'SpecialPermit',
            'TemperatureControl',
            'BodyType',
            'TrailerType'
        )
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_load_doc_req_snapshots_cycle_rule
    ON transport_requests.load_document_requirement_snapshots (
        load_id,
        cycle_number,
        document_type_id,
        trigger_kind,
        COALESCE(trigger_ref_id, '00000000-0000-0000-0000-000000000000'::uuid)
    );

CREATE INDEX IF NOT EXISTS ix_load_doc_req_snapshots_lookup
    ON transport_requests.load_document_requirement_snapshots (load_id, cycle_number DESC, requirement_stage);

COMMIT;
