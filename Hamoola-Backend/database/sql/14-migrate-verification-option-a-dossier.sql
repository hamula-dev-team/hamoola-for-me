-- ============================================================================
-- Phase 1: Option A + B â€” Single Verification Dossier & Section-Level Review
-- 1. Add verification.request_sections (PERSONAL_ID, DRIVER_LICENSE,
--    COMMERCIAL_GUARANTEE, COMPANY_DOCS, TRANSPORT_LICENSE).
-- 2. Support DOSSIER request_type and PARTIALLY_REJECTED status on
--    verification.requests; one dossier row per portal_account_id.
-- 3. Add section_type to documents.attachments + section-aware delete guard.
-- 4. Migrate existing multi-row requests into consolidated DOSSIER rows.
-- 5. Section-aware validate_request, validate_subtype_draft,
--    begin_section_update, and atomic verification.decide_dossier(...).
-- ============================================================================

BEGIN;

-- 1. Helper: map document_type -> section_type
CREATE OR REPLACE FUNCTION documents.section_for_document_type(p_document_type TEXT)
RETURNS VARCHAR(30)
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT CASE upper(btrim(p_document_type))
        WHEN 'ID_FRONT' THEN 'PERSONAL_ID'
        WHEN 'ID_BACK' THEN 'PERSONAL_ID'
        WHEN 'SELFIE_WITH_ID' THEN 'PERSONAL_ID'
        WHEN 'LICENSE_FRONT' THEN 'DRIVER_LICENSE'
        WHEN 'LICENSE_BACK' THEN 'DRIVER_LICENSE'
        WHEN 'COMMERCIAL_GUARANTEE' THEN 'COMMERCIAL_GUARANTEE'
        WHEN 'CR_FRONT' THEN 'COMPANY_DOCS'
        WHEN 'CR_BACK' THEN 'COMPANY_DOCS'
        WHEN 'CR_PDF' THEN 'COMPANY_DOCS'
        WHEN 'TAX_CARD' THEN 'COMPANY_DOCS'
        WHEN 'TRANSPORT_LICENSE' THEN 'TRANSPORT_LICENSE'
        ELSE NULL
    END::varchar(30);
$$;

-- 2. Expand verification.requests constraints for DOSSIER & PARTIALLY_REJECTED
ALTER TABLE verification.requests
    DROP CONSTRAINT IF EXISTS chk_requests_type,
    DROP CONSTRAINT IF EXISTS chk_requests_status,
    DROP CONSTRAINT IF EXISTS chk_requests_rejection_reason,
    DROP CONSTRAINT IF EXISTS chk_requests_reviewed_lifecycle,
    DROP CONSTRAINT IF EXISTS chk_requests_submitted_timestamp;

