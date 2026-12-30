-- =============================================================================
-- Migration 25 (Wave 2B: PH06-PH09 Execution, C-Lite Capacity, ePOD+OTP,
-- Single-Payout Escrow Release Hooks, Operational Reliability & PostClosureClaim)
-- Numbered 25-* to stay clear of teammate Shehab's 16..21 migrations.
-- Target Engine: PostgreSQL 18 | Additive, Idempotent (safe on clean & upgraded DB).
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS execution;

-- -----------------------------------------------------------------------------
-- 1. execution.load_assignments (Aggregate Root for PH06-PH08 Trip Execution)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS execution.load_assignments (
    assignment_id                   uuid            NOT NULL DEFAULT uuidv7(),
    load_id                         uuid            NOT NULL,
    award_id                        uuid            NOT NULL,
    escrow_operation_id             uuid            NOT NULL,
    owner_account_id                uuid            NOT NULL,
    provider_account_id             uuid            NOT NULL,
    provider_type                   text            NOT NULL,
    public_load_number              text            NOT NULL,

    execution_status                text            NOT NULL DEFAULT 'PendingAssignment',

    -- PH06 Driver & Vehicle Assignment (ready for Shehab transport_resources.* IDs)
    assigned_driver_id              uuid            NULL,
    assigned_driver_name            text            NULL,
    assigned_driver_phone           text            NULL,
    assigned_vehicle_id             uuid            NULL,
    assigned_vehicle_plate          text            NULL,
    assigned_truck_type_id          uuid            NULL,
    assignment_notes                text            NULL,
    readiness_checklist_json        jsonb           NOT NULL DEFAULT '{}'::jsonb,
    readiness_confirmed_at_utc      timestamptz     NULL,
    reassignment_count              integer         NOT NULL DEFAULT 0,

    -- Active operational exception banner state (full history in load_execution_events)
    has_active_exception            boolean         NOT NULL DEFAULT false,
    latest_exception_code           text            NULL,
    latest_exception_summary        text            NULL,
    latest_exception_at_utc         timestamptz     NULL,

    -- Operational timeline timestamps (all server UTC)
    pickup_window_start_utc         timestamptz     NULL,
    delivery_deadline_utc           timestamptz     NULL,
    assigned_at_utc                 timestamptz     NULL,
    en_route_at_utc                 timestamptz     NULL,
    arrived_pickup_at_utc           timestamptz     NULL,
    loading_started_at_utc          timestamptz     NULL,
    departed_pickup_at_utc          timestamptz     NULL,
    arrived_dropoff_at_utc          timestamptz     NULL,
    delivered_at_utc                timestamptz     NULL,
    completed_at_utc                timestamptz     NULL,

    -- Reliability attribution (DEC-PROD-012)
    fault_attribution               text            NOT NULL DEFAULT 'None',

    concurrency_version             integer         NOT NULL DEFAULT 1,
    created_at_utc                  timestamptz     NOT NULL DEFAULT now(),
    updated_at_utc                  timestamptz     NOT NULL DEFAULT now(),

    CONSTRAINT pk_execution_load_assignments PRIMARY KEY (assignment_id),
    CONSTRAINT uq_exec_la_award UNIQUE (award_id),
    CONSTRAINT fk_exec_la_truck_type FOREIGN KEY (assigned_truck_type_id)
        REFERENCES administration.truck_types (truck_type_id) ON DELETE RESTRICT,
    CONSTRAINT chk_exec_la_provider_type CHECK (
        provider_type IN ('IndependentDriver', 'TransportPartner')
    ),
    CONSTRAINT chk_exec_la_status CHECK (
        execution_status IN (
            'PendingAssignment',
            'Assigned',
            'EnRouteToPickup',
            'ArrivedAtPickup',
            'LoadingStarted',
            'InTransit',
            'ArrivedAtDropoff',
            'DeliveryProofPending',
            'Delivered',
            'Completed',
            'CancelledByReversal',
            'TerminatedByAdmin'
        )
    ),
    CONSTRAINT chk_exec_la_fault_attribution CHECK (
        fault_attribution IN ('None', 'Provider', 'Owner', 'Shared', 'ForceMajeure')
    ),
    CONSTRAINT chk_exec_la_counts CHECK (
        reassignment_count >= 0 AND concurrency_version >= 1
    ),
    CONSTRAINT chk_exec_la_readiness_obj CHECK (
        jsonb_typeof(readiness_checklist_json) = 'object'
    )
);

