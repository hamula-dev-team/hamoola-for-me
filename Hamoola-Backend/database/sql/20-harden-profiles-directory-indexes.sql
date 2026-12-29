-- ============================================================================
-- 20-harden-profiles-directory-indexes.sql
-- Idempotent profiles directory indexing hardening:
--   1. Ensure pg_trgm extension is enabled.
--   2. Create GIN trigram (gin_trgm_ops) indexes on searchable text columns:
--      - profiles.identities (first_name, last_name, id_number)
--      - profiles.companies (enterprise_name, commercial_registration_number)
--      - profiles.drivers (license_number)
--      - profiles.partners (company_code, transport_license_number)
--   3. Create composite (operational_status, approved_at DESC) B-tree indexes:
--      - profiles.shippers
--      - profiles.drivers
--      - profiles.partners
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ----------------------------------------------------------------------------
-- 1. GIN Trigram Search Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_identities_first_name_trgm
    ON profiles.identities USING gin (first_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_profiles_identities_last_name_trgm
    ON profiles.identities USING gin (last_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_profiles_identities_id_number_trgm
    ON profiles.identities USING gin (id_number gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_profiles_companies_enterprise_name_trgm
    ON profiles.companies USING gin (enterprise_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_profiles_companies_cr_number_trgm
    ON profiles.companies USING gin (commercial_registration_number gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_profiles_drivers_license_number_trgm
    ON profiles.drivers USING gin (license_number gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_profiles_partners_company_code_trgm
    ON profiles.partners USING gin (company_code gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_profiles_partners_transport_license_trgm
    ON profiles.partners USING gin (transport_license_number gin_trgm_ops);

-- ----------------------------------------------------------------------------
-- 2. Directory Filter & Sort Indexes (operational_status, approved_at DESC)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_shippers_status_approved_at
    ON profiles.shippers (operational_status, approved_at DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_drivers_status_approved_at
    ON profiles.drivers (operational_status, approved_at DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_partners_status_approved_at
    ON profiles.partners (operational_status, approved_at DESC);

COMMIT;
