-- ============================================================================
-- Migration 13: Phase 3 — Vehicles, Detached Trailers & Handling Requirements
-- Idempotent SQL-First migration (safe to run multiple times with ON_ERROR_STOP=1)
-- ============================================================================

BEGIN;

-- 1) Explicit temperature control flag on trailer_types (detached trailers)
ALTER TABLE administration.trailer_types
    ADD COLUMN IF NOT EXISTS requires_temperature_control boolean NOT NULL DEFAULT false;

-- Backfill from equivalent_body_type_id where currently false (e.g., SEMI_REEFER -> true)
UPDATE administration.trailer_types tr
SET requires_temperature_control = true,
    updated_at_utc = now()
FROM administration.body_types bt
WHERE tr.equivalent_body_type_id = bt.body_type_id
  AND bt.requires_temperature_control = true
  AND tr.requires_temperature_control = false;

-- 2) Option (B): Auto-mandatory default flag on handling_requirement_body_types
ALTER TABLE administration.handling_requirement_body_types
    ADD COLUMN IF NOT EXISTS is_mandatory_default boolean NOT NULL DEFAULT false;

-- 3) Direct trailer compatibility table (detached trailers)
CREATE TABLE IF NOT EXISTS administration.handling_requirement_trailer_types (
    requirement_id          uuid        NOT NULL,
    trailer_type_id         uuid        NOT NULL,
    is_mandatory_default    boolean     NOT NULL DEFAULT false,
    created_at_utc          timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT pk_handling_req_trailer_types PRIMARY KEY (requirement_id, trailer_type_id),
    CONSTRAINT fk_hrtt_requirement FOREIGN KEY (requirement_id)
        REFERENCES administration.handling_requirements (requirement_id) ON DELETE CASCADE,
    CONSTRAINT fk_hrtt_trailer_type FOREIGN KEY (trailer_type_id)
        REFERENCES administration.trailer_types (trailer_type_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_hrtt_trailer_type
    ON administration.handling_requirement_trailer_types (trailer_type_id);

-- 4) Seed specialized trailer handling requirements (idempotent)
INSERT INTO administration.handling_requirements (
    requirement_id, code, name_ar, name_en, applies_to_all_vehicles,
    requires_custom_description, visible_to_individual_shipper, icon_key, sort_order
) VALUES
    ('64000000-0000-0000-0000-000000000008', 'TWIST_LOCKS', 'أقفال تثبيت الحاويات (Twist-Locks)', 'Container Twist-Locks', false, false, false, 'req_chains', 8),
    ('64000000-0000-0000-0000-000000000009', 'LOADING_RAMPS', 'منحدرات تحميل معدات ثقيلة', 'Heavy Equipment Loading Ramps', false, false, false, 'req_liftgate', 9)
ON CONFLICT (code) DO NOTHING;

-- 5) Mark PRE_COOLING as auto-mandatory on REEFER rigid body type
UPDATE administration.handling_requirement_body_types hrbt
SET is_mandatory_default = true
FROM administration.handling_requirements hr, administration.body_types bt
WHERE hrbt.requirement_id = hr.requirement_id
  AND hrbt.body_type_id = bt.body_type_id
  AND hr.code = 'PRE_COOLING'
  AND bt.code = 'REEFER'
  AND hrbt.is_mandatory_default = false;

-- 6) Seed direct trailer compatibility links (lookup by code for environment safety)
INSERT INTO administration.handling_requirement_trailer_types (requirement_id, trailer_type_id, is_mandatory_default)
SELECT hr.requirement_id, tr.trailer_type_id, v.is_mandatory
FROM (VALUES
    ('TARPING',        'SEMI_FLATBED_40',   false),
    ('STRAPS_CHAINS',  'SEMI_FLATBED_40',   false),
    ('CRANE_LOADER',   'SEMI_FLATBED_40',   false),
    ('ESCORT_VEHICLE', 'SEMI_FLATBED_40',   false),
    ('STRAPS_CHAINS',  'LOWBED',            false),
    ('ESCORT_VEHICLE', 'LOWBED',            false),
    ('LOADING_RAMPS',  'LOWBED',            false),
    ('TWIST_LOCKS',    'CONTAINER_CHASSIS', true),
    ('PRE_COOLING',    'SEMI_REEFER',       true),
    ('LIFTGATE',       'SEMI_REEFER',       false)
) AS v(req_code, trailer_code, is_mandatory)
INNER JOIN administration.handling_requirements hr ON hr.code = v.req_code
INNER JOIN administration.trailer_types tr ON tr.code = v.trailer_code
ON CONFLICT (requirement_id, trailer_type_id) DO UPDATE
SET is_mandatory_default = EXCLUDED.is_mandatory_default
WHERE administration.handling_requirement_trailer_types.is_mandatory_default IS DISTINCT FROM EXCLUDED.is_mandatory_default;

-- 7) Extend transport_requests.load_handling_requirements with optional custom_description (for OTHER)
ALTER TABLE transport_requests.load_handling_requirements
    ADD COLUMN IF NOT EXISTS custom_description text NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_lhr_custom_description_nonempty'
          AND conrelid = 'transport_requests.load_handling_requirements'::regclass
    ) THEN
        ALTER TABLE transport_requests.load_handling_requirements
            ADD CONSTRAINT chk_lhr_custom_description_nonempty
            CHECK (custom_description IS NULL OR btrim(custom_description) <> '');
    END IF;
END $$;

-- 8) Bump vehicle catalog versions so clients refresh trailer & handling sync caches
UPDATE administration.catalog_versions
SET current_version = current_version + 1,
    updated_at_utc = now()
WHERE catalog_key IN ('TRAILER_TYPES', 'HANDLING_REQUIREMENTS');

COMMIT;
