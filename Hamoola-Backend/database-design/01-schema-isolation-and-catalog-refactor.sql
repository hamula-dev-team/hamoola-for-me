-- ============================================================================
-- Hamoola Database Refactoring: Strict Module Schema Isolation + Catalog Schema
-- Target: PostgreSQL 18 (hamoola)
-- Decisions Applied:
--   1. Dedicated `catalog` schema for shared static reference tables.
--   2. Zero cross-schema Foreign Keys across all 6 schemas (`administration`,
--      `catalog`, `fleet`, `identity`, `profiles`, `verification`) so every
--      bounded context can eventually split into an independent database.
--   3. B-Tree indexes added for all external UUID and catalog code columns.
--   4. Cross-schema write-propagation triggers removed from `profiles`
--      (`propagate_*_status` -> `fleet`, `sync_identity_name_to_user` -> `identity`)
--      so cross-module coordination runs via post-commit Application/Outbox
--      handlers in Hamoola-Backend.
-- ============================================================================

-- 1. Create `catalog` schema and local updated_at trigger function
CREATE SCHEMA IF NOT EXISTS catalog;

CREATE OR REPLACE FUNCTION catalog.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- 2. Move shared reference catalogs into `catalog`
ALTER TABLE verification.arab_nationalities SET SCHEMA catalog;
ALTER TABLE verification.vehicle_unit_types SET SCHEMA catalog;
ALTER TABLE verification.vehicle_body_types SET SCHEMA catalog;
ALTER TABLE fleet.license_vehicle_compatibilities SET SCHEMA catalog;

DROP TRIGGER IF EXISTS trg_license_vehicle_compatibilities_set_updated_at
    ON catalog.license_vehicle_compatibilities;

CREATE TRIGGER trg_license_vehicle_compatibilities_set_updated_at
    BEFORE UPDATE ON catalog.license_vehicle_compatibilities
    FOR EACH ROW EXECUTE FUNCTION catalog.set_updated_at();

-- Note: `fk_lvc_transport_unit_type` (catalog.license_vehicle_compatibilities ->
-- catalog.vehicle_unit_types) is now intra-schema inside `catalog` and stays intact.

-- 3. Drop ALL remaining cross-schema Foreign Keys (37 constraints)
-- 3a. `fleet` outgoing FKs (to `identity` & `profiles`)
ALTER TABLE fleet.partner_driver_affiliations
    DROP CONSTRAINT IF EXISTS fk_pda_initiated_by_account,
    DROP CONSTRAINT IF EXISTS fk_pda_responded_by_account,
    DROP CONSTRAINT IF EXISTS fk_pda_ended_by_account,
    DROP CONSTRAINT IF EXISTS fk_pda_driver,
    DROP CONSTRAINT IF EXISTS fk_pda_transport_partner;

ALTER TABLE fleet.vehicle_driver_assignments
    DROP CONSTRAINT IF EXISTS fk_vda_assigned_by_account,
    DROP CONSTRAINT IF EXISTS fk_vda_ended_by_account,
    DROP CONSTRAINT IF EXISTS fk_vda_driver,
    DROP CONSTRAINT IF EXISTS fk_vda_vehicle;

-- 3b. `identity` outgoing FKs (to `administration`)
ALTER TABLE identity.terms_versions
    DROP CONSTRAINT IF EXISTS fk_terms_versions_created_by_staff;

-- 3c. `profiles` outgoing FKs (to `administration`, `identity`, `verification`, `catalog`)
ALTER TABLE profiles.companies
    DROP CONSTRAINT IF EXISTS fk_companies_approved_by_staff,
    DROP CONSTRAINT IF EXISTS fk_companies_source_request;

ALTER TABLE profiles.drivers
    DROP CONSTRAINT IF EXISTS fk_drivers_approved_by_staff,
    DROP CONSTRAINT IF EXISTS fk_drivers_portal_account,
    DROP CONSTRAINT IF EXISTS fk_drivers_source_request;

ALTER TABLE profiles.identities
    DROP CONSTRAINT IF EXISTS fk_identities_approved_by_staff,
    DROP CONSTRAINT IF EXISTS fk_identities_user,
    DROP CONSTRAINT IF EXISTS fk_identities_nationality,
    DROP CONSTRAINT IF EXISTS fk_identities_source_request;

ALTER TABLE profiles.partners
    DROP CONSTRAINT IF EXISTS fk_partners_approved_by_staff,
    DROP CONSTRAINT IF EXISTS fk_partners_portal_account,
    DROP CONSTRAINT IF EXISTS fk_partners_source_request;

ALTER TABLE profiles.shippers
    DROP CONSTRAINT IF EXISTS fk_shippers_approved_by_staff,
    DROP CONSTRAINT IF EXISTS fk_shippers_portal_account,
    DROP CONSTRAINT IF EXISTS fk_shippers_source_request;