ALTER TABLE verification.requests
    ADD CONSTRAINT chk_requests_type
        CHECK (request_type::text = ANY (ARRAY['DOSSIER', 'PERSONAL_ID', 'DRIVER', 'COMPANY']::text[])),
    ADD CONSTRAINT chk_requests_status
        CHECK (status::text = ANY (ARRAY['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'PARTIALLY_REJECTED', 'CANCELLED']::text[])),
    ADD CONSTRAINT chk_requests_rejection_reason
        CHECK (
            (status::text = 'REJECTED' AND rejection_reason IS NOT NULL AND length(btrim(rejection_reason)) > 0)
            OR (status::text = 'PARTIALLY_REJECTED')
            OR (status::text NOT IN ('REJECTED', 'PARTIALLY_REJECTED') AND rejection_reason IS NULL)
        ),
    ADD CONSTRAINT chk_requests_reviewed_lifecycle
        CHECK (
            (status::text = ANY (ARRAY['APPROVED', 'REJECTED', 'PARTIALLY_REJECTED']::text[])
             AND reviewed_at IS NOT NULL AND reviewed_by_staff_id IS NOT NULL AND reviewed_at >= submitted_at)
            OR
            (status::text = ANY (ARRAY['DRAFT', 'SUBMITTED', 'CANCELLED']::text[])
             AND reviewed_at IS NULL AND reviewed_by_staff_id IS NULL)
        ),
    ADD CONSTRAINT chk_requests_submitted_timestamp
        CHECK (
            (status::text = 'DRAFT' AND submitted_at IS NULL)
            OR (status::text = ANY (ARRAY['SUBMITTED', 'APPROVED', 'REJECTED', 'PARTIALLY_REJECTED']::text[]) AND submitted_at IS NOT NULL)
            OR (status::text = 'CANCELLED')
        );

-- 3. Create verification.request_sections
CREATE TABLE IF NOT EXISTS verification.request_sections (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    request_id uuid NOT NULL,
    section_type character varying(30) NOT NULL,
    status character varying(20) NOT NULL DEFAULT 'NOT_SUBMITTED',
    rejection_reason text NULL,
    submitted_at timestamp with time zone NULL,
    reviewed_by_staff_id uuid NULL,
    reviewed_at timestamp with time zone NULL,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT pk_request_sections PRIMARY KEY (id),
    CONSTRAINT fk_request_sections_request FOREIGN KEY (request_id) REFERENCES verification.requests(id) ON DELETE CASCADE,
    CONSTRAINT uq_request_sections_request_section UNIQUE (request_id, section_type),
    CONSTRAINT chk_request_sections_type CHECK (
        section_type::text = ANY (ARRAY['PERSONAL_ID', 'DRIVER_LICENSE', 'COMMERCIAL_GUARANTEE', 'COMPANY_DOCS', 'TRANSPORT_LICENSE']::text[])
    ),
    CONSTRAINT chk_request_sections_status CHECK (
        status::text = ANY (ARRAY['NOT_SUBMITTED', 'DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED']::text[])
    ),
    CONSTRAINT chk_request_sections_rejection_reason CHECK (
        (status::text = 'REJECTED' AND rejection_reason IS NOT NULL AND length(btrim(rejection_reason)) > 0)
        OR (status::text <> 'REJECTED' AND rejection_reason IS NULL)
    ),
    CONSTRAINT chk_request_sections_reviewed_lifecycle CHECK (
        (status::text = ANY (ARRAY['APPROVED', 'REJECTED']::text[]) AND reviewed_at IS NOT NULL AND reviewed_by_staff_id IS NOT NULL)
        OR (status::text = ANY (ARRAY['NOT_SUBMITTED', 'DRAFT', 'SUBMITTED']::text[]) AND reviewed_at IS NULL AND reviewed_by_staff_id IS NULL)
    ),
    CONSTRAINT chk_request_sections_updated_after_created CHECK (updated_at >= created_at)
);

CREATE INDEX IF NOT EXISTS idx_request_sections_request_status
    ON verification.request_sections (request_id, status);

DROP TRIGGER IF EXISTS trg_request_sections_set_updated_at ON verification.request_sections;
CREATE TRIGGER trg_request_sections_set_updated_at
    BEFORE UPDATE ON verification.request_sections
    FOR EACH ROW EXECUTE FUNCTION verification.set_updated_at();

-- 4. Add section_type to documents.attachments
ALTER TABLE documents.attachments
    ADD COLUMN IF NOT EXISTS section_type character varying(30) NULL;

ALTER TABLE documents.attachments
    DROP CONSTRAINT IF EXISTS chk_attachments_section_type_valid;

ALTER TABLE documents.attachments
    ADD CONSTRAINT chk_attachments_section_type_valid CHECK (
        section_type IS NULL OR section_type::text = ANY (ARRAY['PERSONAL_ID', 'DRIVER_LICENSE', 'COMMERCIAL_GUARANTEE', 'COMPANY_DOCS', 'TRANSPORT_LICENSE']::text[])
    );

-- Update documents.validate_attachment() early so migration backfill & attachment moves succeed
CREATE OR REPLACE FUNCTION documents.validate_attachment()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req RECORD;
    v_primary_role VARCHAR(20);
    v_driver_type VARCHAR(20);
    v_company_role VARCHAR(25);
    v_sec_type VARCHAR(30);
    v_sec_status VARCHAR(20);
BEGIN
    NEW.document_type := upper(btrim(NEW.document_type));
    NEW.mime_type     := lower(btrim(NEW.mime_type));
    v_sec_type        := documents.section_for_document_type(NEW.document_type);
    NEW.section_type  := v_sec_type;

    IF current_setting('hamoola.allow_dossier_migration', true) = 'true' THEN
        RETURN NEW;
    END IF;

    IF v_sec_type IS NULL THEN
        RAISE EXCEPTION 'Unknown document_type %', NEW.document_type;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.request_id IS DISTINCT FROM OLD.request_id
           OR NEW.document_type IS DISTINCT FROM OLD.document_type THEN
            RAISE EXCEPTION 'request_id and document_type are immutable on documents.attachments';
        END IF;
    END IF;

    SELECT r.request_type, r.status, u.primary_role
    INTO v_req
    FROM verification.requests r
    JOIN identity.users u ON u.id = r.user_id
    WHERE r.id = NEW.request_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request % not found for document %', NEW.request_id, NEW.document_type;
    END IF;

    v_primary_role := v_req.primary_role;

    IF v_req.request_type = 'DOSSIER' THEN
        SELECT status INTO v_sec_status
        FROM verification.request_sections
        WHERE request_id = NEW.request_id AND section_type = v_sec_type;

        IF FOUND AND v_sec_status IN ('SUBMITTED', 'APPROVED') THEN
            RAISE EXCEPTION 'Cannot attach or update document % when section % on request % has status %',
                NEW.document_type, v_sec_type, NEW.request_id, v_sec_status;
        END IF;

        IF v_sec_type = 'PERSONAL_ID' THEN
            NULL;
        ELSIF v_sec_type IN ('DRIVER_LICENSE', 'COMMERCIAL_GUARANTEE') THEN
            IF v_primary_role <> 'DRIVER' THEN
                RAISE EXCEPTION 'Document type % is invalid for role %', NEW.document_type, v_primary_role;
            END IF;
            SELECT driver_type INTO v_driver_type FROM verification.driver_drafts WHERE request_id = NEW.request_id;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'Create driver_drafts row before attaching driver documents to request %', NEW.request_id;
            END IF;
            IF v_sec_type = 'COMMERCIAL_GUARANTEE' AND v_driver_type <> 'INDEPENDENT' THEN
                RAISE EXCEPTION 'Document type COMMERCIAL_GUARANTEE is only valid for INDEPENDENT driver';
            END IF;
        ELSIF v_sec_type IN ('COMPANY_DOCS', 'TRANSPORT_LICENSE') THEN
            IF v_primary_role NOT IN ('SHIPPER', 'PARTNER') THEN
                RAISE EXCEPTION 'Document type % is invalid for role %', NEW.document_type, v_primary_role;
            END IF;
            SELECT company_role INTO v_company_role FROM verification.company_drafts WHERE request_id = NEW.request_id;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'Create company_drafts row before attaching company documents to request %', NEW.request_id;
            END IF;
            IF v_sec_type = 'TRANSPORT_LICENSE' AND v_company_role <> 'TRANSPORT_PARTNER' THEN
                RAISE EXCEPTION 'Document type TRANSPORT_LICENSE is only valid for TRANSPORT_PARTNER';
            END IF;
        END IF;

        RETURN NEW;
    END IF;

    -- Legacy fallback for non-DOSSIER types
    IF v_req.status <> 'DRAFT' THEN
        RAISE EXCEPTION 'Cannot attach or update document % when request % has status % (must be DRAFT)',
            NEW.document_type, NEW.request_id, v_req.status;
    END IF;

    RETURN NEW;
END;
$function$;

SET LOCAL hamoola.allow_dossier_migration = 'true';

UPDATE documents.attachments
SET section_type = documents.section_for_document_type(document_type)
WHERE section_type IS DISTINCT FROM documents.section_for_document_type(document_type);

-- 5. Update guard functions to allow controlled dossier migration & section-level protection
CREATE OR REPLACE FUNCTION verification.guard_requests_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    IF current_setting('hamoola.allow_dossier_migration', true) = 'true' THEN
        RETURN OLD;
    END IF;
    IF OLD.status <> 'DRAFT' OR OLD.attempt_number > 1 THEN
        RAISE EXCEPTION 'Cannot delete verification request % (status: %, attempt: %)',
            OLD.id, OLD.status, OLD.attempt_number;
    END IF;
    RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.guard_draft_child_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_status VARCHAR(20);
BEGIN
    IF current_setting('hamoola.allow_dossier_migration', true) = 'true' THEN
        RETURN OLD;
    END IF;

    SELECT status INTO v_status
    FROM verification.requests
    WHERE id = OLD.request_id;

    IF NOT FOUND THEN
        RETURN OLD;
    END IF;

    IF v_status <> 'DRAFT' THEN
        RAISE EXCEPTION 'Cannot delete % record when parent request % is in status % (only DRAFT is mutable)',
            TG_TABLE_NAME, OLD.request_id, v_status;
    END IF;

    RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION documents.guard_attachment_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req_status VARCHAR(20);
    v_sec_status VARCHAR(20);
    v_sec_type VARCHAR(30);
BEGIN
    IF current_setting('hamoola.allow_attachment_cleanup', true) = 'true'
       OR current_setting('hamoola.allow_dossier_migration', true) = 'true' THEN
        RETURN OLD;
    END IF;

    SELECT status INTO v_req_status FROM verification.requests WHERE id = OLD.request_id;
    IF NOT FOUND THEN
        RETURN OLD;
    END IF;

    v_sec_type := COALESCE(OLD.section_type, documents.section_for_document_type(OLD.document_type));
    SELECT status INTO v_sec_status
    FROM verification.request_sections
    WHERE request_id = OLD.request_id
      AND section_type = v_sec_type;

    IF FOUND THEN
        IF v_sec_status IN ('APPROVED', 'SUBMITTED') THEN
            RAISE EXCEPTION 'Cannot delete attachment % when section % on request % is %',
                OLD.document_type, v_sec_type, OLD.request_id, v_sec_status;
        END IF;
        RETURN OLD;
    END IF;

    IF v_req_status <> 'DRAFT' THEN
        RAISE EXCEPTION 'Cannot delete attachment record when parent request % is in status % (only DRAFT is mutable)',
            OLD.request_id, v_req_status;
    END IF;

    RETURN OLD;
END;
$function$;

-- 9. Update verification.validate_subtype_draft() for DOSSIER + section-level editability
CREATE OR REPLACE FUNCTION verification.validate_subtype_draft()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req RECORD;
    v_primary_role VARCHAR(20);
    v_existing_driver_type VARCHAR(20);
    v_sec_status VARCHAR(20);
    v_sec2_status VARCHAR(20);
BEGIN
    IF current_setting('hamoola.allow_dossier_migration', true) = 'true' THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' AND NEW.request_id IS DISTINCT FROM OLD.request_id THEN
        RAISE EXCEPTION 'Draft request_id cannot be changed';
    END IF;

    SELECT r.request_type, r.status, r.user_id, r.portal_account_id, u.primary_role
    INTO v_req
    FROM verification.requests r
    JOIN identity.users u ON u.id = r.user_id
    WHERE r.id = NEW.request_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Parent request % not found', NEW.request_id;
    END IF;

    v_primary_role := v_req.primary_role;

    IF TG_TABLE_NAME = 'id_drafts' THEN
        IF v_req.request_type NOT IN ('DOSSIER', 'PERSONAL_ID') THEN
            RAISE EXCEPTION 'id_drafts belongs strictly to DOSSIER/PERSONAL_ID (got %)', v_req.request_type;
        END IF;

        IF v_req.request_type = 'DOSSIER' THEN
            SELECT status INTO v_sec_status FROM verification.request_sections
            WHERE request_id = NEW.request_id AND section_type = 'PERSONAL_ID';
            IF FOUND AND v_sec_status IN ('SUBMITTED', 'APPROVED') THEN
                RAISE EXCEPTION 'Cannot modify id_drafts when PERSONAL_ID section is % (call begin_section_update first)', v_sec_status;
            END IF;
        ELSIF v_req.status <> 'DRAFT' THEN
            RAISE EXCEPTION 'Cannot modify id_drafts when parent request % has status %', NEW.request_id, v_req.status;
        END IF;

    ELSIF TG_TABLE_NAME = 'driver_drafts' THEN
        IF v_req.request_type NOT IN ('DOSSIER', 'DRIVER') OR v_primary_role <> 'DRIVER' THEN
            RAISE EXCEPTION 'driver_drafts requires DOSSIER/DRIVER request & DRIVER role (got %, %)', v_req.request_type, v_primary_role;
        END IF;

        IF v_req.request_type = 'DOSSIER' THEN
            SELECT status INTO v_sec_status FROM verification.request_sections
            WHERE request_id = NEW.request_id AND section_type = 'DRIVER_LICENSE';
            SELECT status INTO v_sec2_status FROM verification.request_sections
            WHERE request_id = NEW.request_id AND section_type = 'COMMERCIAL_GUARANTEE';

            IF (v_sec_status IN ('SUBMITTED', 'APPROVED') AND (v_sec2_status IS NULL OR v_sec2_status IN ('SUBMITTED', 'APPROVED'))) THEN
                RAISE EXCEPTION 'Cannot modify driver_drafts when all driver sections are %', v_sec_status;
            END IF;
        ELSIF v_req.status <> 'DRAFT' THEN
            RAISE EXCEPTION 'Cannot modify driver_drafts when parent request % has status %', NEW.request_id, v_req.status;
        END IF;

        NEW.driver_type := upper(btrim(NEW.driver_type));
        IF NEW.license_category IS NOT NULL THEN
            NEW.license_category := upper(btrim(NEW.license_category));
        END IF;

        SELECT driver_type INTO v_existing_driver_type
        FROM profiles.drivers
        WHERE portal_account_id = v_req.portal_account_id;

        IF FOUND AND NEW.driver_type IS DISTINCT FROM v_existing_driver_type THEN
            RAISE EXCEPTION 'Cannot change verified driver_type from % to % via license update',
                v_existing_driver_type, NEW.driver_type;
        END IF;

        IF TG_OP = 'UPDATE' AND OLD.driver_type = 'INDEPENDENT' AND NEW.driver_type = 'FLEET' THEN
            DELETE FROM documents.attachments
            WHERE request_id = NEW.request_id AND document_type = 'COMMERCIAL_GUARANTEE';
        END IF;

    ELSIF TG_TABLE_NAME = 'company_drafts' THEN
        IF v_req.request_type NOT IN ('DOSSIER', 'COMPANY') THEN
            RAISE EXCEPTION 'company_drafts requires DOSSIER/COMPANY request (got %)', v_req.request_type;
        END IF;

        IF v_req.request_type = 'DOSSIER' THEN
            SELECT status INTO v_sec_status FROM verification.request_sections
            WHERE request_id = NEW.request_id AND section_type = 'COMPANY_DOCS';
            SELECT status INTO v_sec2_status FROM verification.request_sections
            WHERE request_id = NEW.request_id AND section_type = 'TRANSPORT_LICENSE';

            IF (v_sec_status IN ('SUBMITTED', 'APPROVED') AND (v_sec2_status IS NULL OR v_sec2_status IN ('SUBMITTED', 'APPROVED'))) THEN
                RAISE EXCEPTION 'Cannot modify company_drafts when all company sections are %', v_sec_status;
            END IF;
        ELSIF v_req.status <> 'DRAFT' THEN
            RAISE EXCEPTION 'Cannot modify company_drafts when parent request % has status %', NEW.request_id, v_req.status;
        END IF;

        NEW.company_role := upper(btrim(NEW.company_role));
        IF NEW.company_role = 'BUSINESS_SHIPPER' AND v_primary_role <> 'SHIPPER' THEN
            RAISE EXCEPTION 'BUSINESS_SHIPPER company_draft requires primary_role = SHIPPER (got %)', v_primary_role;
        ELSIF NEW.company_role = 'TRANSPORT_PARTNER' AND v_primary_role <> 'PARTNER' THEN
            RAISE EXCEPTION 'TRANSPORT_PARTNER company_draft requires primary_role = PARTNER (got %)', v_primary_role;
        END IF;

        IF TG_OP = 'UPDATE' AND OLD.company_role = 'TRANSPORT_PARTNER' AND NEW.company_role = 'BUSINESS_SHIPPER' THEN
            DELETE FROM documents.attachments
            WHERE request_id = NEW.request_id AND document_type = 'TRANSPORT_LICENSE';
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

-- 10. Update verification.validate_request() for DOSSIER & section-level validation
CREATE OR REPLACE FUNCTION verification.validate_request()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_acc RECORD;
    v_has_active_shipper BOOLEAN;
    v_id_rec RECORD;
    v_drv_rec RECORD;
    v_cmp_rec RECORD;
    v_sub_date DATE;
    v_doc_count INTEGER;
    v_has_cr_pdf BOOLEAN;
    v_has_cr_imgs BOOLEAN;
    v_submitted_sections TEXT[];
    v_sec RECORD;
BEGIN
    NEW.request_type := upper(btrim(NEW.request_type));
    NEW.status       := upper(btrim(NEW.status));
    IF NEW.review_draft_notes IS NOT NULL THEN
        NEW.review_draft_notes := NULLIF(btrim(NEW.review_draft_notes), '');
    END IF;

    SELECT upa.user_id, upa.account_type, upa.verification_status, upa.account_status, u.primary_role
    INTO v_acc
    FROM identity.user_portal_accounts upa
    JOIN identity.users u ON u.id = upa.user_id
    WHERE upa.id = NEW.portal_account_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Portal account % not found', NEW.portal_account_id;
    END IF;

    IF v_acc.user_id <> NEW.user_id THEN
        RAISE EXCEPTION 'portal_account_id (%) does not belong to user_id (%)',
            NEW.portal_account_id, NEW.user_id;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.user_id IS DISTINCT FROM OLD.user_id
           OR NEW.portal_account_id IS DISTINCT FROM OLD.portal_account_id THEN
            RAISE EXCEPTION 'Immutable request fields (user_id, portal_account_id) cannot change';
        END IF;

        IF NEW.request_type IS DISTINCT FROM OLD.request_type AND NEW.request_type <> 'DOSSIER' THEN
            RAISE EXCEPTION 'Immutable request_type cannot change from % to %', OLD.request_type, NEW.request_type;
        END IF;

        IF current_setting('hamoola.allow_dossier_migration', true) <> 'true' THEN
            IF OLD.status IN ('APPROVED', 'REJECTED', 'PARTIALLY_REJECTED', 'CANCELLED') AND NEW.status IS DISTINCT FROM OLD.status THEN
                IF NEW.status NOT IN ('DRAFT', 'SUBMITTED') OR NEW.attempt_number <> OLD.attempt_number + 1 THEN
                    RAISE EXCEPTION 'Closed request (%) can only re-open into DRAFT/SUBMITTED with attempt_number = %',
                        OLD.status, OLD.attempt_number + 1;
                END IF;
            ELSE
                IF NEW.attempt_number IS DISTINCT FROM OLD.attempt_number THEN
                    RAISE EXCEPTION 'attempt_number can only increment when reopening a closed request';
                END IF;
            END IF;
        END IF;
    END IF;

    IF current_setting('hamoola.allow_dossier_migration', true) = 'true' THEN
        RETURN NEW;
    END IF;

    IF NEW.request_type = 'DOSSIER' AND NEW.status = 'SUBMITTED' THEN
        v_sub_date := (NEW.submitted_at AT TIME ZONE 'UTC')::date;

        SELECT ARRAY(
            SELECT section_type
            FROM verification.request_sections
            WHERE request_id = NEW.id AND status = 'SUBMITTED'
        ) INTO v_submitted_sections;

        IF v_submitted_sections IS NULL OR array_length(v_submitted_sections, 1) IS NULL THEN
            RAISE EXCEPTION 'DOSSIER request % requires at least one SUBMITTED section', NEW.id;
        END IF;

        -- Validate PERSONAL_ID if submitted
        IF 'PERSONAL_ID' = ANY(v_submitted_sections) THEN
            SELECT * INTO v_id_rec FROM verification.id_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_id_rec.first_name IS NULL OR v_id_rec.second_name IS NULL
               OR v_id_rec.third_name IS NULL OR v_id_rec.last_name IS NULL
               OR v_id_rec.id_document_type IS NULL OR v_id_rec.nationality_code IS NULL
               OR v_id_rec.id_number IS NULL OR length(btrim(v_id_rec.id_number)) = 0
               OR v_id_rec.id_issuing_authority IS NULL OR length(btrim(v_id_rec.id_issuing_authority)) = 0
               OR v_id_rec.id_issue_date IS NULL OR v_id_rec.id_expiry_date IS NULL
               OR v_id_rec.place_of_birth IS NULL OR length(btrim(v_id_rec.place_of_birth)) = 0
               OR v_id_rec.date_of_birth IS NULL THEN
                RAISE EXCEPTION 'PERSONAL_ID draft data on request % is incomplete for status %', NEW.id, NEW.status;
            END IF;

            IF v_id_rec.id_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'PERSONAL_ID document is expired (%) at submission date (%)', v_id_rec.id_expiry_date, v_sub_date;
            END IF;

            IF EXISTS (
                SELECT 1 FROM profiles.identities pi
                WHERE pi.nationality_code = v_id_rec.nationality_code
                  AND pi.id_number = v_id_rec.id_number
                  AND pi.user_id <> NEW.user_id
            ) THEN
                RAISE EXCEPTION 'Identity document number (%) for nationality (%) is already verified for another user',
                    v_id_rec.id_number, v_id_rec.nationality_code;
            END IF;

            SELECT COUNT(DISTINCT document_type)
            INTO v_doc_count
            FROM documents.attachments
            WHERE request_id = NEW.id
              AND document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID');

            IF v_doc_count <> 3 THEN
                RAISE EXCEPTION 'PERSONAL_ID section on request % requires all 3 documents (ID_FRONT, ID_BACK, SELFIE_WITH_ID); found %',
                    NEW.id, v_doc_count;
            END IF;
        END IF;

        -- Validate DRIVER_LICENSE if submitted
        IF 'DRIVER_LICENSE' = ANY(v_submitted_sections) THEN
            IF v_acc.primary_role <> 'DRIVER' THEN
                RAISE EXCEPTION 'Only DRIVER users can submit DRIVER_LICENSE section';
            END IF;
            SELECT * INTO v_drv_rec FROM verification.driver_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_drv_rec.driver_type IS NULL
               OR v_drv_rec.license_number IS NULL OR length(btrim(v_drv_rec.license_number)) = 0
               OR v_drv_rec.license_category IS NULL
               OR v_drv_rec.license_expiry_date IS NULL THEN
                RAISE EXCEPTION 'DRIVER_LICENSE draft data on request % is incomplete', NEW.id;
            END IF;

            IF v_drv_rec.license_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'DRIVER license is expired (%) at submission date (%)', v_drv_rec.license_expiry_date, v_sub_date;
            END IF;

            SELECT COUNT(DISTINCT document_type)
            INTO v_doc_count
            FROM documents.attachments
            WHERE request_id = NEW.id
              AND document_type IN ('LICENSE_FRONT', 'LICENSE_BACK');

            IF v_doc_count <> 2 THEN
                RAISE EXCEPTION 'DRIVER_LICENSE section on request % requires LICENSE_FRONT and LICENSE_BACK documents', NEW.id;
            END IF;
        END IF;

        -- Validate COMMERCIAL_GUARANTEE if submitted
        IF 'COMMERCIAL_GUARANTEE' = ANY(v_submitted_sections) THEN
            IF v_acc.primary_role <> 'DRIVER' THEN
                RAISE EXCEPTION 'Only DRIVER users can submit COMMERCIAL_GUARANTEE section';
            END IF;
            SELECT * INTO v_drv_rec FROM verification.driver_drafts WHERE request_id = NEW.id;
            IF NOT FOUND OR v_drv_rec.driver_type <> 'INDEPENDENT' THEN
                RAISE EXCEPTION 'COMMERCIAL_GUARANTEE section requires INDEPENDENT driver_type on request %', NEW.id;
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM documents.attachments
                WHERE request_id = NEW.id AND document_type = 'COMMERCIAL_GUARANTEE'
            ) THEN
                RAISE EXCEPTION 'COMMERCIAL_GUARANTEE section on request % requires COMMERCIAL_GUARANTEE document', NEW.id;
            END IF;
        END IF;

        -- Validate COMPANY_DOCS if submitted
        IF 'COMPANY_DOCS' = ANY(v_submitted_sections) THEN
            IF v_acc.primary_role NOT IN ('SHIPPER', 'PARTNER') THEN
                RAISE EXCEPTION 'Only SHIPPER or PARTNER users can submit COMPANY_DOCS section';
            END IF;
            IF v_acc.primary_role = 'SHIPPER' AND NOT EXISTS (
                SELECT 1 FROM profiles.shippers s
                WHERE s.portal_account_id = NEW.portal_account_id AND s.operational_status = 'ACTIVE'
            ) THEN
                RAISE EXCEPTION 'Business shipper upgrade/update requires an ACTIVE verified shipper profile first';
            END IF;

            SELECT * INTO v_cmp_rec FROM verification.company_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_cmp_rec.company_role IS NULL
               OR v_cmp_rec.enterprise_name IS NULL OR length(btrim(v_cmp_rec.enterprise_name)) = 0
               OR v_cmp_rec.commercial_registration_number IS NULL OR length(btrim(v_cmp_rec.commercial_registration_number)) = 0
               OR v_cmp_rec.cr_expiry_date IS NULL THEN
                RAISE EXCEPTION 'COMPANY_DOCS draft data on request % is incomplete', NEW.id;
            END IF;

            IF v_cmp_rec.cr_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'COMPANY commercial registration is expired (%) at submission date (%)', v_cmp_rec.cr_expiry_date, v_sub_date;
            END IF;

            SELECT
                EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = NEW.id AND document_type = 'CR_PDF'),
                (
                    EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = NEW.id AND document_type = 'CR_FRONT')
                    AND EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = NEW.id AND document_type = 'CR_BACK')
                )
            INTO v_has_cr_pdf, v_has_cr_imgs;

            IF NOT (v_has_cr_pdf OR v_has_cr_imgs) THEN
                RAISE EXCEPTION 'COMPANY_DOCS section on request % requires either CR_PDF or both CR_FRONT and CR_BACK documents', NEW.id;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM documents.attachments
                WHERE request_id = NEW.id AND document_type = 'TAX_CARD'
            ) THEN
                RAISE EXCEPTION 'COMPANY_DOCS section on request % requires TAX_CARD document', NEW.id;
            END IF;
        END IF;

        -- Validate TRANSPORT_LICENSE if submitted
        IF 'TRANSPORT_LICENSE' = ANY(v_submitted_sections) THEN
            IF v_acc.primary_role <> 'PARTNER' THEN
                RAISE EXCEPTION 'Only PARTNER users can submit TRANSPORT_LICENSE section';
            END IF;
            SELECT * INTO v_cmp_rec FROM verification.company_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_cmp_rec.company_role <> 'TRANSPORT_PARTNER'
               OR v_cmp_rec.transport_license_number IS NULL OR length(btrim(v_cmp_rec.transport_license_number)) = 0
               OR v_cmp_rec.transport_license_expiry_date IS NULL THEN
                RAISE EXCEPTION 'TRANSPORT_LICENSE draft data on request % is incomplete', NEW.id;
            END IF;
            IF v_cmp_rec.transport_license_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'Transport license is expired (%) at submission date (%)',
                    v_cmp_rec.transport_license_expiry_date, v_sub_date;
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM documents.attachments
                WHERE request_id = NEW.id AND document_type = 'TRANSPORT_LICENSE'
            ) THEN
                RAISE EXCEPTION 'TRANSPORT_LICENSE section on request % requires TRANSPORT_LICENSE document', NEW.id;
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