CREATE INDEX IF NOT EXISTS ix_exec_la_load
    ON execution.load_assignments (load_id, created_at_utc DESC);

CREATE INDEX IF NOT EXISTS ix_exec_la_provider_status
    ON execution.load_assignments (provider_account_id, execution_status, updated_at_utc DESC);

CREATE INDEX IF NOT EXISTS ix_exec_la_owner_status
    ON execution.load_assignments (owner_account_id, execution_status, updated_at_utc DESC);

CREATE INDEX IF NOT EXISTS ix_exec_la_control_tower
    ON execution.load_assignments (has_active_exception DESC, execution_status, updated_at_utc DESC);

-- -----------------------------------------------------------------------------
-- 2. execution.capacity_commitments (C-Lite Guard — DEC-PROD-008)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS execution.capacity_commitments (
    commitment_id                   uuid            NOT NULL DEFAULT uuidv7(),
    assignment_id                   uuid            NOT NULL,
    award_id                        uuid            NOT NULL,
    load_id                         uuid            NOT NULL,
    provider_account_id             uuid            NOT NULL,
    assigned_vehicle_id             uuid            NULL,
    assigned_driver_id              uuid            NULL,
    commitment_status               text            NOT NULL DEFAULT 'Committed',
    window_start_utc                timestamptz     NOT NULL,
    window_end_utc                  timestamptz     NULL,
    released_at_utc                 timestamptz     NULL,
    release_reason                  text            NULL,
    created_at_utc                  timestamptz     NOT NULL DEFAULT now(),
    updated_at_utc                  timestamptz     NOT NULL DEFAULT now(),

    CONSTRAINT pk_execution_capacity_commitments PRIMARY KEY (commitment_id),
    CONSTRAINT fk_exec_cc_assignment FOREIGN KEY (assignment_id)
        REFERENCES execution.load_assignments (assignment_id) ON DELETE RESTRICT,
    CONSTRAINT uq_exec_cc_award UNIQUE (award_id),
    CONSTRAINT chk_exec_cc_status CHECK (
        commitment_status IN (
            'Committed',
            'ReleasedOnCompletion',
            'ReleasedOnReversal',
            'ReleasedByAdmin'
        )
    ),
    CONSTRAINT chk_exec_cc_release_ts CHECK (
        (commitment_status = 'Committed' AND released_at_utc IS NULL)
        OR (commitment_status <> 'Committed' AND released_at_utc IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS ix_exec_cc_provider_active
    ON execution.capacity_commitments (provider_account_id, window_start_utc)
    WHERE commitment_status = 'Committed';

-- -----------------------------------------------------------------------------
-- 3. execution.load_execution_events (Append-Only Timeline & Audit — DEC-PROD-014)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS execution.load_execution_events (
    event_id                        uuid            NOT NULL DEFAULT uuidv7(),
    assignment_id                   uuid            NOT NULL,
    load_id                         uuid            NOT NULL,
    event_type                      text            NOT NULL,
    from_status                     text            NULL,
    to_status                       text            NULL,
    actor_user_id                   uuid            NULL,
    actor_account_id                uuid            NULL,
    actor_role                      text            NOT NULL,
    event_code                      text            NULL,
    event_notes                     text            NULL,
    latitude                        numeric(9,6)    NULL,
    longitude                       numeric(9,6)    NULL,
    metadata_json                   jsonb           NOT NULL DEFAULT '{}'::jsonb,
    occurred_at_utc                 timestamptz     NOT NULL DEFAULT now(),

    CONSTRAINT pk_execution_events PRIMARY KEY (event_id),
    CONSTRAINT fk_exec_ev_assignment FOREIGN KEY (assignment_id)
        REFERENCES execution.load_assignments (assignment_id) ON DELETE RESTRICT,
    CONSTRAINT chk_exec_ev_type CHECK (
        event_type IN (
            'AssignmentInitialized',
            'DriverAssigned',
            'DriverReassigned',
            'ReadinessConfirmed',
            'StatusChanged',
            'ExceptionReported',
            'ExceptionResolved',
            'OtpGenerated',
            'OtpRegenerated',
            'OtpFailedAttempt',
            'OtpVerified',
            'EpodFileUploaded',
            'EpodSubmitted',
            'ShipperConfirmedDelivery',
            'AutoConfirmedDelivery',
            'AdminDeliveryOverride',
            'EscrowReleased',
            'TripCompleted',
            'PostClosureClaimFiled',
            'PostClosureClaimUpdated'
        )
    ),
    CONSTRAINT chk_exec_ev_actor_role CHECK (
        actor_role IN (
            'LoadOwner', 'WinningProvider', 'Driver', 'Admin', 'FinanceAdmin', 'SuperAdmin', 'System'
        )
    ),
    CONSTRAINT chk_exec_ev_metadata_obj CHECK (jsonb_typeof(metadata_json) = 'object')
);

CREATE INDEX IF NOT EXISTS ix_exec_ev_assignment_time
    ON execution.load_execution_events (assignment_id, occurred_at_utc ASC);

CREATE INDEX IF NOT EXISTS ix_exec_ev_load_time
    ON execution.load_execution_events (load_id, occurred_at_utc DESC);

CREATE OR REPLACE FUNCTION execution.fn_prevent_execution_event_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Table %.% is append-only; % operations are forbidden.',
        TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP;
END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'trg_execution_events_append_only'
          AND tgrelid = 'execution.load_execution_events'::regclass
    ) THEN
        CREATE TRIGGER trg_execution_events_append_only
            BEFORE UPDATE OR DELETE ON execution.load_execution_events
            FOR EACH ROW
            EXECUTE FUNCTION execution.fn_prevent_execution_event_mutation();
    END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 4. execution.delivery_proofs (PH08 ePOD + Salted SHA-256 OTP + Escrow Release)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS execution.delivery_proofs (
    delivery_proof_id               uuid            NOT NULL DEFAULT uuidv7(),
    assignment_id                   uuid            NOT NULL,
    load_id                         uuid            NOT NULL,
    award_id                        uuid            NOT NULL,

    proof_status                    text            NOT NULL DEFAULT 'NotSubmitted',

    -- Salted SHA-256 OTP for verification + DataProtection ciphertext exclusively for owner display
    otp_hash_sha256                 text            NULL,
    otp_salt                        text            NULL,
    otp_protected_payload           text            NULL,
    otp_generated_at_utc            timestamptz     NULL,
    otp_expires_at_utc              timestamptz     NULL,
    otp_attempt_count               integer         NOT NULL DEFAULT 0,
    otp_max_attempts                integer         NOT NULL DEFAULT 5,
    otp_locked_at_utc               timestamptz     NULL,
    otp_verified_at_utc             timestamptz     NULL,
    otp_verified_by_actor_id        uuid            NULL,

    -- Receiver & ePOD evidence files (stored via IFileStorageService)
    receiver_name                   text            NULL,
    receiver_phone                  text            NULL,
    delivery_notes                  text            NULL,
    evidence_files_json             jsonb           NOT NULL DEFAULT '[]'::jsonb,
    submitted_at_utc                timestamptz     NULL,
    submitted_by_actor_id           uuid            NULL,

    -- Shipper confirmation window / SuperAdmin exception override
    shipper_confirmation_deadline_utc timestamptz   NULL,
    confirmed_at_utc                timestamptz     NULL,
    confirmed_by_actor_id           uuid            NULL,
    confirmed_by_role               text            NULL,
    admin_override_reason           text            NULL,

    -- Single-payout escrow release tracking (Idempotent)
    escrow_release_idempotency_key  text            NULL,
    escrow_release_commit_id        uuid            NULL,
    escrow_released_at_utc          timestamptz     NULL,
    released_net_payout_amount      numeric(12,2)   NULL,
    released_platform_fee_amount    numeric(12,2)   NULL,
    released_currency_code          char(3)         NULL,

    concurrency_version             integer         NOT NULL DEFAULT 1,
    created_at_utc                  timestamptz     NOT NULL DEFAULT now(),
    updated_at_utc                  timestamptz     NOT NULL DEFAULT now(),

    CONSTRAINT pk_execution_delivery_proofs PRIMARY KEY (delivery_proof_id),
    CONSTRAINT fk_exec_dp_assignment FOREIGN KEY (assignment_id)
        REFERENCES execution.load_assignments (assignment_id) ON DELETE RESTRICT,
    CONSTRAINT uq_exec_dp_assignment UNIQUE (assignment_id),
    CONSTRAINT fk_exec_dp_currency FOREIGN KEY (released_currency_code)
        REFERENCES administration.currencies (currency_code) ON DELETE RESTRICT,
    CONSTRAINT chk_exec_dp_status CHECK (
        proof_status IN (
            'NotSubmitted',
            'OtpIssued',
            'PendingShipperConfirmation',
            'VerifiedByOtp',
            'ConfirmedByShipper',
            'AutoConfirmed',
            'OverriddenBySuperAdmin',
            'Disputed'
        )
    ),
    CONSTRAINT chk_exec_dp_otp_counts CHECK (
        otp_attempt_count >= 0 AND otp_max_attempts >= 1 AND otp_max_attempts <= 10
    ),
    CONSTRAINT chk_exec_dp_evidence_arr CHECK (
        jsonb_typeof(evidence_files_json) = 'array'
    ),
    CONSTRAINT chk_exec_dp_version CHECK (concurrency_version >= 1)
);

CREATE INDEX IF NOT EXISTS ix_exec_dp_auto_confirm_due
    ON execution.delivery_proofs (shipper_confirmation_deadline_utc ASC)
    WHERE proof_status = 'PendingShipperConfirmation' AND shipper_confirmation_deadline_utc IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ux_exec_dp_release_idempotency
    ON execution.delivery_proofs (escrow_release_idempotency_key)
    WHERE escrow_release_idempotency_key IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 5. execution.post_closure_claims (PH09 Independent Claims + LegalHold — DEC-PROD-013)
-- -----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS execution.seq_post_closure_claim_code
    AS BIGINT
    START WITH 1001
    INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS execution.post_closure_claims (
    claim_id                        uuid            NOT NULL DEFAULT uuidv7(),
    claim_code                      text            NOT NULL DEFAULT (
                                        'CLM-' || to_char(now() AT TIME ZONE 'UTC', 'YY') || '-' ||
                                        lpad(nextval('execution.seq_post_closure_claim_code')::text, 6, '0')
                                    ),
    assignment_id                   uuid            NOT NULL,
    load_id                         uuid            NOT NULL,
    award_id                        uuid            NOT NULL,
    public_load_number              text            NOT NULL,

    filed_by_account_id             uuid            NOT NULL,
    filed_by_actor_user_id          uuid            NOT NULL,
    filed_by_role                   text            NOT NULL,
    against_account_id              uuid            NOT NULL,

    claim_category                  text            NOT NULL,
    claim_summary                   text            NOT NULL,
    claimed_amount                  numeric(12,2)   NULL,
    currency_code                   char(3)         NOT NULL,
    evidence_files_json             jsonb           NOT NULL DEFAULT '[]'::jsonb,

    -- 5-stage decoupled post-closure workflow (never reopens ePOD/OTP or original escrow)
    claim_status                    text            NOT NULL DEFAULT 'Filed',
    legal_hold_applied              boolean         NOT NULL DEFAULT true,

    investigated_by_admin_id        uuid            NULL,
    investigation_notes             text            NULL,
    investigated_at_utc             timestamptz     NULL,

    liable_party                    text            NULL,
    approved_compensation_amount    numeric(12,2)   NULL,
    settlement_channel              text            NULL,
    security_deposit_case_id        uuid            NULL,
    decision_notes                  text            NULL,
    decided_by_super_admin_id       uuid            NULL,
    decided_at_utc                  timestamptz     NULL,

    concurrency_version             integer         NOT NULL DEFAULT 1,
    created_at_utc                  timestamptz     NOT NULL DEFAULT now(),
    updated_at_utc                  timestamptz     NOT NULL DEFAULT now(),

    CONSTRAINT pk_execution_post_closure_claims PRIMARY KEY (claim_id),
    CONSTRAINT uq_exec_pcc_code UNIQUE (claim_code),
    CONSTRAINT fk_exec_pcc_assignment FOREIGN KEY (assignment_id)
        REFERENCES execution.load_assignments (assignment_id) ON DELETE RESTRICT,
    CONSTRAINT fk_exec_pcc_currency FOREIGN KEY (currency_code)
        REFERENCES administration.currencies (currency_code) ON DELETE RESTRICT,
    CONSTRAINT chk_exec_pcc_filed_role CHECK (
        filed_by_role IN ('LoadOwner', 'WinningProvider')
    ),
    CONSTRAINT chk_exec_pcc_category CHECK (
        claim_category IN (
            'CargoDamage',
            'CargoShortage',
            'LateDeliveryPenalty',
            'DocumentDiscrepancy',
            'OtherOperationalClaim'
        )
    ),
    CONSTRAINT chk_exec_pcc_status CHECK (
        claim_status IN (
            'Filed',
            'UnderInvestigation',
            'LiabilityDetermined',
            'CompensationApproved',
            'SettledViaSecurityDeposit',
            'SettledManually',
            'RejectedClosed'
        )
    ),
    CONSTRAINT chk_exec_pcc_liable_party CHECK (
        liable_party IS NULL OR liable_party IN ('None', 'Provider', 'Owner', 'Shared', 'ForceMajeure')
    ),
    CONSTRAINT chk_exec_pcc_settlement_channel CHECK (
        settlement_channel IS NULL OR settlement_channel IN ('SecurityDepositDeduction', 'ManualSettlement', 'NoCompensation')
    ),
    CONSTRAINT chk_exec_pcc_amounts CHECK (
        (claimed_amount IS NULL OR claimed_amount > 0)
        AND (approved_compensation_amount IS NULL OR approved_compensation_amount >= 0)
    ),
    CONSTRAINT chk_exec_pcc_summary_nonempty CHECK (
        btrim(claim_summary) <> '' AND jsonb_typeof(evidence_files_json) = 'array'
    ),
    CONSTRAINT chk_exec_pcc_version CHECK (concurrency_version >= 1)
);

CREATE INDEX IF NOT EXISTS ix_exec_pcc_load
    ON execution.post_closure_claims (load_id, created_at_utc DESC);

CREATE INDEX IF NOT EXISTS ix_exec_pcc_admin_queue
    ON execution.post_closure_claims (claim_status, updated_at_utc ASC);

CREATE INDEX IF NOT EXISTS ix_exec_pcc_parties
    ON execution.post_closure_claims (filed_by_account_id, against_account_id, created_at_utc DESC);

-- -----------------------------------------------------------------------------
-- 6. execution.outbox_messages (Crash-safe cross-module sync outbox)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS execution.outbox_messages (
    outbox_message_id               uuid            NOT NULL DEFAULT uuidv7(),
    event_type                      text            NOT NULL,
    aggregate_type                  text            NOT NULL,
    aggregate_id                    uuid            NOT NULL,
    idempotency_key                 text            NULL,
    payload_json                    jsonb           NOT NULL DEFAULT '{}'::jsonb,
    message_status                  text            NOT NULL DEFAULT 'Pending',
    attempt_count                   integer         NOT NULL DEFAULT 0,
    max_attempts                    integer         NOT NULL DEFAULT 5,
    next_retry_at_utc               timestamptz     NULL,
    last_attempt_at_utc             timestamptz     NULL,
    published_at_utc                timestamptz     NULL,
    dead_lettered_at_utc            timestamptz     NULL,
    last_error_code                 text            NULL,
    last_error_message              text            NULL,
    concurrency_version             integer         NOT NULL DEFAULT 1,
    created_at_utc                  timestamptz     NOT NULL DEFAULT now(),
    updated_at_utc                  timestamptz     NOT NULL DEFAULT now(),

    CONSTRAINT pk_exec_outbox_messages PRIMARY KEY (outbox_message_id),
    CONSTRAINT chk_exec_outbox_event_nonempty CHECK (
        btrim(event_type) <> '' AND btrim(aggregate_type) <> ''
    ),
    CONSTRAINT chk_exec_outbox_status CHECK (
        message_status IN ('Pending', 'Processing', 'Published', 'RetryScheduled', 'DeadLetter')
    ),
    CONSTRAINT chk_exec_outbox_attempts CHECK (
        attempt_count >= 0 AND max_attempts >= 1
    )
);

CREATE INDEX IF NOT EXISTS ix_exec_outbox_dispatchable
    ON execution.outbox_messages (next_retry_at_utc NULLS FIRST, created_at_utc)
    WHERE message_status IN ('Pending', 'RetryScheduled');

CREATE UNIQUE INDEX IF NOT EXISTS ux_exec_outbox_idempotency
    ON execution.outbox_messages (event_type, idempotency_key)
    WHERE idempotency_key IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 7. execution.v_carrier_operational_reliability (DEC-PROD-012 — >= 5 trips gate)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW execution.v_carrier_operational_reliability AS
SELECT
    la.provider_account_id,
    COUNT(*) FILTER (
        WHERE la.execution_status IN ('Completed', 'CancelledByReversal', 'TerminatedByAdmin')
          AND la.fault_attribution <> 'ForceMajeure'
    )::integer AS resolved_trips_count,
    COUNT(*) FILTER (
        WHERE la.execution_status = 'Completed'
    )::integer AS completed_trips_count,
    COUNT(*) FILTER (
        WHERE la.execution_status IN ('CancelledByReversal', 'TerminatedByAdmin')
          AND la.fault_attribution IN ('Provider', 'Shared')
    )::integer AS provider_fault_cancellations_count,
    COUNT(*) FILTER (
        WHERE la.execution_status = 'Completed'
          AND dp.proof_status IN ('VerifiedByOtp', 'ConfirmedByShipper', 'AutoConfirmed')
    )::integer AS clean_epod_trips_count,
    COALESCE((
        SELECT COUNT(*)::integer
        FROM execution.post_closure_claims pcc
        WHERE pcc.against_account_id = la.provider_account_id
          AND pcc.claim_status IN ('LiabilityDetermined', 'CompensationApproved', 'SettledViaSecurityDeposit', 'SettledManually')
          AND pcc.liable_party IN ('Provider', 'Shared')
    ), 0) AS provider_fault_claims_count,
    (
        COUNT(*) FILTER (
            WHERE la.execution_status IN ('Completed', 'CancelledByReversal', 'TerminatedByAdmin')
              AND la.fault_attribution <> 'ForceMajeure'
        ) >= 5
    ) AS is_sample_sufficient
FROM execution.load_assignments la
LEFT JOIN execution.delivery_proofs dp ON dp.assignment_id = la.assignment_id
GROUP BY la.provider_account_id;

COMMIT;
