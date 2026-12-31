-- ============================================================================
-- Migration: 20270101_0210_mustafa_location_privacy_and_precision.sql
-- Author:    Mustafa (Task 1A — DEC-PROD-024, DEC-PROD-028)
-- Purpose:
--   1) Widen transport_requests.load_locations.chk_load_locations_coord_precision
--      to preserve 'HubCenter' instead of coercing hub centers to 'ExactPin'.
--   2) Add explicit, separate public-suggestion fields on transport_requests.load_locations
--      so private/temp stop coordinates NEVER leak into administration.custom_location_suggestions.
--   3) Allow District suggestions with missing/other parent city via pending_parent_city_name
--      and store optional sample_landmark on administration.custom_location_suggestions.
--   4) Update uq_cls_none_dedup so identical district names under distinct pending cities do not collide.
-- Idempotency: Fully safe to execute multiple times inside BEGIN..COMMIT.
-- ============================================================================

BEGIN;

-- 1. transport_requests.load_locations: preserve HubCenter precision
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'transport_requests.load_locations'::regclass
          AND conname = 'chk_load_locations_coord_precision'
    ) THEN
        ALTER TABLE transport_requests.load_locations
            DROP CONSTRAINT chk_load_locations_coord_precision;
    END IF;

    ALTER TABLE transport_requests.load_locations
        ADD CONSTRAINT chk_load_locations_coord_precision
        CHECK (
            coordinate_precision IS NULL
            OR coordinate_precision = ANY (ARRAY['ExactPin'::text, 'HubCenter'::text, 'CityCenterApprox'::text])
        );
END $$;

-- 2. transport_requests.load_locations: explicit independent public suggestion fields
ALTER TABLE transport_requests.load_locations
    ADD COLUMN IF NOT EXISTS suggest_public_location boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS public_suggestion_landmark text NULL,
    ADD COLUMN IF NOT EXISTS public_suggestion_latitude numeric(9,6) NULL,
    ADD COLUMN IF NOT EXISTS public_suggestion_longitude numeric(9,6) NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'transport_requests.load_locations'::regclass
          AND conname = 'chk_load_locations_public_suggestion_coords'
    ) THEN
        ALTER TABLE transport_requests.load_locations
            ADD CONSTRAINT chk_load_locations_public_suggestion_coords
            CHECK (
                (public_suggestion_latitude IS NULL AND public_suggestion_longitude IS NULL)
                OR (
                    public_suggestion_latitude IS NOT NULL
                    AND public_suggestion_longitude IS NOT NULL
                    AND public_suggestion_latitude >= -90::numeric
                    AND public_suggestion_latitude <= 90::numeric
                    AND public_suggestion_longitude >= -180::numeric
                    AND public_suggestion_longitude <= 180::numeric
                )
            );
    END IF;
END $$;

-- 3. administration.custom_location_suggestions: pending parent city + landmark
ALTER TABLE administration.custom_location_suggestions
    ADD COLUMN IF NOT EXISTS pending_parent_city_name text NULL,
    ADD COLUMN IF NOT EXISTS normalized_pending_parent_city_name text NULL,
    ADD COLUMN IF NOT EXISTS sample_landmark text NULL;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'administration.custom_location_suggestions'::regclass
          AND conname = 'chk_cls_parent_by_level'
    ) THEN
        ALTER TABLE administration.custom_location_suggestions
            DROP CONSTRAINT chk_cls_parent_by_level;
    END IF;

    ALTER TABLE administration.custom_location_suggestions
        ADD CONSTRAINT chk_cls_parent_by_level
        CHECK (
            (target_level = 'City'::text AND parent_city_id IS NULL)
            OR (
                target_level = 'District'::text
                AND (
                    parent_city_id IS NOT NULL
                    OR NULLIF(btrim(COALESCE(pending_parent_city_name, ''::text)), ''::text) IS NOT NULL
                )
            )
            OR target_level = 'LogisticsHub'::text
        );
END $$;

-- 4. Update NONE-bucket dedup index to distinguish districts under distinct pending parent cities
DROP INDEX IF EXISTS administration.uq_cls_none_dedup;

CREATE UNIQUE INDEX uq_cls_none_dedup
    ON administration.custom_location_suggestions (
        country_id,
        parent_region_id,
        parent_city_id,
        target_level,
        normalized_entered_name,
        COALESCE(normalized_pending_parent_city_name, ''::text)
    ) NULLS NOT DISTINCT
    WHERE status = 'Pending'::text AND coord_bucket = 'NONE'::text;

-- 5. Keep existing trigger guard intact; safety note:
--    trg_cls_guard_non_other_city continues blocking invalid parent_city_id references;
--    IngestionService now validates IsOtherOption before insert to avoid Outbox dead-lettering.

COMMIT;