-- 6. Migrate existing multi-row requests into single DOSSIER per portal_account_id
DO $$
DECLARE
    v_acc RECORD;
    v_canon_id UUID;
    v_sib_ids UUID[];
    v_id_req RECORD;
    v_drv_req RECORD;
    v_drv_draft RECORD;
    v_cmp_req RECORD;
    v_cmp_draft RECORD;
    v_has_submitted BOOLEAN;
    v_has_approved BOOLEAN;
    v_has_rejected BOOLEAN;
    v_has_draft BOOLEAN;
    v_new_status VARCHAR(20);
    v_sub_at TIMESTAMPTZ;
    v_rev_at TIMESTAMPTZ;
    v_rev_staff UUID;
    v_rej_reason TEXT;
    v_max_attempt SMALLINT;
BEGIN
    PERFORM set_config('hamoola.allow_dossier_migration', 'true', true);
    PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);

    FOR v_acc IN
        SELECT DISTINCT portal_account_id, user_id
        FROM verification.requests
    LOOP
        -- Pick canonical row for this portal_account_id
        SELECT r.id INTO v_canon_id
        FROM verification.requests r
        WHERE r.portal_account_id = v_acc.portal_account_id
        ORDER BY
            CASE r.status
                WHEN 'SUBMITTED' THEN 1
                WHEN 'DRAFT' THEN 2
                WHEN 'PARTIALLY_REJECTED' THEN 3
                WHEN 'REJECTED' THEN 4
                WHEN 'APPROVED' THEN 5
                ELSE 6
            END,
            CASE r.request_type
                WHEN 'DOSSIER' THEN 1
                WHEN 'PERSONAL_ID' THEN 2
                ELSE 3
            END,
            r.created_at DESC,
            r.id DESC
        LIMIT 1;

        SELECT ARRAY(
            SELECT r.id
            FROM verification.requests r
            WHERE r.portal_account_id = v_acc.portal_account_id
              AND r.id <> v_canon_id
        ) INTO v_sib_ids;

        SELECT COALESCE(MAX(attempt_number), 1)::smallint
        INTO v_max_attempt
        FROM verification.requests
        WHERE portal_account_id = v_acc.portal_account_id;

        -- Seed request_sections from legacy request rows if not yet seeded
        SELECT * INTO v_id_req
        FROM verification.requests
        WHERE portal_account_id = v_acc.portal_account_id AND request_type = 'PERSONAL_ID'
        ORDER BY CASE status WHEN 'SUBMITTED' THEN 1 WHEN 'DRAFT' THEN 2 WHEN 'REJECTED' THEN 3 WHEN 'APPROVED' THEN 4 ELSE 5 END, created_at DESC
        LIMIT 1;

        IF FOUND THEN
            INSERT INTO verification.request_sections (request_id, section_type, status, rejection_reason, submitted_at, reviewed_by_staff_id, reviewed_at, created_at, updated_at)
            VALUES (
                v_canon_id,
                'PERSONAL_ID',
                CASE WHEN v_id_req.status = 'CANCELLED' THEN 'NOT_SUBMITTED' ELSE v_id_req.status END,
                CASE WHEN v_id_req.status = 'REJECTED' THEN v_id_req.rejection_reason ELSE NULL END,
                v_id_req.submitted_at,
                CASE WHEN v_id_req.status IN ('APPROVED', 'REJECTED') THEN v_id_req.reviewed_by_staff_id ELSE NULL END,
                CASE WHEN v_id_req.status IN ('APPROVED', 'REJECTED') THEN v_id_req.reviewed_at ELSE NULL END,
                v_id_req.created_at,
                v_id_req.updated_at
            )
            ON CONFLICT (request_id, section_type) DO NOTHING;
        END IF;

        SELECT * INTO v_drv_req
        FROM verification.requests
        WHERE portal_account_id = v_acc.portal_account_id AND request_type = 'DRIVER'
        ORDER BY CASE status WHEN 'SUBMITTED' THEN 1 WHEN 'DRAFT' THEN 2 WHEN 'REJECTED' THEN 3 WHEN 'APPROVED' THEN 4 ELSE 5 END, created_at DESC
        LIMIT 1;

        IF FOUND THEN
            SELECT * INTO v_drv_draft FROM verification.driver_drafts WHERE request_id = v_drv_req.id;
            INSERT INTO verification.request_sections (request_id, section_type, status, rejection_reason, submitted_at, reviewed_by_staff_id, reviewed_at, created_at, updated_at)
            VALUES (
                v_canon_id,
                'DRIVER_LICENSE',
                CASE WHEN v_drv_req.status = 'CANCELLED' THEN 'NOT_SUBMITTED' ELSE v_drv_req.status END,
                CASE WHEN v_drv_req.status = 'REJECTED' THEN v_drv_req.rejection_reason ELSE NULL END,
                v_drv_req.submitted_at,
                CASE WHEN v_drv_req.status IN ('APPROVED', 'REJECTED') THEN v_drv_req.reviewed_by_staff_id ELSE NULL END,
                CASE WHEN v_drv_req.status IN ('APPROVED', 'REJECTED') THEN v_drv_req.reviewed_at ELSE NULL END,
                v_drv_req.created_at,
                v_drv_req.updated_at
            )
            ON CONFLICT (request_id, section_type) DO NOTHING;

            IF v_drv_draft.driver_type = 'INDEPENDENT' THEN
                INSERT INTO verification.request_sections (request_id, section_type, status, rejection_reason, submitted_at, reviewed_by_staff_id, reviewed_at, created_at, updated_at)
                VALUES (
                    v_canon_id,
                    'COMMERCIAL_GUARANTEE',
                    CASE WHEN v_drv_req.status = 'CANCELLED' THEN 'NOT_SUBMITTED' ELSE v_drv_req.status END,
                    CASE WHEN v_drv_req.status = 'REJECTED' THEN v_drv_req.rejection_reason ELSE NULL END,
                    v_drv_req.submitted_at,
                    CASE WHEN v_drv_req.status IN ('APPROVED', 'REJECTED') THEN v_drv_req.reviewed_by_staff_id ELSE NULL END,
                    CASE WHEN v_drv_req.status IN ('APPROVED', 'REJECTED') THEN v_drv_req.reviewed_at ELSE NULL END,
                    v_drv_req.created_at,
                    v_drv_req.updated_at
                )
                ON CONFLICT (request_id, section_type) DO NOTHING;
            END IF;
        END IF;

        SELECT * INTO v_cmp_req
        FROM verification.requests
        WHERE portal_account_id = v_acc.portal_account_id AND request_type = 'COMPANY'
        ORDER BY CASE status WHEN 'SUBMITTED' THEN 1 WHEN 'DRAFT' THEN 2 WHEN 'REJECTED' THEN 3 WHEN 'APPROVED' THEN 4 ELSE 5 END, created_at DESC
        LIMIT 1;

        IF FOUND THEN
            SELECT * INTO v_cmp_draft FROM verification.company_drafts WHERE request_id = v_cmp_req.id;
            INSERT INTO verification.request_sections (request_id, section_type, status, rejection_reason, submitted_at, reviewed_by_staff_id, reviewed_at, created_at, updated_at)
            VALUES (
                v_canon_id,
                'COMPANY_DOCS',
                CASE WHEN v_cmp_req.status = 'CANCELLED' THEN 'NOT_SUBMITTED' ELSE v_cmp_req.status END,
                CASE WHEN v_cmp_req.status = 'REJECTED' THEN v_cmp_req.rejection_reason ELSE NULL END,
                v_cmp_req.submitted_at,
                CASE WHEN v_cmp_req.status IN ('APPROVED', 'REJECTED') THEN v_cmp_req.reviewed_by_staff_id ELSE NULL END,
                CASE WHEN v_cmp_req.status IN ('APPROVED', 'REJECTED') THEN v_cmp_req.reviewed_at ELSE NULL END,
                v_cmp_req.created_at,
                v_cmp_req.updated_at
            )
            ON CONFLICT (request_id, section_type) DO NOTHING;

            IF v_cmp_draft.company_role = 'TRANSPORT_PARTNER' THEN
                INSERT INTO verification.request_sections (request_id, section_type, status, rejection_reason, submitted_at, reviewed_by_staff_id, reviewed_at, created_at, updated_at)
                VALUES (
                    v_canon_id,
                    'TRANSPORT_LICENSE',
                    CASE WHEN v_cmp_req.status = 'CANCELLED' THEN 'NOT_SUBMITTED' ELSE v_cmp_req.status END,
                    CASE WHEN v_cmp_req.status = 'REJECTED' THEN v_cmp_req.rejection_reason ELSE NULL END,
                    v_cmp_req.submitted_at,
                    CASE WHEN v_cmp_req.status IN ('APPROVED', 'REJECTED') THEN v_cmp_req.reviewed_by_staff_id ELSE NULL END,
                    CASE WHEN v_cmp_req.status IN ('APPROVED', 'REJECTED') THEN v_cmp_req.reviewed_at ELSE NULL END,
                    v_cmp_req.created_at,
                    v_cmp_req.updated_at
                )
                ON CONFLICT (request_id, section_type) DO NOTHING;
            END IF;
        END IF;

        -- Move drafts, attachments, approved_attachments, restrictions to canonical request_id
        IF array_length(v_sib_ids, 1) IS NOT NULL THEN
            INSERT INTO verification.id_drafts (request_id, first_name, second_name, third_name, last_name, id_document_type, nationality_code, id_number, id_issuing_authority, id_issue_date, id_expiry_date, place_of_birth, date_of_birth, created_at, updated_at)
            SELECT v_canon_id, first_name, second_name, third_name, last_name, id_document_type, nationality_code, id_number, id_issuing_authority, id_issue_date, id_expiry_date, place_of_birth, date_of_birth, created_at, updated_at
            FROM verification.id_drafts
            WHERE request_id = ANY(v_sib_ids)
            ORDER BY updated_at DESC
            LIMIT 1
            ON CONFLICT (request_id) DO NOTHING;

            INSERT INTO verification.driver_drafts (request_id, driver_type, license_number, license_category, license_expiry_date, created_at, updated_at)
            SELECT v_canon_id, driver_type, license_number, license_category, license_expiry_date, created_at, updated_at
            FROM verification.driver_drafts
            WHERE request_id = ANY(v_sib_ids)
            ORDER BY updated_at DESC
            LIMIT 1
            ON CONFLICT (request_id) DO NOTHING;

            INSERT INTO verification.company_drafts (request_id, company_role, enterprise_name, commercial_registration_number, cr_expiry_date, transport_license_number, transport_license_expiry_date, created_at, updated_at)
            SELECT v_canon_id, company_role, enterprise_name, commercial_registration_number, cr_expiry_date, transport_license_number, transport_license_expiry_date, created_at, updated_at
            FROM verification.company_drafts
            WHERE request_id = ANY(v_sib_ids)
            ORDER BY updated_at DESC
            LIMIT 1
            ON CONFLICT (request_id) DO NOTHING;

            -- Move attachments cleanly using temp-disable of trigger or direct update where no conflict
            INSERT INTO documents.attachments (id, request_id, document_type, section_type, file_storage_key, mime_type, file_size_bytes, created_at, updated_at)
            SELECT gen_random_uuid(), v_canon_id, a.document_type, documents.section_for_document_type(a.document_type), a.file_storage_key || '_mig_' || a.id::text, a.mime_type, a.file_size_bytes, a.created_at, a.updated_at
            FROM documents.attachments a
            WHERE a.request_id = ANY(v_sib_ids)
              AND NOT EXISTS (
                  SELECT 1 FROM documents.attachments c
                  WHERE c.request_id = v_canon_id AND c.document_type = a.document_type
              )
            ON CONFLICT DO NOTHING;

            -- Re-point storage keys cleanly after deleting old sibling attachments
            UPDATE documents.approved_attachments
            SET source_request_id = v_canon_id
            WHERE source_request_id = ANY(v_sib_ids);

            DELETE FROM verification.staff_queue_restrictions
            WHERE request_id = ANY(v_sib_ids);

            DELETE FROM documents.attachments WHERE request_id = ANY(v_sib_ids);

            UPDATE documents.attachments
            SET file_storage_key = regexp_replace(file_storage_key, '_mig_[0-9a-f-]+$', '')
            WHERE request_id = v_canon_id AND file_storage_key ~ '_mig_[0-9a-f-]+$';

            DELETE FROM verification.requests WHERE id = ANY(v_sib_ids);
        END IF;

        -- Recompute canonical dossier status from request_sections
        SELECT
            EXISTS (SELECT 1 FROM verification.request_sections WHERE request_id = v_canon_id AND status = 'SUBMITTED'),
            EXISTS (SELECT 1 FROM verification.request_sections WHERE request_id = v_canon_id AND status = 'APPROVED'),
            EXISTS (SELECT 1 FROM verification.request_sections WHERE request_id = v_canon_id AND status = 'REJECTED'),
            EXISTS (SELECT 1 FROM verification.request_sections WHERE request_id = v_canon_id AND status = 'DRAFT'),
            MAX(submitted_at),
            MAX(reviewed_at),
            (ARRAY_AGG(reviewed_by_staff_id ORDER BY reviewed_at DESC NULLS LAST))[1],
            string_agg(DISTINCT rejection_reason, ' | ') FILTER (WHERE status = 'REJECTED' AND rejection_reason IS NOT NULL)
        INTO v_has_submitted, v_has_approved, v_has_rejected, v_has_draft, v_sub_at, v_rev_at, v_rev_staff, v_rej_reason
        FROM verification.request_sections
        WHERE request_id = v_canon_id;

        IF v_has_submitted THEN
            v_new_status := 'SUBMITTED';
            v_rev_at := NULL;
            v_rev_staff := NULL;
            v_rej_reason := NULL;
            v_sub_at := COALESCE(v_sub_at, NOW());
        ELSIF v_has_approved AND v_has_rejected THEN
            v_new_status := 'PARTIALLY_REJECTED';
            v_sub_at := COALESCE(v_sub_at, v_rev_at, NOW());
        ELSIF v_has_rejected THEN
            v_new_status := 'REJECTED';
            v_sub_at := COALESCE(v_sub_at, v_rev_at, NOW());
        ELSIF v_has_approved THEN
            v_new_status := 'APPROVED';
            v_rej_reason := NULL;
            v_sub_at := COALESCE(v_sub_at, v_rev_at, NOW());
        ELSE
            v_new_status := 'DRAFT';
            v_sub_at := NULL;
            v_rev_at := NULL;
            v_rev_staff := NULL;
            v_rej_reason := NULL;
        END IF;

        -- Temporarily bypass validate_request strict check via session GUC during migration
        UPDATE verification.requests
        SET request_type = 'DOSSIER',
            submission_group_id = NULL,
            attempt_number = GREATEST(attempt_number, v_max_attempt),
            status = v_new_status,
            submitted_at = v_sub_at,
            reviewed_at = v_rev_at,
            reviewed_by_staff_id = v_rev_staff,
            rejection_reason = v_rej_reason,
            assigned_staff_id = CASE WHEN v_new_status = 'SUBMITTED' THEN assigned_staff_id ELSE NULL END,
            assigned_at = CASE WHEN v_new_status = 'SUBMITTED' THEN assigned_at ELSE NULL END,
            assignment_expires_at = CASE WHEN v_new_status = 'SUBMITTED' THEN assignment_expires_at ELSE NULL END
        WHERE id = v_canon_id;
    END LOOP;
