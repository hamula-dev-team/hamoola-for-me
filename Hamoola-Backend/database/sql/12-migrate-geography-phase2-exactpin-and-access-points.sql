-- ============================================================================
-- Migration 12: Phase 2 Geography Governance, ExactPin Alignment &
--               Logistics Hub Access Points (1:N)
-- Idempotent & non-destructive. Safe to re-run on existing databases.
-- ============================================================================

BEGIN;

-- 1. Helper trigger function for access_point_geom (latitude / longitude -> geography Point)
CREATE OR REPLACE FUNCTION administration.fn_sync_lhap_point()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.access_point_geom := ST_SetSRID(
        ST_MakePoint(NEW.longitude::double precision, NEW.latitude::double precision),
        4326
    )::geography;
    RETURN NEW;
END;
$$;

-- 2. administration.logistics_hub_access_points (1:N gates/access points per LogisticsHub)
CREATE TABLE IF NOT EXISTS administration.logistics_hub_access_points (
    access_point_id         uuid                    NOT NULL DEFAULT uuidv7(),
    hub_id                  uuid                    NOT NULL,
    access_point_kind       text                    NOT NULL DEFAULT 'MainGate',
    name_ar                 text                    NOT NULL,
    name_en                 text                    NOT NULL,
    normalized_search_text  text                    NOT NULL,
    latitude                numeric(9,6)            NOT NULL,
    longitude               numeric(9,6)            NOT NULL,
    access_point_geom       geography(Point, 4326)  NOT NULL,
    is_primary              boolean                 NOT NULL DEFAULT false,
    truck_access_notes      text                    NULL,
    sort_order              integer                 NOT NULL DEFAULT 0,
    is_active               boolean                 NOT NULL DEFAULT true,
    verification_status     text                    NOT NULL DEFAULT 'NeedsReview',
    verification_notes      text                    NULL,
    created_at_utc          timestamptz             NOT NULL DEFAULT now(),
    updated_at_utc          timestamptz             NOT NULL DEFAULT now(),

    CONSTRAINT pk_logistics_hub_access_points PRIMARY KEY (access_point_id),
    CONSTRAINT fk_lhap_hub FOREIGN KEY (hub_id)
        REFERENCES administration.logistics_hubs (hub_id) ON DELETE RESTRICT,
    CONSTRAINT chk_lhap_kind CHECK (
        access_point_kind IN ('MainGate', 'CargoGate', 'CustomsGate', 'ReceivingDock', 'Other')
    ),
    CONSTRAINT chk_lhap_names_nonempty CHECK (
        btrim(name_ar) <> '' AND btrim(name_en) <> '' AND btrim(normalized_search_text) <> ''
    ),
    CONSTRAINT chk_lhap_geo_bounds CHECK (
        latitude BETWEEN -90 AND 90
        AND longitude BETWEEN -180 AND 180
    ),
    CONSTRAINT chk_lhap_verification_status CHECK (
        verification_status IN ('Draft', 'NeedsReview', 'Verified')
    )
);

DROP TRIGGER IF EXISTS trg_lhap_sync_point ON administration.logistics_hub_access_points;
CREATE TRIGGER trg_lhap_sync_point
    BEFORE INSERT OR UPDATE OF latitude, longitude ON administration.logistics_hub_access_points
    FOR EACH ROW
    EXECUTE FUNCTION administration.fn_sync_lhap_point();

-- At most one active primary access point per Logistics Hub
CREATE UNIQUE INDEX IF NOT EXISTS ux_lhap_one_active_primary_per_hub
    ON administration.logistics_hub_access_points (hub_id)
    WHERE is_primary = true AND is_active = true;

CREATE INDEX IF NOT EXISTS ix_lhap_hub_active
    ON administration.logistics_hub_access_points (hub_id, is_active, sort_order);

CREATE INDEX IF NOT EXISTS ix_lhap_geom
    ON administration.logistics_hub_access_points USING GIST (access_point_geom);