ALTER TABLE profiles.vehicles
    DROP CONSTRAINT IF EXISTS fk_vehicles_approved_by_staff,
    DROP CONSTRAINT IF EXISTS fk_vehicles_portal_account,
    DROP CONSTRAINT IF EXISTS fk_vehicles_source_request,
    DROP CONSTRAINT IF EXISTS fk_vehicles_body_type,
    DROP CONSTRAINT IF EXISTS fk_vehicles_unit_type;

-- 3d. `verification` outgoing FKs (to `administration`, `identity`, `profiles`, `catalog`)
ALTER TABLE verification.requests
    DROP CONSTRAINT IF EXISTS fk_requests_reviewed_by_staff,
    DROP CONSTRAINT IF EXISTS fk_requests_portal_account,
    DROP CONSTRAINT IF EXISTS fk_requests_user,
    DROP CONSTRAINT IF EXISTS fk_requests_target_vehicle;

ALTER TABLE verification.id_drafts
    DROP CONSTRAINT IF EXISTS fk_id_drafts_nationality;

ALTER TABLE verification.vehicle_drafts
    DROP CONSTRAINT IF EXISTS fk_vehicle_drafts_body_type,
    DROP CONSTRAINT IF EXISTS fk_vehicle_drafts_unit_type;

-- 4. Ensure every external UUID and catalog reference column has a supporting B-Tree index
CREATE INDEX IF NOT EXISTS idx_pda_initiated_by_account
    ON fleet.partner_driver_affiliations (initiated_by_account_id);

CREATE INDEX IF NOT EXISTS idx_pda_responded_by_account
    ON fleet.partner_driver_affiliations (responded_by_account_id)
    WHERE responded_by_account_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_pda_ended_by_account
    ON fleet.partner_driver_affiliations (ended_by_account_id)
    WHERE ended_by_account_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_vda_driver_history
    ON fleet.vehicle_driver_assignments (driver_id, assignment_status, assigned_at DESC);

CREATE INDEX IF NOT EXISTS idx_vda_assigned_by_account
    ON fleet.vehicle_driver_assignments (assigned_by_account_id);

CREATE INDEX IF NOT EXISTS idx_vda_ended_by_account
    ON fleet.vehicle_driver_assignments (ended_by_account_id)
    WHERE ended_by_account_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_terms_versions_created_by_staff
    ON identity.terms_versions (created_by_staff_id);

CREATE INDEX IF NOT EXISTS idx_companies_approved_by_staff
    ON profiles.companies (approved_by_staff_id);

CREATE INDEX IF NOT EXISTS idx_drivers_approved_by_staff
    ON profiles.drivers (approved_by_staff_id);

CREATE INDEX IF NOT EXISTS idx_identities_approved_by_staff
    ON profiles.identities (approved_by_staff_id);

CREATE INDEX IF NOT EXISTS idx_partners_approved_by_staff
    ON profiles.partners (approved_by_staff_id);

CREATE INDEX IF NOT EXISTS idx_shippers_approved_by_staff
    ON profiles.shippers (approved_by_staff_id);

CREATE INDEX IF NOT EXISTS idx_vehicles_approved_by_staff
    ON profiles.vehicles (approved_by_staff_id);

CREATE INDEX IF NOT EXISTS idx_vehicles_unit_type
    ON profiles.vehicles (transport_unit_type);

CREATE INDEX IF NOT EXISTS idx_vehicles_body_type
    ON profiles.vehicles (body_type);

CREATE INDEX IF NOT EXISTS idx_requests_portal_account
    ON verification.requests (portal_account_id, request_type);

CREATE INDEX IF NOT EXISTS idx_requests_reviewed_by_staff
    ON verification.requests (reviewed_by_staff_id)
    WHERE reviewed_by_staff_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_id_drafts_nationality_code
    ON verification.id_drafts (nationality_code)
    WHERE nationality_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_vehicle_drafts_unit_type
    ON verification.vehicle_drafts (transport_unit_type)
    WHERE transport_unit_type IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_vehicle_drafts_body_type
    ON verification.vehicle_drafts (body_type)
    WHERE body_type IS NOT NULL;

-- 5. Break cross-schema write-propagation triggers from `profiles` -> `fleet` & `identity`
-- Note: These cross-module side effects move into C# post-commit Application / Outbox handlers.
DROP TRIGGER IF EXISTS trg_drivers_propagate_status ON profiles.drivers;
DROP FUNCTION IF EXISTS profiles.propagate_driver_status();

DROP TRIGGER IF EXISTS trg_partners_propagate_status ON profiles.partners;
DROP FUNCTION IF EXISTS profiles.propagate_partner_status();

DROP TRIGGER IF EXISTS trg_vehicles_propagate_status ON profiles.vehicles;
DROP FUNCTION IF EXISTS profiles.propagate_vehicle_status();

DROP TRIGGER IF EXISTS trg_identities_sync_user_name ON profiles.identities;
DROP FUNCTION IF EXISTS profiles.sync_identity_name_to_user();