END $$;

RESET hamoola.allow_dossier_migration;
RESET hamoola.allow_attachment_cleanup;

-- 7. Replace old active unique indexes with single DOSSIER unique index per portal_account_id
DROP INDEX IF EXISTS verification.uq_requests_one_active_company_per_account;
DROP INDEX IF EXISTS verification.uq_requests_one_active_driver_per_account;
DROP INDEX IF EXISTS verification.uq_requests_one_active_personal_id_per_user;

CREATE UNIQUE INDEX IF NOT EXISTS uq_requests_one_dossier_per_account
    ON verification.requests (portal_account_id)
    WHERE (request_type::text = 'DOSSIER'::text);

-- 11. Section-level reopen helper: verification.begin_section_update
CREATE OR REPLACE FUNCTION verification.begin_section_update(
    p_request_id uuid,
    p_user_id uuid,
    p_section_type character varying
)
RETURNS verification.requests
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_clean_section VARCHAR(30) := upper(btrim(p_section_type));
    v_has_other_submitted BOOLEAN;
BEGIN
    IF v_clean_section NOT IN ('PERSONAL_ID', 'DRIVER_LICENSE', 'COMMERCIAL_GUARANTEE', 'COMPANY_DOCS', 'TRANSPORT_LICENSE') THEN
        RAISE EXCEPTION 'Invalid section_type %', p_section_type;
    END IF;

    SELECT * INTO v_req
    FROM verification.requests r
    WHERE r.id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verification request % not found', p_request_id;
    END IF;

    IF v_req.user_id <> p_user_id THEN
        RAISE EXCEPTION 'Request % does not belong to user %', p_request_id, p_user_id;
    END IF;

    IF v_req.status = 'SUBMITTED'
       AND v_req.assigned_staff_id IS NOT NULL
       AND v_req.assignment_expires_at IS NOT NULL
       AND v_req.assignment_expires_at > NOW() THEN
        RAISE EXCEPTION 'VERIFICATION_LOCKED_FOR_REVIEW: Request % is currently under active staff review and cannot be edited', p_request_id;
    END IF;

    INSERT INTO verification.request_sections (request_id, section_type, status)
    VALUES (p_request_id, v_clean_section, 'DRAFT')
    ON CONFLICT (request_id, section_type)
    DO UPDATE SET
        status = 'DRAFT',
        rejection_reason = NULL,
        submitted_at = NULL,
        reviewed_by_staff_id = NULL,
        reviewed_at = NULL;

    SELECT EXISTS (
        SELECT 1 FROM verification.request_sections
        WHERE request_id = p_request_id
          AND section_type <> v_clean_section
          AND status = 'SUBMITTED'
    ) INTO v_has_other_submitted;

    IF v_req.status = 'DRAFT' THEN
        RETURN v_req;
    END IF;

    IF v_req.status = 'SUBMITTED' THEN
        IF v_has_other_submitted THEN
            RETURN v_req;
        END IF;

        UPDATE verification.requests
        SET status = 'DRAFT',
            submitted_at = NULL,
            assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = v_req.assignment_version + 1,
            review_draft_data = NULL
        WHERE id = p_request_id
        RETURNING * INTO v_req;

        RETURN v_req;
    END IF;

    IF v_req.status NOT IN ('REJECTED', 'PARTIALLY_REJECTED', 'APPROVED', 'CANCELLED') THEN
        RAISE EXCEPTION 'Cannot begin section update on request % with status %', p_request_id, v_req.status;
    END IF;

    UPDATE verification.requests
    SET status = 'DRAFT',
        attempt_number = v_req.attempt_number + 1,
        submitted_at = NULL,
        reviewed_by_staff_id = NULL,
        reviewed_at = NULL,
        rejection_reason = NULL,
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.begin_request_update(p_request_id uuid, p_user_id uuid)
RETURNS verification.requests
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
BEGIN
    SELECT * INTO v_req
    FROM verification.requests r
    WHERE r.id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verification request % not found', p_request_id;
    END IF;

    IF v_req.user_id <> p_user_id THEN
        RAISE EXCEPTION 'Request % does not belong to user %', p_request_id, p_user_id;
    END IF;

    IF v_req.status = 'DRAFT' THEN
        RETURN v_req;
    END IF;

    IF v_req.status = 'SUBMITTED' THEN
        IF v_req.assigned_staff_id IS NOT NULL
           AND v_req.assignment_expires_at IS NOT NULL
           AND v_req.assignment_expires_at > NOW() THEN
            RAISE EXCEPTION 'VERIFICATION_LOCKED_FOR_REVIEW: Request % is currently under active staff review and cannot be edited', p_request_id;
        END IF;

        UPDATE verification.requests
        SET status = 'DRAFT',
            submitted_at = NULL,
            assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = v_req.assignment_version + 1,
            review_draft_data = NULL
        WHERE id = p_request_id
        RETURNING * INTO v_req;

        RETURN v_req;
    END IF;

    IF v_req.status NOT IN ('REJECTED', 'PARTIALLY_REJECTED', 'APPROVED', 'CANCELLED') THEN
        RAISE EXCEPTION 'Cannot begin update on request % with status %', p_request_id, v_req.status;
    END IF;

    UPDATE verification.requests
    SET status = 'DRAFT',
        attempt_number = v_req.attempt_number + 1,
        submitted_at = NULL,
        reviewed_by_staff_id = NULL,
        reviewed_at = NULL,
        rejection_reason = NULL,
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$function$;