CREATE INDEX IF NOT EXISTS ix_lhap_search_trgm
    ON administration.logistics_hub_access_points USING GIN (normalized_search_text gin_trgm_ops);

-- 3. Register independent catalog version for delta sync
INSERT INTO administration.catalog_versions (catalog_key, current_version, updated_at_utc)
VALUES ('LOGISTICS_HUB_ACCESS_POINTS', 1, now())
ON CONFLICT (catalog_key) DO NOTHING;

-- 4. Optional LogisticsHubAccessPoint link on transport_requests.load_locations
ALTER TABLE transport_requests.load_locations
    ADD COLUMN IF NOT EXISTS logistics_hub_access_point_id uuid NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_load_locations_access_point'
          AND conrelid = 'transport_requests.load_locations'::regclass
    ) THEN
        ALTER TABLE transport_requests.load_locations
            ADD CONSTRAINT fk_load_locations_access_point
            FOREIGN KEY (logistics_hub_access_point_id)
            REFERENCES administration.logistics_hub_access_points (access_point_id)
            ON DELETE RESTRICT;
    END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS ix_load_locations_access_point
    ON transport_requests.load_locations (logistics_hub_access_point_id)
    WHERE logistics_hub_access_point_id IS NOT NULL;

-- 5. Align marketplace.load_publishing_snapshots for ExactPin without mandatory region link
--    and optional origin/destination access points.
ALTER TABLE marketplace.load_publishing_snapshots
    ALTER COLUMN origin_region_id DROP NOT NULL;

ALTER TABLE marketplace.load_publishing_snapshots
    ALTER COLUMN destination_region_id DROP NOT NULL;

ALTER TABLE marketplace.load_publishing_snapshots
    ADD COLUMN IF NOT EXISTS origin_logistics_hub_access_point_id uuid NULL;

ALTER TABLE marketplace.load_publishing_snapshots
    ADD COLUMN IF NOT EXISTS destination_logistics_hub_access_point_id uuid NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_lps_origin_access_point'
          AND conrelid = 'marketplace.load_publishing_snapshots'::regclass
    ) THEN
        ALTER TABLE marketplace.load_publishing_snapshots
            ADD CONSTRAINT fk_lps_origin_access_point
            FOREIGN KEY (origin_logistics_hub_access_point_id)
            REFERENCES administration.logistics_hub_access_points (access_point_id)
            ON DELETE RESTRICT;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_lps_dest_access_point'
          AND conrelid = 'marketplace.load_publishing_snapshots'::regclass
    ) THEN
        ALTER TABLE marketplace.load_publishing_snapshots
            ADD CONSTRAINT fk_lps_dest_access_point
            FOREIGN KEY (destination_logistics_hub_access_point_id)
            REFERENCES administration.logistics_hub_access_points (access_point_id)
            ON DELETE RESTRICT;
    END IF;
END;
$$;

ALTER TABLE marketplace.load_publishing_snapshots
    DROP CONSTRAINT IF EXISTS chk_lps_origin_location_ref;

ALTER TABLE marketplace.load_publishing_snapshots
    ADD CONSTRAINT chk_lps_origin_location_ref
    CHECK (
        origin_city_id IS NOT NULL
        OR origin_logistics_hub_id IS NOT NULL
        OR origin_search_point IS NOT NULL
    );

ALTER TABLE marketplace.load_publishing_snapshots
    DROP CONSTRAINT IF EXISTS chk_lps_dest_location_ref;

ALTER TABLE marketplace.load_publishing_snapshots
    ADD CONSTRAINT chk_lps_dest_location_ref
    CHECK (
        destination_city_id IS NOT NULL
        OR destination_logistics_hub_id IS NOT NULL
        OR (
            snapshot_payload->'destination'->>'latitude' IS NOT NULL
            AND snapshot_payload->'destination'->>'longitude' IS NOT NULL
        )
    );

COMMIT;
