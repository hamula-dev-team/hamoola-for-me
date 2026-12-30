-- ============================================================================
-- Slice 1 & Slice 2: Verification & Documents Alignment (Phase 2 & Phase 3)
-- 1. Convert verification.requests unique indexes to active-only partial
--    unique indexes so post-approval renewal requests preserve full history.
-- 2. Upgrade documents.approved_attachments with expiry_date, is_current, and
--    superseded_at + partial radar indexes for Document Expiry Radar (3.6).
-- ============================================================================

BEGIN;

-- 1. Active-only partial unique indexes on verification.requests
DROP INDEX IF EXISTS verification.uq_requests_one_company_per_account;
DROP INDEX IF EXISTS verification.uq_requests_one_driver_per_account;
DROP INDEX IF EXISTS verification.uq_requests_one_personal_id_per_user;

CREATE UNIQUE INDEX IF NOT EXISTS uq_requests_one_active_company_per_account
    ON verification.requests USING btree (portal_account_id)
    WHERE ((request_type)::text = 'COMPANY'::text AND (status)::text = ANY (ARRAY['DRAFT'::text, 'SUBMITTED'::text]));

CREATE UNIQUE INDEX IF NOT EXISTS uq_requests_one_active_driver_per_account
    ON verification.requests USING btree (portal_account_id)
    WHERE ((request_type)::text = 'DRIVER'::text AND (status)::text = ANY (ARRAY['DRAFT'::text, 'SUBMITTED'::text]));

CREATE UNIQUE INDEX IF NOT EXISTS uq_requests_one_active_personal_id_per_user
    ON verification.requests USING btree (user_id)
    WHERE ((request_type)::text = 'PERSONAL_ID'::text AND (status)::text = ANY (ARRAY['DRAFT'::text, 'SUBMITTED'::text]));

-- 2. Upgrade documents.approved_attachments for Document Expiry Radar & Archival
ALTER TABLE documents.approved_attachments
    ADD COLUMN IF NOT EXISTS expiry_date date NULL,
    ADD COLUMN IF NOT EXISTS is_current boolean NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS superseded_at timestamp with time zone NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_approved_attachments_superseded_consistency'
          AND conrelid = 'documents.approved_attachments'::regclass
    ) THEN
        ALTER TABLE documents.approved_attachments
            ADD CONSTRAINT chk_approved_attachments_superseded_consistency
            CHECK ((is_current = true AND superseded_at IS NULL) OR (is_current = false AND superseded_at IS NOT NULL));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_approved_attachments_expiry_radar
    ON documents.approved_attachments USING btree (expiry_date)
    WHERE (is_current = true AND expiry_date IS NOT NULL);

CREATE INDEX IF NOT EXISTS idx_approved_attachments_current_user
    ON documents.approved_attachments USING btree (user_id, entity_type, document_type)
    WHERE (is_current = true);

COMMIT;