-- 12. Atomic Dossier Decision Function: verification.decide_dossier
CREATE OR REPLACE FUNCTION verification.decide_dossier(
    p_request_id uuid,
    p_staff_id uuid,
    p_section_decisions jsonb,
    p_verified_data jsonb DEFAULT NULL::jsonb,
    p_expected_assignment_version integer DEFAULT NULL::integer
)
RETURNS TABLE(
    request_id uuid,
    dossier_status character varying,
    account_verification_status character varying,
    identity_id uuid,
    company_id uuid,
    shipper_id uuid,
    driver_id uuid,
    partner_id uuid
)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc RECORD;
    v_now TIMESTAMPTZ := NOW();
    v_now_utc_date DATE := (NOW() AT TIME ZONE 'UTC')::date;
    v_verified_input JSONB := COALESCE(p_verified_data, '{}'::jsonb);

    v_sec RECORD;
    v_dec RECORD;
    v_decision TEXT;
    v_reason TEXT;
    v_submitted_count INTEGER := 0;
    v_decided_count INTEGER := 0;

    v_id_draft verification.id_drafts%ROWTYPE;
    v_drv_draft verification.driver_drafts%ROWTYPE;
    v_cmp_draft verification.company_drafts%ROWTYPE;

    v_identity_id UUID;
    v_company_id UUID;
    v_shipper_id UUID;
    v_driver_id UUID;
    v_partner_id UUID;
    v_company_code VARCHAR(20);

    v_pid_status VARCHAR(20);
    v_drv_lic_status VARCHAR(20);
    v_cg_status VARCHAR(20);
    v_cmp_docs_status VARCHAR(20);
    v_tp_lic_status VARCHAR(20);

    v_has_approved BOOLEAN := FALSE;
    v_has_rejected BOOLEAN := FALSE;
    v_dossier_status VARCHAR(20);
    v_acc_verif_status VARCHAR(25);
    v_summary_reason TEXT;
    v_all_required_approved BOOLEAN := FALSE;
    v_pid_approved_now BOOLEAN := FALSE;
    v_drv_approved_now BOOLEAN := FALSE;
    v_cmp_approved_now BOOLEAN := FALSE;
