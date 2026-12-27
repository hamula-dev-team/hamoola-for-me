-- ============================================================================
-- Migration 16 (LOCAL SEQUENTIAL — Pending number confirmation with Shehab):
--   P0-1A Marketplace Location Privacy & Public Search Index
--
-- Design goals:
--   1. ZERO mutation of immutable marketplace.load_publishing_snapshots rows.
--      Trigger trg_load_publishing_snapshots_immutable is NEVER disabled.
--   2. Physical separation of public search anchors/distances into a 1:1
--      read-projection table (marketplace.load_public_search_index).
--   3. Fail-Closed disclosure: only Verified, active, non-"Other" catalog
--      anchors (LogisticsHub or City) whose parent Region & Country are
--      also Verified and active, with no custom fallback city text, yield a
--      public anchor point. Unlinked ExactPin, Region-only, Other-option,
--      or unverified rows yield anchor_source = 'None' and NULL point/distance.
--   4. Public estimated distance is computed strictly from public anchor
--      centroids (never copied from private snapshot estimated_distance_km).
--      Public duration stays NULL until a verified public corridor engine exists.
--   5. Idempotent backfill (ON CONFLICT DO NOTHING) never overwrites or
--      re-derives already indexed historical rows.
--   6. Additive / Expand-only: safe to re-run and preserves all legacy tables.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS marketplace.load_public_search_index (
    publishing_cycle_id                 uuid                    NOT NULL,
    public_origin_search_point          geography(Point, 4326)  NULL,
    public_origin_anchor_source         text                    NOT NULL DEFAULT 'None',
    public_destination_anchor_source    text                    NOT NULL DEFAULT 'None',
    public_estimated_distance_km        numeric(8,2)            NULL,
    public_estimated_duration_minutes   integer                 NULL,
    created_at_utc                      timestamptz             NOT NULL DEFAULT now(),

    CONSTRAINT pk_load_public_search_index PRIMARY KEY (publishing_cycle_id),
    CONSTRAINT fk_lpsi_cycle FOREIGN KEY (publishing_cycle_id)
        REFERENCES marketplace.load_publishing_cycles (publishing_cycle_id) ON DELETE RESTRICT,

    CONSTRAINT chk_lpsi_origin_anchor_source CHECK (
        public_origin_anchor_source IN ('None', 'VerifiedLogisticsHub', 'VerifiedCity')
    ),
    CONSTRAINT chk_lpsi_dest_anchor_source CHECK (
        public_destination_anchor_source IN ('None', 'VerifiedLogisticsHub', 'VerifiedCity')
    ),
    CONSTRAINT chk_lpsi_origin_point_consistency CHECK (
        (public_origin_anchor_source = 'None' AND public_origin_search_point IS NULL)
        OR
        (public_origin_anchor_source <> 'None' AND public_origin_search_point IS NOT NULL)
    ),
    CONSTRAINT chk_lpsi_public_distance_anchors CHECK (
        public_estimated_distance_km IS NULL
        OR (
            public_origin_anchor_source <> 'None'
            AND public_destination_anchor_source <> 'None'
            AND public_estimated_distance_km >= 0
        )
    ),
    CONSTRAINT chk_lpsi_public_duration_nonnegative CHECK (
        public_estimated_duration_minutes IS NULL OR public_estimated_duration_minutes >= 0
    )
);

CREATE INDEX IF NOT EXISTS ix_lpsi_public_origin_geog
    ON marketplace.load_public_search_index USING GIST (public_origin_search_point)
    WHERE public_origin_search_point IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_lpsi_origin_anchor_source
    ON marketplace.load_public_search_index (public_origin_anchor_source);

-- Fail-closed, idempotent backfill from immutable snapshots joined strictly to
-- verified, active, non-Other catalog centroids. Never reads private pin coords
-- (s.origin_search_point or snapshot_payload latitude/longitude) and never copies
-- s.estimated_distance_km or s.estimated_duration_minutes.
INSERT INTO marketplace.load_public_search_index (
    publishing_cycle_id,
    public_origin_search_point,
    public_origin_anchor_source,
    public_destination_anchor_source,
    public_estimated_distance_km,
    public_estimated_duration_minutes,
    created_at_utc
)
SELECT
    s.publishing_cycle_id,
    CASE
        WHEN origin_anchor.anchor_source <> 'None'
             AND origin_anchor.lat IS NOT NULL
             AND origin_anchor.lng IS NOT NULL
        THEN ST_SetSRID(ST_MakePoint(origin_anchor.lng::double precision, origin_anchor.lat::double precision), 4326)::geography
        ELSE NULL
    END AS public_origin_search_point,
    origin_anchor.anchor_source AS public_origin_anchor_source,
    dest_anchor.anchor_source AS public_destination_anchor_source,
    CASE
        WHEN origin_anchor.anchor_source <> 'None'
             AND dest_anchor.anchor_source <> 'None'
             AND origin_anchor.lat IS NOT NULL AND origin_anchor.lng IS NOT NULL
             AND dest_anchor.lat IS NOT NULL AND dest_anchor.lng IS NOT NULL
        THEN round(
            (ST_Distance(
                ST_SetSRID(ST_MakePoint(origin_anchor.lng::double precision, origin_anchor.lat::double precision), 4326)::geography,
                ST_SetSRID(ST_MakePoint(dest_anchor.lng::double precision, dest_anchor.lat::double precision), 4326)::geography
            ) / 1000.0)::numeric,
            2
        )
        ELSE NULL
    END AS public_estimated_distance_km,
    NULL::integer AS public_estimated_duration_minutes,
    now() AS created_at_utc
