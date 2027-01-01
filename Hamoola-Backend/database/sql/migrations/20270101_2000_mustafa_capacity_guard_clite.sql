-- =============================================================================
-- Migration: 20270101_2000_mustafa_capacity_guard_clite.sql
-- Task 1E (DEC-PROD-008 C-Lite): Operational capacity overlap guard indexes
-- and normalized plate/phone columns so double-booking is blocked immediately
-- before Shehab's transport_resources.* IDs are wired in Task 4B.
-- Target Engine: PostgreSQL 18 | Additive, Idempotent.
-- =============================================================================

BEGIN;

ALTER TABLE execution.capacity_commitments
    ADD COLUMN IF NOT EXISTS assigned_vehicle_plate_normalized text NULL,
    ADD COLUMN IF NOT EXISTS assigned_driver_phone_normalized  text NULL;

-- Backfill normalized plate/phone from existing load_assignments when missing.
-- Matches CapacityCommitment.NormalizePlate / NormalizePhone (Arabic-Indic digits & alef forms).
UPDATE execution.capacity_commitments AS cc
SET
    assigned_vehicle_plate_normalized = COALESCE(
        cc.assigned_vehicle_plate_normalized,
        NULLIF(
            regexp_replace(
                upper(translate(la.assigned_vehicle_plate, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹أإآةى', '01234567890123456789اااهي')),
                E'[^A-Z0-9\u0621-\u064A]+',
                '',
                'g'
            ),
            ''
        )
    ),
    assigned_driver_phone_normalized = COALESCE(
        cc.assigned_driver_phone_normalized,
        NULLIF(
            regexp_replace(
                translate(la.assigned_driver_phone, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'),
                '[^0-9]+',
                '',
                'g'
            ),
            ''
        )
    ),
    updated_at_utc = now()
FROM execution.load_assignments AS la
WHERE cc.assignment_id = la.assignment_id
  AND (
      (cc.assigned_vehicle_plate_normalized IS NULL AND la.assigned_vehicle_plate IS NOT NULL)
      OR (cc.assigned_driver_phone_normalized IS NULL AND la.assigned_driver_phone IS NOT NULL)
  );

CREATE INDEX IF NOT EXISTS ix_exec_cc_vehicle_active
    ON execution.capacity_commitments (assigned_vehicle_id, window_start_utc)
    WHERE commitment_status = 'Committed' AND assigned_vehicle_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_exec_cc_driver_active
    ON execution.capacity_commitments (assigned_driver_id, window_start_utc)
    WHERE commitment_status = 'Committed' AND assigned_driver_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_exec_cc_plate_active
    ON execution.capacity_commitments (provider_account_id, assigned_vehicle_plate_normalized, window_start_utc)
    WHERE commitment_status = 'Committed' AND assigned_vehicle_plate_normalized IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_exec_cc_phone_active
    ON execution.capacity_commitments (provider_account_id, assigned_driver_phone_normalized, window_start_utc)
    WHERE commitment_status = 'Committed' AND assigned_driver_phone_normalized IS NOT NULL;

COMMIT;