BEGIN
    IF p_section_decisions IS NULL OR jsonb_typeof(p_section_decisions) <> 'array' OR jsonb_array_length(p_section_decisions) = 0 THEN
        RAISE EXCEPTION 'p_section_decisions must be a non-empty JSON array';
    END IF;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verification request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'Verification request % must be in SUBMITTED status to decide (current: %)',
            p_request_id, v_req.status;
    END IF;

    IF v_req.assigned_staff_id IS NOT NULL
       AND v_req.assigned_staff_id <> p_staff_id
       AND v_req.assignment_expires_at > v_now THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_CONFLICT: Verification request % is currently assigned to another officer', p_request_id;
    END IF;

    IF p_expected_assignment_version IS NOT NULL THEN
        IF v_req.assigned_staff_id IS DISTINCT FROM p_staff_id
           OR v_req.assignment_expires_at IS NULL
           OR v_req.assignment_expires_at <= v_now
           OR v_req.assignment_version <> p_expected_assignment_version THEN
            RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Verification request % assignment is no longer active or version mismatch', p_request_id;
        END IF;
    END IF;

    IF NOT staff.staff_has_permission(p_staff_id, 'verification.manage') THEN
        RAISE EXCEPTION 'Staff member % lacks verification.manage permission for request %',
            p_staff_id, p_request_id;
    END IF;

    SELECT upa.id, upa.user_id, upa.account_type, upa.verification_status, u.primary_role
    INTO v_acc
    FROM identity.user_portal_accounts upa
    JOIN identity.users u ON u.id = upa.user_id
    WHERE upa.id = v_req.portal_account_id
    FOR UPDATE OF upa;

    -- Validate that every SUBMITTED section receives a valid decision
    FOR v_sec IN
        SELECT * FROM verification.request_sections
        WHERE request_id = p_request_id AND status = 'SUBMITTED'
        FOR UPDATE
    LOOP
        v_submitted_count := v_submitted_count + 1;
        SELECT
            upper(btrim(elem->>'decision')) AS decision,
            NULLIF(btrim(elem->>'rejectionReason'), '') AS rejection_reason
        INTO v_dec
        FROM jsonb_array_elements(p_section_decisions) elem
        WHERE upper(btrim(elem->>'sectionType')) = v_sec.section_type
        LIMIT 1;

        IF NOT FOUND OR v_dec.decision NOT IN ('APPROVE', 'REJECT') THEN
            RAISE EXCEPTION 'Missing or invalid decision for SUBMITTED section % on request %',
                v_sec.section_type, p_request_id;
        END IF;

        IF v_dec.decision = 'REJECT' AND v_dec.rejection_reason IS NULL THEN
            RAISE EXCEPTION 'Rejection reason is required when rejecting section %', v_sec.section_type;
        END IF;

        v_decided_count := v_decided_count + 1;

        UPDATE verification.request_sections
        SET status = CASE WHEN v_dec.decision = 'APPROVE' THEN 'APPROVED' ELSE 'REJECTED' END,
            rejection_reason = CASE WHEN v_dec.decision = 'REJECT' THEN v_dec.rejection_reason ELSE NULL END,
            reviewed_by_staff_id = p_staff_id,
            reviewed_at = v_now
        WHERE id = v_sec.id;
    END LOOP;

    IF v_submitted_count = 0 THEN
        RAISE EXCEPTION 'No SUBMITTED sections found on request %', p_request_id;
    END IF;

    -- Load updated section statuses & whether each group was approved in THIS decision
    SELECT status INTO v_pid_status FROM verification.request_sections WHERE request_id = p_request_id AND section_type = 'PERSONAL_ID';
    SELECT status INTO v_drv_lic_status FROM verification.request_sections WHERE request_id = p_request_id AND section_type = 'DRIVER_LICENSE';
    SELECT status INTO v_cg_status FROM verification.request_sections WHERE request_id = p_request_id AND section_type = 'COMMERCIAL_GUARANTEE';
    SELECT status INTO v_cmp_docs_status FROM verification.request_sections WHERE request_id = p_request_id AND section_type = 'COMPANY_DOCS';
    SELECT status INTO v_tp_lic_status FROM verification.request_sections WHERE request_id = p_request_id AND section_type = 'TRANSPORT_LICENSE';

    v_pid_approved_now := EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_section_decisions) elem
        WHERE upper(btrim(elem->>'sectionType')) = 'PERSONAL_ID'
          AND upper(btrim(elem->>'decision')) = 'APPROVE'
    );
    v_drv_approved_now := EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_section_decisions) elem
        WHERE upper(btrim(elem->>'sectionType')) IN ('DRIVER_LICENSE', 'COMMERCIAL_GUARANTEE')
          AND upper(btrim(elem->>'decision')) = 'APPROVE'
    );
    v_cmp_approved_now := EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_section_decisions) elem
        WHERE upper(btrim(elem->>'sectionType')) IN ('COMPANY_DOCS', 'TRANSPORT_LICENSE')
          AND upper(btrim(elem->>'decision')) = 'APPROVE'
    );

    -- 1. Activate PERSONAL_ID if APPROVED (only mutate/archive when newly approved in this call)
    SELECT pi.id INTO v_identity_id FROM profiles.identities pi WHERE pi.user_id = v_req.user_id;
    IF v_pid_status = 'APPROVED' AND (v_pid_approved_now OR v_identity_id IS NULL) THEN
        SELECT * INTO v_id_draft FROM verification.id_drafts WHERE request_id = p_request_id;
        IF FOUND THEN
            IF v_identity_id IS NULL THEN
                INSERT INTO profiles.identities (
                    user_id, source_request_id,
                    first_name, second_name, third_name, last_name,
                    id_document_type, nationality_code, id_number, id_issuing_authority,
                    id_issue_date, id_expiry_date, place_of_birth, date_of_birth,
                    approved_by_staff_id, approved_at
                ) VALUES (
                    v_req.user_id, p_request_id,
                    COALESCE(NULLIF(btrim(v_verified_input->>'first_name'), ''), v_id_draft.first_name),
                    COALESCE(NULLIF(btrim(v_verified_input->>'second_name'), ''), v_id_draft.second_name),
                    COALESCE(NULLIF(btrim(v_verified_input->>'third_name'), ''), v_id_draft.third_name),
                    COALESCE(NULLIF(btrim(v_verified_input->>'last_name'), ''), v_id_draft.last_name),
                    COALESCE(NULLIF(upper(btrim(v_verified_input->>'id_document_type')), ''), v_id_draft.id_document_type),
                    COALESCE(NULLIF(upper(btrim(v_verified_input->>'nationality_code')), ''), v_id_draft.nationality_code),
                    COALESCE(NULLIF(btrim(v_verified_input->>'id_number'), ''), v_id_draft.id_number),
                    COALESCE(NULLIF(btrim(v_verified_input->>'id_issuing_authority'), ''), v_id_draft.id_issuing_authority),
                    COALESCE((v_verified_input->>'id_issue_date')::date, v_id_draft.id_issue_date),
                    COALESCE((v_verified_input->>'id_expiry_date')::date, v_id_draft.id_expiry_date),
                    COALESCE(NULLIF(btrim(v_verified_input->>'place_of_birth'), ''), v_id_draft.place_of_birth),
                    COALESCE((v_verified_input->>'date_of_birth')::date, v_id_draft.date_of_birth),
                    p_staff_id, v_now
                )
                RETURNING id INTO v_identity_id;
            ELSE
                UPDATE profiles.identities
                SET source_request_id = p_request_id,
                    first_name = COALESCE(NULLIF(btrim(v_verified_input->>'first_name'), ''), v_id_draft.first_name),
                    second_name = COALESCE(NULLIF(btrim(v_verified_input->>'second_name'), ''), v_id_draft.second_name),
                    third_name = COALESCE(NULLIF(btrim(v_verified_input->>'third_name'), ''), v_id_draft.third_name),
                    last_name = COALESCE(NULLIF(btrim(v_verified_input->>'last_name'), ''), v_id_draft.last_name),
                    id_document_type = COALESCE(NULLIF(upper(btrim(v_verified_input->>'id_document_type')), ''), v_id_draft.id_document_type),
                    nationality_code = COALESCE(NULLIF(upper(btrim(v_verified_input->>'nationality_code')), ''), v_id_draft.nationality_code),
                    id_number = COALESCE(NULLIF(btrim(v_verified_input->>'id_number'), ''), v_id_draft.id_number),
                    id_issuing_authority = COALESCE(NULLIF(btrim(v_verified_input->>'id_issuing_authority'), ''), v_id_draft.id_issuing_authority),
                    id_issue_date = COALESCE((v_verified_input->>'id_issue_date')::date, v_id_draft.id_issue_date),
                    id_expiry_date = COALESCE((v_verified_input->>'id_expiry_date')::date, v_id_draft.id_expiry_date),
                    place_of_birth = COALESCE(NULLIF(btrim(v_verified_input->>'place_of_birth'), ''), v_id_draft.place_of_birth),
                    date_of_birth = COALESCE((v_verified_input->>'date_of_birth')::date, v_id_draft.date_of_birth),
                    operational_status = 'ACTIVE',
                    status_reason = NULL,
                    approved_by_staff_id = p_staff_id,
                    approved_at = v_now
                WHERE id = v_identity_id;
            END IF;

            -- Archive PERSONAL_ID attachments if present in documents.attachments
            IF EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = p_request_id AND document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID')) THEN
                UPDATE documents.approved_attachments aa
                SET is_current = FALSE, superseded_at = v_now, updated_at = v_now
                WHERE aa.entity_type = 'PERSONAL_ID'
                  AND aa.owner_id = v_identity_id
                  AND aa.is_current = TRUE
                  AND aa.document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID');

                INSERT INTO documents.approved_attachments (
                    id, entity_type, owner_id, user_id, portal_account_id, source_request_id,
                    document_type, file_storage_key, mime_type, file_size_bytes,
                    expiry_date, is_current, superseded_at,
                    approved_by_staff_id, approved_at, created_at, updated_at
                )
                SELECT
                    a.id, 'PERSONAL_ID', v_identity_id, v_req.user_id, v_req.portal_account_id, p_request_id,
                    a.document_type, a.file_storage_key, a.mime_type, a.file_size_bytes,
                    v_id_draft.id_expiry_date, TRUE, NULL,
                    p_staff_id, v_now, v_now, v_now
                FROM documents.attachments a
                WHERE a.request_id = p_request_id
                  AND a.document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID');

                PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);
                DELETE FROM documents.attachments
                WHERE request_id = p_request_id
                  AND document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID');
            END IF;

            IF v_acc.primary_role = 'SHIPPER' THEN
                SELECT s.id INTO v_shipper_id FROM profiles.shippers s WHERE s.portal_account_id = v_req.portal_account_id;
                IF NOT FOUND THEN
                    INSERT INTO profiles.shippers (
                        portal_account_id, shipper_type, personal_identity_id, commercial_entity_id,
                        source_request_id, approved_by_staff_id, approved_at
                    ) VALUES (
                        v_req.portal_account_id, 'INDIVIDUAL', v_identity_id, NULL,
                        p_request_id, p_staff_id, v_now
                    )
                    RETURNING id INTO v_shipper_id;
                END IF;
            END IF;
        END IF;
    END IF;

    -- 2. Activate DRIVER if all required driver sections + PERSONAL_ID are APPROVED
    IF v_acc.primary_role = 'DRIVER' AND v_pid_status = 'APPROVED' AND v_drv_lic_status = 'APPROVED' THEN
        SELECT * INTO v_drv_draft FROM verification.driver_drafts WHERE request_id = p_request_id;
        SELECT d.id INTO v_driver_id FROM profiles.drivers d WHERE d.portal_account_id = v_req.portal_account_id;
        IF FOUND AND (v_drv_draft.driver_type <> 'INDEPENDENT' OR v_cg_status = 'APPROVED') AND (v_drv_approved_now OR v_driver_id IS NULL) THEN
            IF NOT FOUND THEN
                INSERT INTO profiles.drivers (
                    portal_account_id, personal_identity_id, source_request_id,
                    driver_type, license_number, license_category, license_expiry_date,
                    approved_by_staff_id, approved_at
                ) VALUES (
                    v_req.portal_account_id, v_identity_id, p_request_id,
                    v_drv_draft.driver_type,
                    COALESCE(NULLIF(btrim(v_verified_input->>'license_number'), ''), v_drv_draft.license_number),
                    COALESCE(NULLIF(upper(btrim(v_verified_input->>'license_category')), ''), v_drv_draft.license_category),
                    COALESCE((v_verified_input->>'license_expiry_date')::date, v_drv_draft.license_expiry_date),
                    p_staff_id, v_now
                )
                RETURNING id INTO v_driver_id;
            ELSE
                UPDATE profiles.drivers
                SET license_number = COALESCE(NULLIF(btrim(v_verified_input->>'license_number'), ''), v_drv_draft.license_number),
                    license_category = COALESCE(NULLIF(upper(btrim(v_verified_input->>'license_category')), ''), v_drv_draft.license_category),
                    license_expiry_date = COALESCE((v_verified_input->>'license_expiry_date')::date, v_drv_draft.license_expiry_date),
                    operational_status = 'ACTIVE',
                    status_reason = NULL,
                    approved_by_staff_id = p_staff_id,
                    approved_at = v_now
                WHERE id = v_driver_id;
            END IF;

            IF EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = p_request_id AND document_type IN ('LICENSE_FRONT', 'LICENSE_BACK', 'COMMERCIAL_GUARANTEE')) THEN
                UPDATE documents.approved_attachments aa
                SET is_current = FALSE, superseded_at = v_now, updated_at = v_now
                WHERE aa.entity_type = 'DRIVER'
                  AND aa.owner_id = v_driver_id
                  AND aa.is_current = TRUE
                  AND aa.document_type IN (
                      SELECT a.document_type FROM documents.attachments a
                      WHERE a.request_id = p_request_id
                        AND a.document_type IN ('LICENSE_FRONT', 'LICENSE_BACK', 'COMMERCIAL_GUARANTEE')
                  );

                INSERT INTO documents.approved_attachments (
                    id, entity_type, owner_id, user_id, portal_account_id, source_request_id,
                    document_type, file_storage_key, mime_type, file_size_bytes,
                    expiry_date, is_current, superseded_at,
                    approved_by_staff_id, approved_at, created_at, updated_at
                )
                SELECT
                    a.id, 'DRIVER', v_driver_id, v_req.user_id, v_req.portal_account_id, p_request_id,
                    a.document_type, a.file_storage_key, a.mime_type, a.file_size_bytes,
                    CASE WHEN a.document_type IN ('LICENSE_FRONT', 'LICENSE_BACK') THEN v_drv_draft.license_expiry_date ELSE NULL END,
                    TRUE, NULL,
                    p_staff_id, v_now, v_now, v_now
                FROM documents.attachments a
                WHERE a.request_id = p_request_id
                  AND a.document_type IN ('LICENSE_FRONT', 'LICENSE_BACK', 'COMMERCIAL_GUARANTEE');

                PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);
                DELETE FROM documents.attachments
                WHERE request_id = p_request_id
                  AND document_type IN ('LICENSE_FRONT', 'LICENSE_BACK', 'COMMERCIAL_GUARANTEE');
            END IF;
        END IF;
    END IF;

    -- 3. Activate COMPANY if all required company sections + PERSONAL_ID are APPROVED
    IF v_acc.primary_role IN ('SHIPPER', 'PARTNER') AND v_pid_status = 'APPROVED' AND v_cmp_docs_status = 'APPROVED' THEN
        SELECT * INTO v_cmp_draft FROM verification.company_drafts WHERE request_id = p_request_id;
        SELECT c.id INTO v_company_id FROM profiles.companies c WHERE c.source_request_id = p_request_id;
        IF FOUND AND (v_cmp_draft.company_role <> 'TRANSPORT_PARTNER' OR v_tp_lic_status = 'APPROVED') AND (v_cmp_approved_now OR v_company_id IS NULL) THEN
            IF NOT FOUND THEN
                INSERT INTO profiles.companies (
                    personal_identity_id, source_request_id,
                    enterprise_name, commercial_registration_number, cr_expiry_date,
                    approved_by_staff_id, approved_at
                ) VALUES (
                    v_identity_id, p_request_id,
                    COALESCE(NULLIF(btrim(v_verified_input->>'enterprise_name'), ''), v_cmp_draft.enterprise_name),
                    COALESCE(NULLIF(btrim(v_verified_input->>'commercial_registration_number'), ''), v_cmp_draft.commercial_registration_number),
                    COALESCE((v_verified_input->>'cr_expiry_date')::date, v_cmp_draft.cr_expiry_date),
                    p_staff_id, v_now
                )
                RETURNING id INTO v_company_id;
            ELSE
                UPDATE profiles.companies
                SET enterprise_name = COALESCE(NULLIF(btrim(v_verified_input->>'enterprise_name'), ''), v_cmp_draft.enterprise_name),
                    commercial_registration_number = COALESCE(NULLIF(btrim(v_verified_input->>'commercial_registration_number'), ''), v_cmp_draft.commercial_registration_number),
                    cr_expiry_date = COALESCE((v_verified_input->>'cr_expiry_date')::date, v_cmp_draft.cr_expiry_date),
                    operational_status = 'ACTIVE',
                    status_reason = NULL,
                    approved_by_staff_id = p_staff_id,
                    approved_at = v_now
                WHERE id = v_company_id;
            END IF;

            IF v_cmp_draft.company_role = 'BUSINESS_SHIPPER' THEN
                UPDATE profiles.shippers
                SET shipper_type = 'BUSINESS',
                    commercial_entity_id = v_company_id,
                    source_request_id = p_request_id,
                    operational_status = 'ACTIVE',
                    status_reason = NULL,
                    approved_by_staff_id = p_staff_id,
                    approved_at = v_now
                WHERE portal_account_id = v_req.portal_account_id
                RETURNING id INTO v_shipper_id;
            ELSIF v_cmp_draft.company_role = 'TRANSPORT_PARTNER' THEN
                SELECT p.id, p.company_code INTO v_partner_id, v_company_code
                FROM profiles.partners p WHERE p.portal_account_id = v_req.portal_account_id;
                IF NOT FOUND THEN
                    v_company_code := verification.generate_partner_company_code();
                    INSERT INTO profiles.partners (
                        portal_account_id, commercial_entity_id, source_request_id,
                        company_code, transport_license_number, transport_license_expiry_date,
                        approved_by_staff_id, approved_at
                    ) VALUES (
                        v_req.portal_account_id, v_company_id, p_request_id,
                        v_company_code, v_cmp_draft.transport_license_number, v_cmp_draft.transport_license_expiry_date,
                        p_staff_id, v_now
                    )
                    RETURNING id INTO v_partner_id;
                ELSE
                    UPDATE profiles.partners
                    SET transport_license_number = v_cmp_draft.transport_license_number,
                        transport_license_expiry_date = v_cmp_draft.transport_license_expiry_date,
                        operational_status = 'ACTIVE',
                        status_reason = NULL,
                        approved_by_staff_id = p_staff_id,
                        approved_at = v_now
                    WHERE id = v_partner_id;
                END IF;
            END IF;

            IF EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = p_request_id AND document_type IN ('CR_FRONT', 'CR_BACK', 'CR_PDF', 'TAX_CARD', 'TRANSPORT_LICENSE')) THEN
                UPDATE documents.approved_attachments aa
                SET is_current = FALSE, superseded_at = v_now, updated_at = v_now
                WHERE aa.entity_type = 'COMPANY'
                  AND aa.owner_id = v_company_id
                  AND aa.is_current = TRUE
                  AND (
                      aa.document_type IN (
                          SELECT a.document_type FROM documents.attachments a
                          WHERE a.request_id = p_request_id
                            AND a.document_type IN ('CR_FRONT', 'CR_BACK', 'CR_PDF', 'TAX_CARD', 'TRANSPORT_LICENSE')
                      )
                      OR (
                          aa.document_type IN ('CR_PDF', 'CR_FRONT', 'CR_BACK')
                          AND EXISTS (
                              SELECT 1 FROM documents.attachments a
                              WHERE a.request_id = p_request_id
                                AND a.document_type IN ('CR_PDF', 'CR_FRONT', 'CR_BACK')
                          )
                      )
                  );

                INSERT INTO documents.approved_attachments (
                    id, entity_type, owner_id, user_id, portal_account_id, source_request_id,
                    document_type, file_storage_key, mime_type, file_size_bytes,
                    expiry_date, is_current, superseded_at,
                    approved_by_staff_id, approved_at, created_at, updated_at
                )
                SELECT
                    a.id, 'COMPANY', v_company_id, v_req.user_id, v_req.portal_account_id, p_request_id,
                    a.document_type, a.file_storage_key, a.mime_type, a.file_size_bytes,
                    CASE
                        WHEN a.document_type IN ('CR_FRONT', 'CR_BACK', 'CR_PDF') THEN v_cmp_draft.cr_expiry_date
                        WHEN a.document_type = 'TRANSPORT_LICENSE' THEN v_cmp_draft.transport_license_expiry_date
                        ELSE NULL
                    END,
                    TRUE, NULL,
                    p_staff_id, v_now, v_now, v_now
                FROM documents.attachments a
                WHERE a.request_id = p_request_id
                  AND a.document_type IN ('CR_FRONT', 'CR_BACK', 'CR_PDF', 'TAX_CARD', 'TRANSPORT_LICENSE');

                PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);
                DELETE FROM documents.attachments
                WHERE request_id = p_request_id
                  AND document_type IN ('CR_FRONT', 'CR_BACK', 'CR_PDF', 'TAX_CARD', 'TRANSPORT_LICENSE');
            END IF;
        END IF;
    END IF;

    -- 4. Compute dossier overall status
    -- 4. Compute required-section completeness and dossier overall status
    IF v_acc.primary_role = 'DRIVER' THEN
        IF v_drv_draft.request_id IS NULL THEN
            SELECT * INTO v_drv_draft FROM verification.driver_drafts WHERE request_id = p_request_id;
        END IF;
        v_all_required_approved := (v_pid_status = 'APPROVED')
            AND (v_drv_lic_status = 'APPROVED')
            AND (COALESCE(v_drv_draft.driver_type, 'FLEET') <> 'INDEPENDENT' OR v_cg_status = 'APPROVED');
    ELSIF v_acc.primary_role = 'PARTNER' THEN
        v_all_required_approved := (v_pid_status = 'APPROVED')
            AND (v_cmp_docs_status = 'APPROVED')
            AND (v_tp_lic_status = 'APPROVED');
    ELSIF v_acc.primary_role = 'SHIPPER' THEN
        v_all_required_approved := (v_pid_status = 'APPROVED')
            AND (v_cmp_docs_status IS NULL OR v_cmp_docs_status IN ('NOT_SUBMITTED', 'APPROVED'));
    ELSE
        v_all_required_approved := (v_pid_status = 'APPROVED');
    END IF;

    SELECT
        EXISTS (SELECT 1 FROM verification.request_sections WHERE request_id = p_request_id AND status = 'APPROVED'),
        EXISTS (SELECT 1 FROM verification.request_sections WHERE request_id = p_request_id AND status = 'REJECTED'),
        string_agg(DISTINCT rejection_reason, ' | ') FILTER (WHERE status = 'REJECTED' AND rejection_reason IS NOT NULL)
    INTO v_has_approved, v_has_rejected, v_summary_reason
    FROM verification.request_sections
    WHERE request_id = p_request_id;

    IF v_has_rejected AND v_has_approved THEN
        v_dossier_status := 'PARTIALLY_REJECTED';
    ELSIF v_has_rejected THEN
        v_dossier_status := 'REJECTED';
    ELSIF v_has_approved AND v_all_required_approved THEN
        v_dossier_status := 'APPROVED';
        v_summary_reason := NULL;
    ELSIF v_has_approved THEN
        v_dossier_status := 'PARTIALLY_REJECTED';
        v_summary_reason := NULL;
    ELSE
        v_dossier_status := 'REJECTED';
    END IF;

    UPDATE verification.requests
    SET status = v_dossier_status,
        reviewed_by_staff_id = p_staff_id,
        reviewed_at = v_now,
        rejection_reason = v_summary_reason,
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id;

    -- 5. Sync identity.user_portal_accounts (compatible with Shehab's enum)
    IF v_dossier_status = 'APPROVED' AND v_all_required_approved THEN
        v_acc_verif_status := 'VERIFIED';
        UPDATE identity.user_portal_accounts
        SET verification_status = 'VERIFIED',
            verified_at = COALESCE(verified_at, v_now),
            account_type = CASE
                WHEN v_acc.primary_role = 'DRIVER' THEN
                    CASE COALESCE(v_drv_draft.driver_type, 'FLEET') WHEN 'INDEPENDENT' THEN 'DRIVER_INDEPENDENT' ELSE 'DRIVER_FLEET' END
                WHEN v_acc.primary_role = 'SHIPPER' AND v_cmp_docs_status = 'APPROVED' THEN 'SHIPPER_BUSINESS'
                WHEN v_acc.primary_role = 'SHIPPER' THEN 'SHIPPER_INDIVIDUAL'
                WHEN v_acc.primary_role = 'PARTNER' AND v_cmp_docs_status = 'APPROVED' THEN 'TRANSPORT_PARTNER'
                ELSE account_type
            END
        WHERE id = v_req.portal_account_id;
    ELSE
        -- If Shipper already had VERIFIED individual profile and only COMPANY_DOCS was rejected, keep VERIFIED
        IF v_acc.primary_role = 'SHIPPER' AND v_pid_status = 'APPROVED' AND v_acc.verification_status = 'VERIFIED' THEN
            v_acc_verif_status := 'VERIFIED';
        ELSIF v_has_rejected AND v_acc.verification_status IN ('UNDER_REVIEW', 'UNVERIFIED', 'REJECTED') THEN
            v_acc_verif_status := 'REJECTED';
            UPDATE identity.user_portal_accounts
            SET verification_status = 'REJECTED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        ELSIF NOT v_all_required_approved AND v_acc.verification_status = 'UNDER_REVIEW' THEN
            v_acc_verif_status := 'UNVERIFIED';
            UPDATE identity.user_portal_accounts
            SET verification_status = 'UNVERIFIED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        ELSE
            v_acc_verif_status := v_acc.verification_status;
        END IF;
    END IF;

    INSERT INTO audit.logs (
        actor_type, actor_id, permission_used, action_code,
        target_schema, target_table, target_id,
        reason, metadata
    ) VALUES (
        'STAFF', p_staff_id, 'verification.manage', 'VERIFICATION_DOSSIER_DECIDED',
        'verification', 'requests', p_request_id,
        v_summary_reason,
        jsonb_build_object(
            'dossier_status', v_dossier_status,
            'portal_account_id', v_req.portal_account_id,
            'decisions', p_section_decisions
        )
    );

    RETURN QUERY SELECT
        p_request_id,
        v_dossier_status,
        v_acc_verif_status,
        v_identity_id,
        v_company_id,
        v_shipper_id,
        v_driver_id,
        v_partner_id;
END;
$function$;

-- 13. Backward-compatible wrappers for approve_request, reject_request, close_request on DOSSIER
CREATE OR REPLACE FUNCTION verification.approve_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_verified_data jsonb DEFAULT NULL::jsonb,
    p_expected_assignment_version integer DEFAULT NULL::integer
)
RETURNS TABLE(
    request_id uuid,
    request_type character varying,
    identity_id uuid,
    company_id uuid,
    shipper_id uuid,
    driver_id uuid,
    partner_id uuid
)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req_type VARCHAR(20);
    v_decisions JSONB;
    v_res RECORD;
