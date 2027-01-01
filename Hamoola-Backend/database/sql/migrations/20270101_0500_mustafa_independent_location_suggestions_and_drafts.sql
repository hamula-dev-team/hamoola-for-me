-- ============================================================================
-- Migration: 20270101_0500_mustafa_independent_location_suggestions_and_drafts.sql
-- Author:    Mustafa (Task 1A hardening — DEC-PROD-024, DEC-PROD-028)
-- Purpose:
--   1) Persist independent public suggestion tuples per level (City vs District)
--      on transport_requests.load_locations so proposing both a City and a District
--      on the same stop NEVER overwrites or wipes either suggestion's landmark/coords.
--   2) Persist client_request_id & sent flag per level so direct "Send to Admin Now"
--      and later Publish / Republish / retry share the exact same idempotency key
--      and NEVER inflate occurrence_count or create duplicate suggestions.
-- Idempotency: Fully safe to execute multiple times inside BEGIN..COMMIT.
-- ============================================================================

BEGIN;

ALTER TABLE transport_requests.load_locations
    ADD COLUMN IF NOT EXISTS city_suggestion_landmark text NULL,
    ADD COLUMN IF NOT EXISTS city_suggestion_latitude numeric(9,6) NULL,
    ADD COLUMN IF NOT EXISTS city_suggestion_longitude numeric(9,6) NULL,
    ADD COLUMN IF NOT EXISTS city_suggestion_request_id uuid NULL,
    ADD COLUMN IF NOT EXISTS city_suggestion_sent boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS district_suggestion_landmark text NULL,
    ADD COLUMN IF NOT EXISTS district_suggestion_latitude numeric(9,6) NULL,
    ADD COLUMN IF NOT EXISTS district_suggestion_longitude numeric(9,6) NULL,
    ADD COLUMN IF NOT EXISTS district_suggestion_request_id uuid NULL,
    ADD COLUMN IF NOT EXISTS district_suggestion_sent boolean NOT NULL DEFAULT false;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'transport_requests.load_locations'::regclass
          AND conname = 'chk_load_locations_city_suggestion_coords'
    ) THEN
        ALTER TABLE transport_requests.load_locations
            ADD CONSTRAINT chk_load_locations_city_suggestion_coords
            CHECK (
                (city_suggestion_latitude IS NULL AND city_suggestion_longitude IS NULL)
                OR (
                    city_suggestion_latitude IS NOT NULL
                    AND city_suggestion_longitude IS NOT NULL
                    AND city_suggestion_latitude >= -90::numeric
                    AND city_suggestion_latitude <= 90::numeric
                    AND city_suggestion_longitude >= -180::numeric
                    AND city_suggestion_longitude <= 180::numeric
                )
            );
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'transport_requests.load_locations'::regclass
          AND conname = 'chk_load_locations_district_suggestion_coords'
    ) THEN
        ALTER TABLE transport_requests.load_locations
            ADD CONSTRAINT chk_load_locations_district_suggestion_coords
            CHECK (
                (district_suggestion_latitude IS NULL AND district_suggestion_longitude IS NULL)
                OR (
                    district_suggestion_latitude IS NOT NULL
                    AND district_suggestion_longitude IS NOT NULL
                    AND district_suggestion_latitude >= -90::numeric
                    AND district_suggestion_latitude <= 90::numeric
                    AND district_suggestion_longitude >= -180::numeric
                    AND district_suggestion_longitude <= 180::numeric
                )
            );
    END IF;
END $$;

COMMIT;
