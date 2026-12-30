-- ============================================================================
-- 16-harden-verification-integrity-and-pii.sql
-- Idempotent DB data integrity hardening:
--   1. Prevent duplicate (nationality_code, id_number) across active drafts/submissions
--      for different users in verification.validate_request().
--   2. Clean up orphaned documents.approved_attachments and add AFTER DELETE triggers
--      on profiles.identities, profiles.drivers, and profiles.companies.
--   3. Clean up leftover TEST_REASON_% rows in verification.rejection_reasons.
--   4. Mask PII in verification.id_drafts and profiles.identities when a user
--      transitions to global_status = 'DELETED' in identity.propagate_user_status_to_accounts().
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Harden verification.validate_request():
--    Reject PERSONAL_ID submission if another user already has an active
--    DRAFT or SUBMITTED request with the same (nationality_code, id_number).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION verification.validate_request()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_acc RECORD;
    v_id_rec RECORD;
    v_drv_rec RECORD;
    v_cmp_rec RECORD;
    v_sub_date DATE;
    v_doc_count INTEGER;
    v_has_cr_pdf BOOLEAN;
    v_has_cr_imgs BOOLEAN;
    v_submitted_sections TEXT[];
BEGIN
    NEW.request_type := upper(btrim(NEW.request_type));
    NEW.status       := upper(btrim(NEW.status));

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

            IF v_id_rec.date_of_birth > (v_sub_date - INTERVAL '18 years')::date THEN
                RAISE EXCEPTION 'VERIFICATION_UNDER_AGE: Applicant must be at least 18 years old (dob: %, submitted: %)',
                    v_id_rec.date_of_birth, v_sub_date;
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

            IF EXISTS (
                SELECT 1
                FROM verification.requests r
                JOIN verification.id_drafts d ON d.request_id = r.id
                WHERE r.id <> NEW.id
                  AND r.user_id <> NEW.user_id
                  AND r.status IN ('DRAFT', 'SUBMITTED')
                  AND d.nationality_code = v_id_rec.nationality_code
                  AND d.id_number = v_id_rec.id_number
            ) THEN
                RAISE EXCEPTION 'VERIFICATION_ID_NUMBER_IN_ACTIVE_REVIEW: Identity document number (%) for nationality (%) is already in an active draft or submission for another user',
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

-- ----------------------------------------------------------------------------
-- 2. Clean up orphaned documents.approved_attachments and install AFTER DELETE
--    triggers on profiles.identities, profiles.drivers, and profiles.companies.
-- ----------------------------------------------------------------------------
DELETE FROM documents.approved_attachments aa
WHERE (aa.entity_type = 'PERSONAL_ID' AND NOT EXISTS (SELECT 1 FROM profiles.identities p WHERE p.id = aa.owner_id))
   OR (aa.entity_type = 'DRIVER' AND NOT EXISTS (SELECT 1 FROM profiles.drivers d WHERE d.id = aa.owner_id))
   OR (aa.entity_type = 'COMPANY' AND NOT EXISTS (SELECT 1 FROM profiles.companies c WHERE c.id = aa.owner_id));

CREATE OR REPLACE FUNCTION profiles.cleanup_approved_attachments_on_owner_delete()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_entity_type TEXT := TG_ARGV[0];
BEGIN
    DELETE FROM documents.approved_attachments
    WHERE entity_type = v_entity_type
      AND owner_id = OLD.id;
    RETURN OLD;
END;
$function$;

DROP TRIGGER IF EXISTS trg_identities_cleanup_approved_attachments ON profiles.identities;
CREATE TRIGGER trg_identities_cleanup_approved_attachments
    AFTER DELETE ON profiles.identities
    FOR EACH ROW
    EXECUTE FUNCTION profiles.cleanup_approved_attachments_on_owner_delete('PERSONAL_ID');

DROP TRIGGER IF EXISTS trg_drivers_cleanup_approved_attachments ON profiles.drivers;
CREATE TRIGGER trg_drivers_cleanup_approved_attachments
    AFTER DELETE ON profiles.drivers
    FOR EACH ROW
    EXECUTE FUNCTION profiles.cleanup_approved_attachments_on_owner_delete('DRIVER');

DROP TRIGGER IF EXISTS trg_companies_cleanup_approved_attachments ON profiles.companies;
CREATE TRIGGER trg_companies_cleanup_approved_attachments
    AFTER DELETE ON profiles.companies
    FOR EACH ROW
    EXECUTE FUNCTION profiles.cleanup_approved_attachments_on_owner_delete('COMPANY');

-- ----------------------------------------------------------------------------
-- 3. Clean up leftover TEST_REASON_% rows in verification.rejection_reasons
-- ----------------------------------------------------------------------------
DELETE FROM verification.rejection_reasons
WHERE code LIKE 'TEST_REASON_%';

-- ----------------------------------------------------------------------------
-- 4. Mask PII in verification.id_drafts and profiles.identities when a user
--    is marked DELETED in identity.propagate_user_status_to_accounts().
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION identity.propagate_user_status_to_accounts()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_prev_mig TEXT;
BEGIN
    IF NEW.global_status = 'DELETED'
       AND OLD.global_status IS DISTINCT FROM NEW.global_status THEN
        UPDATE identity.user_portal_accounts
        SET account_status = 'REVOKED'
        WHERE user_id = NEW.id
          AND account_status <> 'REVOKED';

        IF EXISTS (
            SELECT 1
            FROM verification.id_drafts d
            JOIN verification.requests r ON r.id = d.request_id
            WHERE r.user_id = NEW.id
        ) THEN
            v_prev_mig := current_setting('hamoola.allow_dossier_migration', true);
            PERFORM set_config('hamoola.allow_dossier_migration', 'true', true);

            UPDATE verification.id_drafts d
            SET first_name           = 'DELETED',
                second_name          = 'DELETED',
                third_name           = 'DELETED',
                last_name            = 'DELETED',
                id_number            = 'DEL-' || substr(replace(d.request_id::text, '-', ''), 1, 20),
                id_issuing_authority = 'DELETED',
                place_of_birth       = 'DELETED'
            FROM verification.requests r
            WHERE d.request_id = r.id
              AND r.user_id = NEW.id;

            PERFORM set_config('hamoola.allow_dossier_migration', COALESCE(v_prev_mig, 'false'), true);
        END IF;

        UPDATE profiles.identities
        SET operational_status   = 'REVOKED',
            status_reason        = COALESCE(NULLIF(btrim(status_reason), ''), 'USER_DELETED'),
            first_name           = 'DELETED',
            second_name          = 'DELETED',
            third_name           = 'DELETED',
            last_name            = 'DELETED',
            id_number            = 'DEL-' || substr(replace(id::text, '-', ''), 1, 20),
            id_issuing_authority = 'DELETED',
            place_of_birth       = 'DELETED'
        WHERE user_id = NEW.id;
    END IF;

    RETURN NEW;
END;
$function$;

COMMIT;