BEGIN
    SELECT r.request_type INTO v_req_type FROM verification.requests r WHERE r.id = p_request_id;
    IF v_req_type = 'DOSSIER' THEN
        SELECT jsonb_agg(jsonb_build_object('sectionType', s.section_type, 'decision', 'APPROVE'))
        INTO v_decisions
        FROM verification.request_sections s
        WHERE s.request_id = p_request_id AND s.status = 'SUBMITTED';

        SELECT * INTO v_res
        FROM verification.decide_dossier(p_request_id, p_staff_id, v_decisions, p_verified_data, p_expected_assignment_version);

        RETURN QUERY SELECT
            v_res.request_id,
            'DOSSIER'::varchar(20),
            v_res.identity_id,
            v_res.company_id,
            v_res.shipper_id,
            v_res.driver_id,
            v_res.partner_id;
        RETURN;
    END IF;

    RETURN QUERY SELECT * FROM verification._approve_single_request(p_request_id, p_staff_id, p_verified_data, p_expected_assignment_version);
END;
$function$;

CREATE OR REPLACE FUNCTION verification.reject_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_rejection_reason text,
    p_expected_assignment_version integer DEFAULT NULL::integer
)
RETURNS uuid
LANGUAGE plpgsql
AS $function$
DECLARE
    v_clean_reason TEXT := btrim(p_rejection_reason);
    v_decisions JSONB;
