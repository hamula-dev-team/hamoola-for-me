-- =============================================================================
-- Migration 27: Wave 3A — Shipper Saved Locations & Verified Post-Delivery Ratings
-- Scope:
--   1. transport_requests.shipper_saved_locations (Shipper Facility Address Book)
--   2. execution.trip_ratings (Verified Post-Delivery Shipper Ratings + Moderation)
--   3. execution.v_carrier_operational_reliability (Extended with Published Ratings)
-- Idempotent: safe for clean install and repeated execution (ON_ERROR_STOP=1).
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- -----------------------------------------------------------------------------
-- 1. transport_requests.shipper_saved_locations
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transport_requests.shipper_saved_locations (
    saved_location_id               uuid            NOT NULL DEFAULT uuidv7(),
    owner_account_id                uuid            NOT NULL,
    created_by_user_id              uuid            NOT NULL,

    label                           text            NOT NULL,
    facility_name                   text            NULL,
    location_role                   text            NOT NULL DEFAULT 'Both',

    is_favorite                     boolean         NOT NULL DEFAULT false,
    is_default_pickup               boolean         NOT NULL DEFAULT false,
    is_default_dropoff              boolean         NOT NULL DEFAULT false,

    -- Logical references to administration.* geography catalog (ADR-DB-001)
    region_id                       uuid            NULL,
    city_id                         uuid            NULL,
    logistics_hub_id                uuid            NULL,
    logistics_hub_access_point_id   uuid            NULL,
    district_id                     uuid            NULL,
    custom_city_name                text            NULL,
    custom_district_name            text            NULL,

    -- Private ExactPin coordinates (never exposed to public marketplace before funded award)
    latitude                        numeric(9,6)    NULL,
    longitude                       numeric(9,6)    NULL,
    coordinate_precision            text            NULL,

    -- Private site & contact metadata
    address_line                    text            NULL,
    location_landmark_notes         text            NULL,
    contact_name                    text            NULL,
    contact_phone                   text            NULL,

    -- Lightweight dock & gate operations metadata (Decision #3 Option A)
    operating_hours_summary         text            NULL,
    is_24_hours                     boolean         NOT NULL DEFAULT false,
    appointment_mode                text            NOT NULL DEFAULT 'FirstComeFirstServed',
    gate_instructions               text            NULL,
    gate_tags                       text[]          NOT NULL DEFAULT '{}'::text[],

    usage_count                     integer         NOT NULL DEFAULT 0,
    last_used_at_utc                timestamptz     NULL,
    is_archived                     boolean         NOT NULL DEFAULT false,

    concurrency_version             integer         NOT NULL DEFAULT 1,
    created_at_utc                  timestamptz     NOT NULL DEFAULT now(),
    updated_at_utc                  timestamptz     NOT NULL DEFAULT now(),

    CONSTRAINT pk_shipper_saved_locations PRIMARY KEY (saved_location_id),
    CONSTRAINT chk_ssl_label_len CHECK (char_length(btrim(label)) BETWEEN 2 AND 120),
    CONSTRAINT chk_ssl_location_role CHECK (location_role IN ('Pickup', 'Dropoff', 'Both')),
    CONSTRAINT chk_ssl_appointment_mode CHECK (
        appointment_mode IN ('FirstComeFirstServed', 'AppointmentRequired')
    ),
    CONSTRAINT chk_ssl_coord_pair CHECK ((latitude IS NULL) = (longitude IS NULL)),
    CONSTRAINT chk_ssl_coord_bounds CHECK (
        latitude IS NULL
        OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
    ),
    CONSTRAINT chk_ssl_coord_precision CHECK (
        coordinate_precision IS NULL
        OR coordinate_precision IN ('ExactPin', 'HubCenter', 'CityCenterApprox')
    ),
    CONSTRAINT chk_ssl_min_anchor CHECK (
        city_id IS NOT NULL
        OR logistics_hub_id IS NOT NULL
        OR (custom_city_name IS NOT NULL AND char_length(btrim(custom_city_name)) > 0)
        OR latitude IS NOT NULL
    ),
    CONSTRAINT chk_ssl_usage_non_negative CHECK (usage_count >= 0),
    CONSTRAINT chk_ssl_version_positive CHECK (concurrency_version >= 1)
);

-- Single active default pickup & dropoff per shipper account
CREATE UNIQUE INDEX IF NOT EXISTS uq_shipper_saved_locations_default_pickup
    ON transport_requests.shipper_saved_locations (owner_account_id)
    WHERE is_default_pickup AND NOT is_archived;

CREATE UNIQUE INDEX IF NOT EXISTS uq_shipper_saved_locations_default_dropoff
    ON transport_requests.shipper_saved_locations (owner_account_id)
    WHERE is_default_dropoff AND NOT is_archived;

-- Unique active label per owner (case-insensitive trimmed)
CREATE UNIQUE INDEX IF NOT EXISTS uq_shipper_saved_locations_owner_label
    ON transport_requests.shipper_saved_locations (owner_account_id, lower(btrim(label)))
    WHERE NOT is_archived;

-- Primary listing & quick-pick ordering index
CREATE INDEX IF NOT EXISTS ix_shipper_saved_locations_owner_active
    ON transport_requests.shipper_saved_locations (
        owner_account_id,
        is_favorite DESC,
        usage_count DESC,
        updated_at_utc DESC
    )
    WHERE NOT is_archived;

-- Trigram search index across label + facility name
CREATE INDEX IF NOT EXISTS ix_shipper_saved_locations_search_trgm
    ON transport_requests.shipper_saved_locations
    USING gin ((label || ' ' || coalesce(facility_name, '')) gin_trgm_ops)
    WHERE NOT is_archived;

-- -----------------------------------------------------------------------------
-- 2. execution.trip_ratings (Verified Post-Delivery Shipper Ratings — Decision #1)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS execution.trip_ratings (
    rating_id                       uuid            NOT NULL DEFAULT uuidv7(),
    assignment_id                   uuid            NOT NULL,
    load_id                         uuid            NOT NULL,
    award_id                        uuid            NOT NULL,
    public_load_number              text            NOT NULL,

    rater_account_id                uuid            NOT NULL,
    rater_user_id                   uuid            NOT NULL,
    rated_provider_account_id       uuid            NOT NULL,

    overall_stars                   smallint        NOT NULL,
    operational_tags                text[]          NOT NULL DEFAULT '{}'::text[],
    comment_text                    text            NULL,

    moderation_status               text            NOT NULL DEFAULT 'Published',
    auto_held_reason                text            NULL,
    moderated_by_staff_id           uuid            NULL,
    moderation_reason               text            NULL,
    moderated_at_utc                timestamptz     NULL,

    concurrency_version             integer         NOT NULL DEFAULT 1,
    created_at_utc                  timestamptz     NOT NULL DEFAULT now(),
    updated_at_utc                  timestamptz     NOT NULL DEFAULT now(),

    CONSTRAINT pk_execution_trip_ratings PRIMARY KEY (rating_id),
    CONSTRAINT fk_exec_tr_assignment FOREIGN KEY (assignment_id)
        REFERENCES execution.load_assignments (assignment_id) ON DELETE RESTRICT,
    CONSTRAINT uq_exec_tr_assignment UNIQUE (assignment_id),
    CONSTRAINT chk_exec_tr_stars CHECK (overall_stars BETWEEN 1 AND 5),
    CONSTRAINT chk_exec_tr_comment_len CHECK (
        comment_text IS NULL OR char_length(btrim(comment_text)) <= 300
    ),
    CONSTRAINT chk_exec_tr_moderation_status CHECK (
        moderation_status IN ('Published', 'HeldForModeration', 'HiddenByAdmin')
    ),
    CONSTRAINT chk_exec_tr_version_positive CHECK (concurrency_version >= 1)
);

CREATE INDEX IF NOT EXISTS ix_exec_tr_provider_published
    ON execution.trip_ratings (rated_provider_account_id, created_at_utc DESC)
    WHERE moderation_status = 'Published';

CREATE INDEX IF NOT EXISTS ix_exec_tr_moderation_queue
    ON execution.trip_ratings (moderation_status, created_at_utc DESC);

-- -----------------------------------------------------------------------------
-- 3. Extend execution.v_carrier_operational_reliability with published ratings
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
    ) AS is_sample_sufficient,
    COALESCE((
        SELECT COUNT(*)::integer
        FROM execution.trip_ratings tr
        WHERE tr.rated_provider_account_id = la.provider_account_id
          AND tr.moderation_status = 'Published'
    ), 0) AS published_ratings_count,
    (
        SELECT ROUND(AVG(tr.overall_stars)::numeric, 2)
        FROM execution.trip_ratings tr
        WHERE tr.rated_provider_account_id = la.provider_account_id
          AND tr.moderation_status = 'Published'
    ) AS average_rating
FROM execution.load_assignments la
LEFT JOIN execution.delivery_proofs dp ON dp.assignment_id = la.assignment_id
GROUP BY la.provider_account_id;

COMMIT;