FROM marketplace.load_publishing_snapshots s
LEFT JOIN administration.logistics_hubs oh
    ON oh.hub_id = s.origin_logistics_hub_id
   AND oh.is_active = true
   AND oh.verification_status = 'Verified'
   AND EXISTS (
       SELECT 1
       FROM administration.regions r
       INNER JOIN administration.countries c ON c.country_id = r.country_id
       WHERE r.region_id = oh.region_id
         AND r.is_active = true
         AND r.verification_status = 'Verified'
         AND c.is_active = true
         AND c.verification_status = 'Verified'
   )
LEFT JOIN administration.cities oc
    ON oc.city_id = s.origin_city_id
   AND oc.is_active = true
   AND oc.is_other_option = false
   AND oc.verification_status = 'Verified'
   AND EXISTS (
       SELECT 1
       FROM administration.regions r
       INNER JOIN administration.countries c ON c.country_id = r.country_id
       WHERE r.region_id = oc.region_id
         AND r.is_active = true
         AND r.verification_status = 'Verified'
         AND c.is_active = true
         AND c.verification_status = 'Verified'
   )
LEFT JOIN administration.logistics_hubs dh
    ON dh.hub_id = s.destination_logistics_hub_id
   AND dh.is_active = true
   AND dh.verification_status = 'Verified'
   AND EXISTS (
       SELECT 1
       FROM administration.regions r
       INNER JOIN administration.countries c ON c.country_id = r.country_id
       WHERE r.region_id = dh.region_id
         AND r.is_active = true
         AND r.verification_status = 'Verified'
         AND c.is_active = true
         AND c.verification_status = 'Verified'
   )
LEFT JOIN administration.cities dc
    ON dc.city_id = s.destination_city_id
   AND dc.is_active = true
   AND dc.is_other_option = false
   AND dc.verification_status = 'Verified'
   AND EXISTS (
       SELECT 1
       FROM administration.regions r
       INNER JOIN administration.countries c ON c.country_id = r.country_id
       WHERE r.region_id = dc.region_id
         AND r.is_active = true
         AND r.verification_status = 'Verified'
         AND c.is_active = true
         AND c.verification_status = 'Verified'
   )
CROSS JOIN LATERAL (
    SELECT
        CASE
            WHEN COALESCE(btrim(s.snapshot_payload->'origin'->>'customCityName'), '') <> '' THEN 'None'
            WHEN oh.hub_id IS NOT NULL THEN 'VerifiedLogisticsHub'
            WHEN oc.city_id IS NOT NULL THEN 'VerifiedCity'
            ELSE 'None'
        END AS anchor_source,
        CASE
            WHEN COALESCE(btrim(s.snapshot_payload->'origin'->>'customCityName'), '') <> '' THEN NULL
            WHEN oh.hub_id IS NOT NULL THEN oh.center_latitude
            WHEN oc.city_id IS NOT NULL THEN oc.center_latitude
            ELSE NULL
        END AS lat,
        CASE
            WHEN COALESCE(btrim(s.snapshot_payload->'origin'->>'customCityName'), '') <> '' THEN NULL
            WHEN oh.hub_id IS NOT NULL THEN oh.center_longitude
            WHEN oc.city_id IS NOT NULL THEN oc.center_longitude
            ELSE NULL
        END AS lng
) AS origin_anchor
CROSS JOIN LATERAL (
    SELECT
        CASE
            WHEN COALESCE(btrim(s.snapshot_payload->'destination'->>'customCityName'), '') <> '' THEN 'None'
            WHEN dh.hub_id IS NOT NULL THEN 'VerifiedLogisticsHub'
            WHEN dc.city_id IS NOT NULL THEN 'VerifiedCity'
            ELSE 'None'
        END AS anchor_source,
        CASE
            WHEN COALESCE(btrim(s.snapshot_payload->'destination'->>'customCityName'), '') <> '' THEN NULL
            WHEN dh.hub_id IS NOT NULL THEN dh.center_latitude
            WHEN dc.city_id IS NOT NULL THEN dc.center_latitude
            ELSE NULL
        END AS lat,
        CASE
            WHEN COALESCE(btrim(s.snapshot_payload->'destination'->>'customCityName'), '') <> '' THEN NULL
            WHEN dh.hub_id IS NOT NULL THEN dh.center_longitude
            WHEN dc.city_id IS NOT NULL THEN dc.center_longitude
            ELSE NULL
        END AS lng
) AS dest_anchor
ON CONFLICT (publishing_cycle_id) DO NOTHING;

COMMIT;