BEGIN
    IF v_clean_reason IS NULL OR length(v_clean_reason) = 0 THEN
        RAISE EXCEPTION 'Rejection reason is required and cannot be empty';
    END IF;

    SELECT jsonb_agg(jsonb_build_object(
        'sectionType', s.section_type,
        'decision', 'REJECT',
        'rejectionReason', v_clean_reason
    ))
    INTO v_decisions
    FROM verification.request_sections s
    WHERE s.request_id = p_request_id AND s.status = 'SUBMITTED';

    IF v_decisions IS NULL THEN
        RAISE EXCEPTION 'No SUBMITTED sections found on request % to reject', p_request_id;
    END IF;

    PERFORM verification.decide_dossier(p_request_id, p_staff_id, v_decisions, NULL, p_expected_assignment_version);
    RETURN p_request_id;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.close_request(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_closure_reason text DEFAULT NULL::text,
    p_expected_assignment_version integer DEFAULT NULL::integer
)
RETURNS uuid
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc_verif_status VARCHAR(25);
    v_clean_reason TEXT := NULLIF(btrim(p_closure_reason), '');
    v_has_approved BOOLEAN;
    v_has_rejected BOOLEAN;
    v_new_status VARCHAR(20);
BEGIN
    IF NOT staff.is_super_admin(p_actor_staff_id) THEN
        RAISE EXCEPTION 'VERIFICATION_CLOSE_FORBIDDEN: Employee % lacks SUPER_ADMIN role', p_actor_staff_id;
    END IF;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_CLOSE_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF p_expected_assignment_version IS NOT NULL AND v_req.assignment_version <> p_expected_assignment_version THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Assignment version mismatch for request %', p_request_id;
    END IF;

    -- Delete only attachments of SUBMITTED sections; preserve APPROVED/REJECTED sections
    PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);
    DELETE FROM documents.attachments a
    USING verification.request_sections s
    WHERE a.request_id = p_request_id
      AND s.request_id = a.request_id
      AND s.section_type = COALESCE(a.section_type, documents.section_for_document_type(a.document_type))
      AND s.status = 'SUBMITTED';

    UPDATE verification.request_sections
    SET status = 'NOT_SUBMITTED',
        submitted_at = NULL
    WHERE request_id = p_request_id AND status = 'SUBMITTED';

    SELECT
        EXISTS (SELECT 1 FROM verification.request_sections WHERE request_id = p_request_id AND status = 'APPROVED'),
        EXISTS (SELECT 1 FROM verification.request_sections WHERE request_id = p_request_id AND status = 'REJECTED')
    INTO v_has_approved, v_has_rejected;

    IF v_has_approved AND v_has_rejected THEN
        v_new_status := 'PARTIALLY_REJECTED';
    ELSIF v_has_rejected THEN
        v_new_status := 'REJECTED';
    ELSIF v_has_approved THEN
        v_new_status := 'APPROVED';
    ELSE
        v_new_status := 'CANCELLED';
    END IF;

    UPDATE verification.requests
    SET status = v_new_status,
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id;

    SELECT verification_status INTO v_acc_verif_status
    FROM identity.user_portal_accounts
    WHERE id = v_req.portal_account_id
    FOR UPDATE;

    IF v_acc_verif_status = 'UNDER_REVIEW' THEN
        UPDATE identity.user_portal_accounts
        SET verification_status = CASE
                WHEN v_has_rejected THEN 'REJECTED'
                WHEN v_has_approved AND v_new_status = 'APPROVED' THEN 'VERIFIED'
                ELSE 'UNVERIFIED'
            END,
            verified_at = CASE WHEN v_has_approved AND v_new_status = 'APPROVED' THEN COALESCE(verified_at, NOW()) ELSE NULL END
        WHERE id = v_req.portal_account_id;
    END IF;

    INSERT INTO audit.logs (
        actor_type, actor_id, permission_used, action_code,
        target_schema, target_table, target_id,
        reason, metadata
    ) VALUES (
        'STAFF', p_actor_staff_id, NULL, 'VERIFICATION_CLOSED',
        'verification', 'requests', p_request_id,
        v_clean_reason,
        jsonb_build_object(
            'request_type', v_req.request_type,
            'portal_account_id', v_req.portal_account_id,
            'attempt_number', v_req.attempt_number
        )
    );

    RETURN p_request_id;
END;
$function$;

COMMIT;
