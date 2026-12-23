-- ============================================================================
-- Hamoola Slice 1: Verification Queue Distribution, Review Drafts & Closure
-- Target: PostgreSQL 18 (hamoola)
-- Decisions Applied:
--   1. Permission `verification.queue.manage` («إدارة وتوزيع مهام التوثيق»)
--      with AUTO_IMPLIED dependencies on `verification.requests.view` and
--      `verification.requests.review`, granted to `SUPER_ADMIN` role.
--   2. Category `VERIFICATION_QUEUE` in `administration.system_settings`:
--      - `verification.queue.review_timeout_minutes` = 20 (5..180)
--      - `verification.queue.max_active_assignments_per_staff` = 1 (1..10)
--   3. Additive columns on `verification.requests` (ADR-DB-001: 0 Cross-Schema FKs):
--      `assigned_staff_id`, `assigned_at`, `assignment_expires_at`,
--      `assignment_version`, `review_draft_data`, `review_draft_notes`.
--   4. Atomic queue operations (`pick_request`, `save_review_draft`,
--      `return_request_to_queue`, `takeover_request`, `close_request`,
--      `release_staff_assignments`, `release_expired_assignments`).
--   5. Audit log discipline: ONLY `VERIFICATION_APPROVED`, `VERIFICATION_REJECTED`,
--      and `VERIFICATION_CLOSED` write to `administration.admin_audit_logs`.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Verification Queue Columns, Constraints & Partial Index (Zero Cross-Schema FK)
-- ----------------------------------------------------------------------------
ALTER TABLE verification.requests
    ADD COLUMN IF NOT EXISTS assigned_staff_id UUID NULL,
    ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS assignment_expires_at TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS assignment_version INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS review_draft_data JSONB NULL,
    ADD COLUMN IF NOT EXISTS review_draft_notes TEXT NULL;

ALTER TABLE verification.requests
    DROP CONSTRAINT IF EXISTS chk_requests_assignment_consistency,
    DROP CONSTRAINT IF EXISTS chk_requests_assignment_version_non_neg,
    DROP CONSTRAINT IF EXISTS chk_requests_review_draft_data_object;

ALTER TABLE verification.requests
    ADD CONSTRAINT chk_requests_assignment_consistency CHECK (
        (assigned_staff_id IS NULL AND assigned_at IS NULL AND assignment_expires_at IS NULL)
        OR (
            assigned_staff_id IS NOT NULL
            AND status = 'SUBMITTED'
            AND assigned_at IS NOT NULL
            AND assignment_expires_at IS NOT NULL
            AND assignment_expires_at > assigned_at
        )
    ),
    ADD CONSTRAINT chk_requests_assignment_version_non_neg CHECK (assignment_version >= 0),
    ADD CONSTRAINT chk_requests_review_draft_data_object CHECK (
        review_draft_data IS NULL OR jsonb_typeof(review_draft_data) = 'object'
    );

CREATE INDEX IF NOT EXISTS idx_requests_assigned_active
    ON verification.requests (assigned_staff_id, assignment_expires_at)
    WHERE assigned_staff_id IS NOT NULL AND status = 'SUBMITTED';

-- ----------------------------------------------------------------------------
-- 2. Updated Trigger Function: verification.validate_request()
--    - Allows reopening CANCELLED -> DRAFT (attempt_number + 1), same as APPROVED/REJECTED
--    - Allows SUBMITTED -> DRAFT (same attempt_number) when applicant edits before claim
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION verification.validate_request()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_acc RECORD;
    v_has_verified_id BOOLEAN;
    v_has_active_shipper BOOLEAN;
    v_can_own_vehicle BOOLEAN;
    v_ind_license_category VARCHAR(30);
    v_id_rec RECORD;
    v_rec RECORD;
    v_sub_date DATE;
    v_doc_count INTEGER;
    v_has_cr_pdf BOOLEAN;
    v_has_cr_imgs BOOLEAN;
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
           OR NEW.portal_account_id IS DISTINCT FROM OLD.portal_account_id
           OR NEW.request_type IS DISTINCT FROM OLD.request_type THEN
            RAISE EXCEPTION 'Immutable request fields (user_id, portal_account_id, request_type) cannot change';
        END IF;

        IF OLD.target_vehicle_id IS NOT NULL AND NEW.target_vehicle_id IS DISTINCT FROM OLD.target_vehicle_id THEN
            RAISE EXCEPTION 'target_vehicle_id cannot be changed or cleared once bound';
        END IF;

        IF OLD.status IN ('APPROVED', 'REJECTED', 'CANCELLED') AND NEW.status IS DISTINCT FROM OLD.status THEN
            IF NEW.status <> 'DRAFT' OR NEW.attempt_number <> OLD.attempt_number + 1 THEN
                RAISE EXCEPTION 'Closed request (%) can only re-open into DRAFT with attempt_number = %',
                    OLD.status, OLD.attempt_number + 1;
            END IF;
        ELSE
            IF NEW.attempt_number IS DISTINCT FROM OLD.attempt_number THEN
                RAISE EXCEPTION 'attempt_number can only increment when reopening an APPROVED/REJECTED/CANCELLED request into DRAFT';
            END IF;
        END IF;
    END IF;

    IF NEW.request_type = 'DRIVER' AND v_acc.primary_role <> 'DRIVER' THEN
        RAISE EXCEPTION 'Only DRIVER users can open DRIVER verification requests (role: %)', v_acc.primary_role;
    ELSIF NEW.request_type = 'COMPANY' AND v_acc.primary_role NOT IN ('SHIPPER', 'PARTNER') THEN
        RAISE EXCEPTION 'Only SHIPPER or PARTNER users can open COMPANY verification requests (role: %)', v_acc.primary_role;
    ELSIF NEW.request_type = 'VEHICLE' AND v_acc.primary_role NOT IN ('DRIVER', 'PARTNER') THEN
        RAISE EXCEPTION 'Only DRIVER or PARTNER users can open VEHICLE verification requests (role: %)', v_acc.primary_role;
    END IF;

    IF NEW.request_type = 'COMPANY'
       AND v_acc.primary_role = 'SHIPPER'
       AND (TG_OP = 'INSERT' OR NEW.status IN ('SUBMITTED', 'APPROVED')) THEN
        SELECT EXISTS (
            SELECT 1 FROM profiles.shippers s
            WHERE s.portal_account_id = NEW.portal_account_id
              AND s.operational_status = 'ACTIVE'
        ) INTO v_has_active_shipper;

        IF NOT v_has_active_shipper THEN
            RAISE EXCEPTION 'Business shipper upgrade/update requires an ACTIVE verified shipper profile first';
        END IF;
    END IF;

    IF NEW.request_type = 'VEHICLE'
       AND (TG_OP = 'INSERT' OR NEW.status IN ('SUBMITTED', 'APPROVED')) THEN
        SELECT (
            EXISTS (
                SELECT 1 FROM profiles.partners p
                WHERE p.portal_account_id = NEW.portal_account_id
                  AND (p.operational_status = 'ACTIVE' OR NEW.target_vehicle_id IS NOT NULL)
            )
            OR EXISTS (
                SELECT 1 FROM profiles.drivers d
                WHERE d.portal_account_id = NEW.portal_account_id
                  AND d.driver_type = 'INDEPENDENT'
                  AND (d.operational_status = 'ACTIVE' OR NEW.target_vehicle_id IS NOT NULL)
            )
        ) INTO v_can_own_vehicle;

        IF NOT v_can_own_vehicle THEN
            RAISE EXCEPTION 'VEHICLE verification requests require a verified PARTNER or INDEPENDENT DRIVER profile';
        END IF;
    END IF;

    IF NEW.status IN ('SUBMITTED', 'APPROVED') THEN
        v_sub_date := (NEW.submitted_at AT TIME ZONE 'UTC')::date;

        IF NEW.request_type = 'PERSONAL_ID' THEN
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
            FROM verification.request_documents
            WHERE request_id = NEW.id
              AND document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID');

            IF v_doc_count <> 3 THEN
                RAISE EXCEPTION 'PERSONAL_ID request % requires all 3 documents (ID_FRONT, ID_BACK, SELFIE_WITH_ID); found %',
                    NEW.id, v_doc_count;
            END IF;

        ELSIF NEW.request_type = 'DRIVER' THEN
            SELECT * INTO v_rec FROM verification.driver_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_rec.driver_type IS NULL
               OR v_rec.license_number IS NULL OR length(btrim(v_rec.license_number)) = 0
               OR v_rec.license_category IS NULL
               OR v_rec.license_expiry_date IS NULL THEN
                RAISE EXCEPTION 'DRIVER draft data on request % is incomplete for status %', NEW.id, NEW.status;
            END IF;

            IF v_rec.license_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'DRIVER license is expired (%) at submission date (%)', v_rec.license_expiry_date, v_sub_date;
            END IF;

            SELECT COUNT(DISTINCT document_type)
            INTO v_doc_count
            FROM verification.request_documents
            WHERE request_id = NEW.id
              AND document_type IN ('LICENSE_FRONT', 'LICENSE_BACK');

            IF v_doc_count <> 2 THEN
                RAISE EXCEPTION 'DRIVER request % requires LICENSE_FRONT and LICENSE_BACK documents', NEW.id;
            END IF;

            IF v_rec.driver_type = 'INDEPENDENT' AND NOT EXISTS (
                SELECT 1 FROM verification.request_documents
                WHERE request_id = NEW.id AND document_type = 'COMMERCIAL_GUARANTEE'
            ) THEN
                RAISE EXCEPTION 'INDEPENDENT DRIVER request % requires COMMERCIAL_GUARANTEE document', NEW.id;
            END IF;

        ELSIF NEW.request_type = 'COMPANY' THEN
            SELECT * INTO v_rec FROM verification.company_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_rec.company_role IS NULL
               OR v_rec.enterprise_name IS NULL OR length(btrim(v_rec.enterprise_name)) = 0
               OR v_rec.commercial_registration_number IS NULL OR length(btrim(v_rec.commercial_registration_number)) = 0
               OR v_rec.cr_expiry_date IS NULL THEN
                RAISE EXCEPTION 'COMPANY draft data on request % is incomplete for status %', NEW.id, NEW.status;
            END IF;

            IF v_rec.cr_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'COMPANY commercial registration is expired (%) at submission date (%)', v_rec.cr_expiry_date, v_sub_date;
            END IF;

            SELECT
                EXISTS (SELECT 1 FROM verification.request_documents WHERE request_id = NEW.id AND document_type = 'CR_PDF'),
                (
                    EXISTS (SELECT 1 FROM verification.request_documents WHERE request_id = NEW.id AND document_type = 'CR_FRONT')
                    AND EXISTS (SELECT 1 FROM verification.request_documents WHERE request_id = NEW.id AND document_type = 'CR_BACK')
                )
            INTO v_has_cr_pdf, v_has_cr_imgs;

            IF NOT (v_has_cr_pdf OR v_has_cr_imgs) THEN
                RAISE EXCEPTION 'COMPANY request % requires either CR_PDF or both CR_FRONT and CR_BACK documents', NEW.id;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM verification.request_documents
                WHERE request_id = NEW.id AND document_type = 'TAX_CARD'
            ) THEN
                RAISE EXCEPTION 'COMPANY request % requires TAX_CARD document', NEW.id;
            END IF;

            IF v_rec.company_role = 'TRANSPORT_PARTNER' THEN
                IF v_rec.transport_license_number IS NULL OR length(btrim(v_rec.transport_license_number)) = 0
                   OR v_rec.transport_license_expiry_date IS NULL THEN
                    RAISE EXCEPTION 'TRANSPORT_PARTNER company request % requires transport license details', NEW.id;
                END IF;
                IF v_rec.transport_license_expiry_date < v_sub_date THEN
                    RAISE EXCEPTION 'Transport license is expired (%) at submission date (%)',
                        v_rec.transport_license_expiry_date, v_sub_date;
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM verification.request_documents
                    WHERE request_id = NEW.id AND document_type = 'TRANSPORT_LICENSE'
                ) THEN
                    RAISE EXCEPTION 'TRANSPORT_PARTNER company request % requires TRANSPORT_LICENSE document', NEW.id;
                END IF;
            END IF;

        ELSIF NEW.request_type = 'VEHICLE' THEN
            SELECT * INTO v_rec FROM verification.vehicle_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_rec.transport_unit_type IS NULL
               OR v_rec.body_type IS NULL
               OR v_rec.max_load_tons IS NULL OR v_rec.max_load_tons <= 0
               OR v_rec.plate_number IS NULL OR length(btrim(v_rec.plate_number)) = 0
               OR v_rec.registration_expiry_date IS NULL THEN
                RAISE EXCEPTION 'VEHICLE request % is incomplete for status %', NEW.id, NEW.status;
            END IF;

            IF v_rec.registration_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'Vehicle registration is expired (%) at submission date (%)',
                    v_rec.registration_expiry_date, v_sub_date;
            END IF;

            IF EXISTS (
                SELECT 1 FROM profiles.vehicles v
                WHERE v.plate_number = v_rec.plate_number
                  AND v.id IS DISTINCT FROM NEW.target_vehicle_id
            ) THEN
                RAISE EXCEPTION 'Vehicle plate_number % is already registered to another vehicle', v_rec.plate_number;
            END IF;

            SELECT d.license_category
            INTO v_ind_license_category
            FROM profiles.drivers d
            WHERE d.portal_account_id = NEW.portal_account_id
              AND d.driver_type = 'INDEPENDENT'
              AND (d.operational_status = 'ACTIVE' OR NEW.target_vehicle_id IS NOT NULL);

            IF FOUND THEN
                IF NOT EXISTS (
                    SELECT 1 FROM catalog.license_vehicle_compatibilities lvc
                    WHERE lvc.license_category = v_ind_license_category
                      AND lvc.transport_unit_type = v_rec.transport_unit_type
                      AND lvc.is_active = TRUE
                ) THEN
                    RAISE EXCEPTION 'Vehicle transport_unit_type % is not compatible with independent driver license category %',
                        v_rec.transport_unit_type, v_ind_license_category;
                END IF;
            END IF;

            SELECT COUNT(DISTINCT document_type)
            INTO v_doc_count
            FROM verification.request_documents
            WHERE request_id = NEW.id
              AND document_type IN (
                  'VEHICLE_FRONT', 'VEHICLE_BACK', 'VEHICLE_SIDE',
                  'VEHICLE_PLATE', 'REG_CARD_FRONT', 'REG_CARD_BACK'
              );

            IF v_doc_count <> 6 THEN
                RAISE EXCEPTION 'VEHICLE request % requires all 6 mandatory photos/registration documents (found %/6)',
                    NEW.id, v_doc_count;
            END IF;
        END IF;
    END IF;

    IF NEW.status = 'APPROVED' AND NEW.request_type IN ('DRIVER', 'COMPANY') THEN
        SELECT EXISTS (
            SELECT 1 FROM profiles.identities pi
            WHERE pi.user_id = NEW.user_id
              AND pi.operational_status = 'ACTIVE'
        ) INTO v_has_verified_id;

        IF NOT v_has_verified_id THEN
            RAISE EXCEPTION 'Cannot approve % request % before user % has an ACTIVE verified personal identity',
                NEW.request_type, NEW.id, NEW.user_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

-- ----------------------------------------------------------------------------
-- 3. Updated begin_request_update():
--    - DRAFT -> returns as-is
--    - SUBMITTED (active officer claim with unexpired timeout) -> blocked
--    - SUBMITTED (unclaimed OR expired timeout) -> returns to DRAFT (keeps attempt_number),
--      clears assignment & stale review_draft_data so latest applicant edits apply
--    - APPROVED / REJECTED / CANCELLED -> new attempt DRAFT (attempt_number + 1)
-- ----------------------------------------------------------------------------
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

    IF v_req.status NOT IN ('REJECTED', 'APPROVED', 'CANCELLED') THEN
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

-- ----------------------------------------------------------------------------
-- 4. Updated approve_request() with optional assignment_version guard + draft fallback
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS verification.approve_request(uuid, uuid, jsonb);
DROP FUNCTION IF EXISTS verification.approve_request(uuid, uuid, jsonb, integer);

CREATE OR REPLACE FUNCTION verification.approve_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_verified_data jsonb DEFAULT NULL::jsonb,
    p_expected_assignment_version integer DEFAULT NULL::integer
)
 RETURNS TABLE(request_id uuid, request_type character varying, identity_id uuid, company_id uuid, shipper_id uuid, driver_id uuid, partner_id uuid, vehicle_id uuid)
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc RECORD;
    v_required_perm VARCHAR(60);
    v_now TIMESTAMPTZ := NOW();
    v_now_utc_date DATE := (NOW() AT TIME ZONE 'UTC')::date;
    v_verified_input JSONB;

    v_id_draft verification.id_drafts%ROWTYPE;
    v_drv_draft verification.driver_drafts%ROWTYPE;
    v_cmp_draft verification.company_drafts%ROWTYPE;
    v_veh_draft verification.vehicle_drafts%ROWTYPE;

    v_key TEXT;
    v_allowed_keys TEXT[];
    v_changed_fields JSONB := '{}'::jsonb;
    v_verified_snapshot JSONB := '{}'::jsonb;

    -- Resolved PERSONAL_ID fields
    v_id_first_name VARCHAR(50);
    v_id_second_name VARCHAR(50);
    v_id_third_name VARCHAR(50);
    v_id_last_name VARCHAR(50);
    v_id_doc_type VARCHAR(30);
    v_id_nationality CHAR(2);
    v_id_number VARCHAR(30);
    v_id_authority VARCHAR(100);
    v_id_issue_date DATE;
    v_id_expiry_date DATE;
    v_id_pob VARCHAR(100);
    v_id_dob DATE;

    -- Resolved DRIVER fields
    v_drv_license_number VARCHAR(50);
    v_drv_license_category VARCHAR(30);
    v_drv_license_expiry DATE;
    v_incompat_plate VARCHAR(30);

    -- Resolved COMPANY / PARTNER fields
    v_cmp_name VARCHAR(200);
    v_cmp_cr_number VARCHAR(50);
    v_cmp_cr_expiry DATE;
    v_cmp_tp_license_no VARCHAR(50);
    v_cmp_tp_license_exp DATE;

    -- Resolved VEHICLE fields
    v_veh_plate VARCHAR(30);
    v_veh_unit_type VARCHAR(40);
    v_veh_body_type VARCHAR(40);
    v_veh_max_load NUMERIC(6,2);
    v_veh_reg_expiry DATE;
    v_ind_license_category VARCHAR(30);

    v_identity_id UUID;
    v_company_id UUID;
    v_shipper_id UUID;
    v_driver_id UUID;
    v_partner_id UUID;
    v_vehicle_id UUID;
    v_company_code VARCHAR(20);
    v_is_update BOOLEAN := FALSE;
BEGIN
    SELECT * INTO v_req
    FROM verification.requests r
    WHERE r.id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verification request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'Verification request % must be in SUBMITTED status to approve (current: %)',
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

    v_verified_input := COALESCE(p_verified_data, v_req.review_draft_data);

    SELECT upa.*, u.primary_role, u.global_status
    INTO v_acc
    FROM identity.user_portal_accounts upa
    JOIN identity.users u ON u.id = upa.user_id
    WHERE upa.id = v_req.portal_account_id
    FOR UPDATE OF upa;

    IF v_acc.account_status <> 'ACTIVE' OR v_acc.global_status <> 'ACTIVE' THEN
        RAISE EXCEPTION 'Cannot approve request % because user/account is not ACTIVE (global: %, account: %)',
            p_request_id, v_acc.global_status, v_acc.account_status;
    END IF;

    IF v_req.request_type = 'PERSONAL_ID' THEN
        v_required_perm := CASE v_acc.primary_role
            WHEN 'SHIPPER' THEN 'verification.shippers.approve'
            WHEN 'DRIVER'  THEN 'verification.drivers.approve'
            WHEN 'PARTNER' THEN 'verification.partners.approve'
        END;
        v_allowed_keys := ARRAY[
            'first_name', 'second_name', 'third_name', 'last_name',
            'id_document_type', 'nationality_code', 'id_number', 'id_issuing_authority',
            'id_issue_date', 'id_expiry_date', 'place_of_birth', 'date_of_birth'
        ];
    ELSIF v_req.request_type = 'DRIVER' THEN
        v_required_perm := 'verification.drivers.approve';
        v_allowed_keys := ARRAY[
            'driver_type', 'license_number', 'license_category', 'license_expiry_date'
        ];
    ELSIF v_req.request_type = 'COMPANY' THEN
        SELECT * INTO v_cmp_draft FROM verification.company_drafts cd WHERE cd.request_id = p_request_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'company_drafts row missing for COMPANY request %', p_request_id;
        END IF;
        v_required_perm := CASE v_cmp_draft.company_role
            WHEN 'BUSINESS_SHIPPER' THEN 'verification.shippers.approve'
            WHEN 'TRANSPORT_PARTNER' THEN 'verification.partners.approve'
        END;
        IF v_cmp_draft.company_role = 'TRANSPORT_PARTNER' THEN
            v_allowed_keys := ARRAY[
                'company_role', 'enterprise_name', 'commercial_registration_number', 'cr_expiry_date',
                'transport_license_number', 'transport_license_expiry_date'
            ];
        ELSE
            v_allowed_keys := ARRAY[
                'company_role', 'enterprise_name', 'commercial_registration_number', 'cr_expiry_date'
            ];
        END IF;
    ELSIF v_req.request_type = 'VEHICLE' THEN
        v_required_perm := 'verification.vehicles.approve';
        v_allowed_keys := ARRAY[
            'plate_number', 'transport_unit_type', 'body_type', 'max_load_tons', 'registration_expiry_date'
        ];
    END IF;

    IF NOT administration.staff_has_permission(p_staff_id, v_required_perm) THEN
        RAISE EXCEPTION 'Staff member % lacks required approval permission (%) for % request %',
            p_staff_id, v_required_perm, v_req.request_type, p_request_id;
    END IF;

    IF v_verified_input IS NOT NULL THEN
        IF jsonb_typeof(v_verified_input) <> 'object' THEN
            RAISE EXCEPTION 'p_verified_data must be a JSON object';
        END IF;

        FOR v_key IN SELECT jsonb_object_keys(v_verified_input)
        LOOP
            IF NOT (v_key = ANY(v_allowed_keys)) THEN
                RAISE EXCEPTION 'Unsupported verified field (%) for % request %',
                    v_key, v_req.request_type, p_request_id;
            END IF;

            IF jsonb_typeof(v_verified_input -> v_key) NOT IN ('string', 'number')
               OR NULLIF(btrim(v_verified_input ->> v_key), '') IS NULL THEN
                RAISE EXCEPTION 'Verified field (%) cannot be empty or non-scalar', v_key;
            END IF;
        END LOOP;
    END IF;

    UPDATE verification.requests
    SET status = 'APPROVED',
        reviewed_by_staff_id = p_staff_id,
        reviewed_at = v_now,
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id;

    -- ========================================================================
    -- Promote / Update by request_type using verified officer payload (or draft fallback)
    -- ========================================================================
    IF v_req.request_type = 'PERSONAL_ID' THEN
        SELECT * INTO v_id_draft FROM verification.id_drafts idr WHERE idr.request_id = p_request_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'id_drafts row missing for PERSONAL_ID request %', p_request_id;
        END IF;

        v_id_first_name  := regexp_replace(btrim(CASE WHEN v_verified_input ? 'first_name'  THEN v_verified_input->>'first_name'  ELSE v_id_draft.first_name  END), '\s+', ' ', 'g');
        v_id_second_name := regexp_replace(btrim(CASE WHEN v_verified_input ? 'second_name' THEN v_verified_input->>'second_name' ELSE v_id_draft.second_name END), '\s+', ' ', 'g');
        v_id_third_name  := regexp_replace(btrim(CASE WHEN v_verified_input ? 'third_name'  THEN v_verified_input->>'third_name'  ELSE v_id_draft.third_name  END), '\s+', ' ', 'g');
        v_id_last_name   := regexp_replace(btrim(CASE WHEN v_verified_input ? 'last_name'   THEN v_verified_input->>'last_name'   ELSE v_id_draft.last_name   END), '\s+', ' ', 'g');
        v_id_doc_type    := upper(btrim(CASE WHEN v_verified_input ? 'id_document_type' THEN v_verified_input->>'id_document_type' ELSE v_id_draft.id_document_type END));
        v_id_nationality := upper(btrim(CASE WHEN v_verified_input ? 'nationality_code' THEN v_verified_input->>'nationality_code' ELSE v_id_draft.nationality_code END));
        v_id_number      := btrim(CASE WHEN v_verified_input ? 'id_number' THEN v_verified_input->>'id_number' ELSE v_id_draft.id_number END);
        v_id_authority   := regexp_replace(btrim(CASE WHEN v_verified_input ? 'id_issuing_authority' THEN v_verified_input->>'id_issuing_authority' ELSE v_id_draft.id_issuing_authority END), '\s+', ' ', 'g');
        v_id_issue_date  := CASE WHEN v_verified_input ? 'id_issue_date'  THEN (v_verified_input->>'id_issue_date')::date  ELSE v_id_draft.id_issue_date  END;
        v_id_expiry_date := CASE WHEN v_verified_input ? 'id_expiry_date' THEN (v_verified_input->>'id_expiry_date')::date ELSE v_id_draft.id_expiry_date END;
        v_id_pob         := regexp_replace(btrim(CASE WHEN v_verified_input ? 'place_of_birth' THEN v_verified_input->>'place_of_birth' ELSE v_id_draft.place_of_birth END), '\s+', ' ', 'g');
        v_id_dob         := CASE WHEN v_verified_input ? 'date_of_birth'  THEN (v_verified_input->>'date_of_birth')::date  ELSE v_id_draft.date_of_birth  END;

        IF v_id_issue_date <= v_id_dob THEN
            RAISE EXCEPTION 'Verified id_issue_date (%) must be after date_of_birth (%)', v_id_issue_date, v_id_dob;
        END IF;
        IF v_id_expiry_date <= v_id_issue_date THEN
            RAISE EXCEPTION 'Verified id_expiry_date (%) must be after id_issue_date (%)', v_id_expiry_date, v_id_issue_date;
        END IF;
        IF v_id_expiry_date < v_now_utc_date THEN
            RAISE EXCEPTION 'Verified id_expiry_date (%) is expired', v_id_expiry_date;
        END IF;

        IF btrim(v_id_draft.first_name) IS DISTINCT FROM v_id_first_name THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('first_name', jsonb_build_object('submitted', v_id_draft.first_name, 'verified', v_id_first_name));
        END IF;
        IF btrim(v_id_draft.second_name) IS DISTINCT FROM v_id_second_name THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('second_name', jsonb_build_object('submitted', v_id_draft.second_name, 'verified', v_id_second_name));
        END IF;
        IF btrim(v_id_draft.third_name) IS DISTINCT FROM v_id_third_name THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('third_name', jsonb_build_object('submitted', v_id_draft.third_name, 'verified', v_id_third_name));
        END IF;
        IF btrim(v_id_draft.last_name) IS DISTINCT FROM v_id_last_name THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('last_name', jsonb_build_object('submitted', v_id_draft.last_name, 'verified', v_id_last_name));
        END IF;
        IF upper(btrim(v_id_draft.nationality_code)) IS DISTINCT FROM v_id_nationality THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('nationality_code', jsonb_build_object('submitted', v_id_draft.nationality_code, 'verified', v_id_nationality));
        END IF;
        IF btrim(v_id_draft.id_number) IS DISTINCT FROM v_id_number THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('id_number', jsonb_build_object('submitted', v_id_draft.id_number, 'verified', v_id_number));
        END IF;
        IF btrim(v_id_draft.id_issuing_authority) IS DISTINCT FROM v_id_authority THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('id_issuing_authority', jsonb_build_object('submitted', v_id_draft.id_issuing_authority, 'verified', v_id_authority));
        END IF;
        IF v_id_draft.id_issue_date IS DISTINCT FROM v_id_issue_date THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('id_issue_date', jsonb_build_object('submitted', v_id_draft.id_issue_date, 'verified', v_id_issue_date));
        END IF;
        IF v_id_draft.id_expiry_date IS DISTINCT FROM v_id_expiry_date THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('id_expiry_date', jsonb_build_object('submitted', v_id_draft.id_expiry_date, 'verified', v_id_expiry_date));
        END IF;
        IF btrim(v_id_draft.place_of_birth) IS DISTINCT FROM v_id_pob THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('place_of_birth', jsonb_build_object('submitted', v_id_draft.place_of_birth, 'verified', v_id_pob));
        END IF;
        IF v_id_draft.date_of_birth IS DISTINCT FROM v_id_dob THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('date_of_birth', jsonb_build_object('submitted', v_id_draft.date_of_birth, 'verified', v_id_dob));
        END IF;

        v_verified_snapshot := jsonb_build_object(
            'first_name', v_id_first_name,
            'second_name', v_id_second_name,
            'third_name', v_id_third_name,
            'last_name', v_id_last_name,
            'id_document_type', v_id_doc_type,
            'nationality_code', v_id_nationality,
            'id_number', v_id_number,
            'id_issuing_authority', v_id_authority,
            'id_issue_date', v_id_issue_date,
            'id_expiry_date', v_id_expiry_date,
            'place_of_birth', v_id_pob,
            'date_of_birth', v_id_dob
        );

        SELECT pi.id INTO v_identity_id
        FROM profiles.identities pi
        WHERE pi.user_id = v_req.user_id;

        IF NOT FOUND THEN
            INSERT INTO profiles.identities (
                user_id, source_request_id,
                first_name, second_name, third_name, last_name,
                id_document_type, nationality_code, id_number, id_issuing_authority,
                id_issue_date, id_expiry_date, place_of_birth, date_of_birth,
                approved_by_staff_id, approved_at
            ) VALUES (
                v_req.user_id, p_request_id,
                v_id_first_name, v_id_second_name, v_id_third_name, v_id_last_name,
                v_id_doc_type, v_id_nationality, v_id_number, v_id_authority,
                v_id_issue_date, v_id_expiry_date, v_id_pob, v_id_dob,
                p_staff_id, v_now
            )
            RETURNING id INTO v_identity_id;
        ELSE
            v_is_update := TRUE;
            UPDATE profiles.identities
            SET first_name = v_id_first_name,
                second_name = v_id_second_name,
                third_name = v_id_third_name,
                last_name = v_id_last_name,
                id_document_type = v_id_doc_type,
                nationality_code = v_id_nationality,
                id_number = v_id_number,
                id_issuing_authority = v_id_authority,
                id_issue_date = v_id_issue_date,
                id_expiry_date = v_id_expiry_date,
                place_of_birth = v_id_pob,
                date_of_birth = v_id_dob,
                operational_status = 'ACTIVE',
                status_reason = NULL,
                approved_by_staff_id = p_staff_id,
                approved_at = v_now
            WHERE id = v_identity_id;
        END IF;

        IF v_acc.primary_role = 'SHIPPER' THEN
            SELECT s.id INTO v_shipper_id
            FROM profiles.shippers s
            WHERE s.portal_account_id = v_req.portal_account_id;

            IF NOT FOUND THEN
                UPDATE identity.user_portal_accounts
                SET account_type = 'SHIPPER_INDIVIDUAL',
                    verification_status = 'VERIFIED',
                    verified_at = COALESCE(verified_at, v_now)
                WHERE id = v_req.portal_account_id;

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

    ELSIF v_req.request_type = 'DRIVER' THEN
        SELECT pi.id INTO v_identity_id FROM profiles.identities pi WHERE pi.user_id = v_req.user_id;
        SELECT * INTO v_drv_draft FROM verification.driver_drafts dd WHERE dd.request_id = p_request_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'driver_drafts row missing for DRIVER request %', p_request_id;
        END IF;

        IF v_verified_input ? 'driver_type'
           AND upper(btrim(v_verified_input->>'driver_type')) <> v_drv_draft.driver_type THEN
            RAISE EXCEPTION 'driver_type cannot be altered during approval (expected %, got %)',
                v_drv_draft.driver_type, upper(btrim(v_verified_input->>'driver_type'));
        END IF;

        v_drv_license_number   := btrim(CASE WHEN v_verified_input ? 'license_number' THEN v_verified_input->>'license_number' ELSE v_drv_draft.license_number END);
        v_drv_license_category := upper(btrim(CASE WHEN v_verified_input ? 'license_category' THEN v_verified_input->>'license_category' ELSE v_drv_draft.license_category END));
        v_drv_license_expiry   := CASE WHEN v_verified_input ? 'license_expiry_date' THEN (v_verified_input->>'license_expiry_date')::date ELSE v_drv_draft.license_expiry_date END;

        IF v_drv_license_expiry < v_now_utc_date THEN
            RAISE EXCEPTION 'Verified license_expiry_date (%) is expired', v_drv_license_expiry;
        END IF;

        IF v_drv_draft.driver_type = 'INDEPENDENT' THEN
            SELECT v.plate_number INTO v_incompat_plate
            FROM profiles.vehicles v
            WHERE v.portal_account_id = v_req.portal_account_id
              AND v.operational_status = 'ACTIVE'
              AND NOT EXISTS (
                  SELECT 1 FROM catalog.license_vehicle_compatibilities lvc
                  WHERE lvc.license_category = v_drv_license_category
                    AND lvc.transport_unit_type = v.transport_unit_type
                    AND lvc.is_active = TRUE
              )
            LIMIT 1;

            IF FOUND THEN
                RAISE EXCEPTION 'Verified license_category (%) is incompatible with existing active vehicle (%)',
                    v_drv_license_category, v_incompat_plate;
            END IF;
        END IF;

        IF btrim(v_drv_draft.license_number) IS DISTINCT FROM v_drv_license_number THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('license_number', jsonb_build_object('submitted', v_drv_draft.license_number, 'verified', v_drv_license_number));
        END IF;
        IF upper(btrim(v_drv_draft.license_category)) IS DISTINCT FROM v_drv_license_category THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('license_category', jsonb_build_object('submitted', v_drv_draft.license_category, 'verified', v_drv_license_category));
        END IF;
        IF v_drv_draft.license_expiry_date IS DISTINCT FROM v_drv_license_expiry THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('license_expiry_date', jsonb_build_object('submitted', v_drv_draft.license_expiry_date, 'verified', v_drv_license_expiry));
        END IF;

        v_verified_snapshot := jsonb_build_object(
            'driver_type', v_drv_draft.driver_type,
            'license_number', v_drv_license_number,
            'license_category', v_drv_license_category,
            'license_expiry_date', v_drv_license_expiry
        );

        UPDATE identity.user_portal_accounts
        SET account_type = CASE v_drv_draft.driver_type
                WHEN 'INDEPENDENT' THEN 'DRIVER_INDEPENDENT'
                ELSE 'DRIVER_FLEET'
            END,
            verification_status = 'VERIFIED',
            verified_at = COALESCE(verified_at, v_now)
        WHERE id = v_req.portal_account_id;

        SELECT d.id INTO v_driver_id
        FROM profiles.drivers d
        WHERE d.portal_account_id = v_req.portal_account_id;

        IF NOT FOUND THEN
            INSERT INTO profiles.drivers (
                portal_account_id, personal_identity_id, source_request_id,
                driver_type, license_number, license_category, license_expiry_date,
                approved_by_staff_id, approved_at
            ) VALUES (
                v_req.portal_account_id, v_identity_id, p_request_id,
                v_drv_draft.driver_type, v_drv_license_number, v_drv_license_category, v_drv_license_expiry,
                p_staff_id, v_now
            )
            RETURNING id INTO v_driver_id;
        ELSE
            v_is_update := TRUE;
            UPDATE profiles.drivers
            SET license_number = v_drv_license_number,
                license_category = v_drv_license_category,
                license_expiry_date = v_drv_license_expiry,
                operational_status = 'ACTIVE',
                status_reason = NULL,
                approved_by_staff_id = p_staff_id,
                approved_at = v_now
            WHERE id = v_driver_id;
        END IF;

    ELSIF v_req.request_type = 'COMPANY' THEN
        SELECT pi.id INTO v_identity_id FROM profiles.identities pi WHERE pi.user_id = v_req.user_id;

        IF v_verified_input ? 'company_role'
           AND upper(btrim(v_verified_input->>'company_role')) <> v_cmp_draft.company_role THEN
            RAISE EXCEPTION 'company_role cannot be altered during approval (expected %, got %)',
                v_cmp_draft.company_role, upper(btrim(v_verified_input->>'company_role'));
        END IF;

        v_cmp_name      := regexp_replace(btrim(CASE WHEN v_verified_input ? 'enterprise_name' THEN v_verified_input->>'enterprise_name' ELSE v_cmp_draft.enterprise_name END), '\s+', ' ', 'g');
        v_cmp_cr_number := btrim(CASE WHEN v_verified_input ? 'commercial_registration_number' THEN v_verified_input->>'commercial_registration_number' ELSE v_cmp_draft.commercial_registration_number END);
        v_cmp_cr_expiry := CASE WHEN v_verified_input ? 'cr_expiry_date' THEN (v_verified_input->>'cr_expiry_date')::date ELSE v_cmp_draft.cr_expiry_date END;

        IF v_cmp_cr_expiry < v_now_utc_date THEN
            RAISE EXCEPTION 'Verified cr_expiry_date (%) is expired', v_cmp_cr_expiry;
        END IF;

        IF btrim(v_cmp_draft.enterprise_name) IS DISTINCT FROM v_cmp_name THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('enterprise_name', jsonb_build_object('submitted', v_cmp_draft.enterprise_name, 'verified', v_cmp_name));
        END IF;
        IF btrim(v_cmp_draft.commercial_registration_number) IS DISTINCT FROM v_cmp_cr_number THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('commercial_registration_number', jsonb_build_object('submitted', v_cmp_draft.commercial_registration_number, 'verified', v_cmp_cr_number));
        END IF;
        IF v_cmp_draft.cr_expiry_date IS DISTINCT FROM v_cmp_cr_expiry THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('cr_expiry_date', jsonb_build_object('submitted', v_cmp_draft.cr_expiry_date, 'verified', v_cmp_cr_expiry));
        END IF;

        SELECT c.id INTO v_company_id
        FROM profiles.companies c
        WHERE c.source_request_id = p_request_id;

        IF NOT FOUND THEN
            INSERT INTO profiles.companies (
                personal_identity_id, source_request_id,
                enterprise_name, commercial_registration_number, cr_expiry_date,
                approved_by_staff_id, approved_at
            ) VALUES (
                v_identity_id, p_request_id,
                v_cmp_name, v_cmp_cr_number, v_cmp_cr_expiry,
                p_staff_id, v_now
            )
            RETURNING id INTO v_company_id;
        ELSE
            v_is_update := TRUE;
            UPDATE profiles.companies
            SET enterprise_name = v_cmp_name,
                commercial_registration_number = v_cmp_cr_number,
                cr_expiry_date = v_cmp_cr_expiry,
                operational_status = 'ACTIVE',
                status_reason = NULL,
                approved_by_staff_id = p_staff_id,
                approved_at = v_now
            WHERE id = v_company_id;
        END IF;

        IF v_cmp_draft.company_role = 'BUSINESS_SHIPPER' THEN
            v_verified_snapshot := jsonb_build_object(
                'company_role', v_cmp_draft.company_role,
                'enterprise_name', v_cmp_name,
                'commercial_registration_number', v_cmp_cr_number,
                'cr_expiry_date', v_cmp_cr_expiry
            );

            UPDATE identity.user_portal_accounts
            SET account_type = 'SHIPPER_BUSINESS',
                verification_status = 'VERIFIED',
                verified_at = COALESCE(verified_at, v_now)
            WHERE id = v_req.portal_account_id;

            UPDATE profiles.shippers
            SET shipper_type = 'BUSINESS',
                commercial_entity_id = v_company_id,
                source_request_id = p_request_id,
                approved_by_staff_id = p_staff_id,
                approved_at = v_now
            WHERE portal_account_id = v_req.portal_account_id
            RETURNING id INTO v_shipper_id;

        ELSIF v_cmp_draft.company_role = 'TRANSPORT_PARTNER' THEN
            v_cmp_tp_license_no  := btrim(CASE WHEN v_verified_input ? 'transport_license_number' THEN v_verified_input->>'transport_license_number' ELSE v_cmp_draft.transport_license_number END);
            v_cmp_tp_license_exp := CASE WHEN v_verified_input ? 'transport_license_expiry_date' THEN (v_verified_input->>'transport_license_expiry_date')::date ELSE v_cmp_draft.transport_license_expiry_date END;

            IF v_cmp_tp_license_exp < v_now_utc_date THEN
                RAISE EXCEPTION 'Verified transport_license_expiry_date (%) is expired', v_cmp_tp_license_exp;
            END IF;

            IF btrim(v_cmp_draft.transport_license_number) IS DISTINCT FROM v_cmp_tp_license_no THEN
                v_changed_fields := v_changed_fields || jsonb_build_object('transport_license_number', jsonb_build_object('submitted', v_cmp_draft.transport_license_number, 'verified', v_cmp_tp_license_no));
            END IF;
            IF v_cmp_draft.transport_license_expiry_date IS DISTINCT FROM v_cmp_tp_license_exp THEN
                v_changed_fields := v_changed_fields || jsonb_build_object('transport_license_expiry_date', jsonb_build_object('submitted', v_cmp_draft.transport_license_expiry_date, 'verified', v_cmp_tp_license_exp));
            END IF;

            v_verified_snapshot := jsonb_build_object(
                'company_role', v_cmp_draft.company_role,
                'enterprise_name', v_cmp_name,
                'commercial_registration_number', v_cmp_cr_number,
                'cr_expiry_date', v_cmp_cr_expiry,
                'transport_license_number', v_cmp_tp_license_no,
                'transport_license_expiry_date', v_cmp_tp_license_exp
            );

            UPDATE identity.user_portal_accounts
            SET account_type = 'TRANSPORT_PARTNER',
                verification_status = 'VERIFIED',
                verified_at = COALESCE(verified_at, v_now)
            WHERE id = v_req.portal_account_id;

            SELECT p.id, p.company_code INTO v_partner_id, v_company_code
            FROM profiles.partners p
            WHERE p.portal_account_id = v_req.portal_account_id;

            IF NOT FOUND THEN
                v_company_code := verification.generate_partner_company_code();

                INSERT INTO profiles.partners (
                    portal_account_id, commercial_entity_id, source_request_id,
                    company_code, transport_license_number, transport_license_expiry_date,
                    approved_by_staff_id, approved_at
                ) VALUES (
                    v_req.portal_account_id, v_company_id, p_request_id,
                    v_company_code, v_cmp_tp_license_no, v_cmp_tp_license_exp,
                    p_staff_id, v_now
                )
                RETURNING id INTO v_partner_id;
            ELSE
                UPDATE profiles.partners
                SET transport_license_number = v_cmp_tp_license_no,
                    transport_license_expiry_date = v_cmp_tp_license_exp,
                    operational_status = 'ACTIVE',
                    status_reason = NULL,
                    approved_by_staff_id = p_staff_id,
                    approved_at = v_now
                WHERE id = v_partner_id;
            END IF;
        END IF;

    ELSIF v_req.request_type = 'VEHICLE' THEN
        SELECT * INTO v_veh_draft FROM verification.vehicle_drafts vd WHERE vd.request_id = p_request_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'vehicle_drafts row missing for VEHICLE request %', p_request_id;
        END IF;

        v_veh_plate      := upper(regexp_replace(btrim(CASE WHEN v_verified_input ? 'plate_number' THEN v_verified_input->>'plate_number' ELSE v_veh_draft.plate_number END), '\s+', ' ', 'g'));
        v_veh_unit_type  := upper(btrim(CASE WHEN v_verified_input ? 'transport_unit_type' THEN v_verified_input->>'transport_unit_type' ELSE v_veh_draft.transport_unit_type END));
        v_veh_body_type  := upper(btrim(CASE WHEN v_verified_input ? 'body_type' THEN v_verified_input->>'body_type' ELSE v_veh_draft.body_type END));
        v_veh_max_load   := CASE WHEN v_verified_input ? 'max_load_tons' THEN (v_verified_input->>'max_load_tons')::numeric(6,2) ELSE v_veh_draft.max_load_tons END;
        v_veh_reg_expiry := CASE WHEN v_verified_input ? 'registration_expiry_date' THEN (v_verified_input->>'registration_expiry_date')::date ELSE v_veh_draft.registration_expiry_date END;

        IF v_veh_max_load <= 0 THEN
            RAISE EXCEPTION 'Verified max_load_tons (%) must be greater than zero', v_veh_max_load;
        END IF;
        IF v_veh_reg_expiry < v_now_utc_date THEN
            RAISE EXCEPTION 'Verified registration_expiry_date (%) is expired', v_veh_reg_expiry;
        END IF;

        SELECT d.license_category INTO v_ind_license_category
        FROM profiles.drivers d
        WHERE d.portal_account_id = v_req.portal_account_id
          AND d.driver_type = 'INDEPENDENT'
          AND (d.operational_status = 'ACTIVE' OR v_req.target_vehicle_id IS NOT NULL);

        IF FOUND THEN
            IF NOT EXISTS (
                SELECT 1 FROM catalog.license_vehicle_compatibilities lvc
                WHERE lvc.license_category = v_ind_license_category
                  AND lvc.transport_unit_type = v_veh_unit_type
                  AND lvc.is_active = TRUE
            ) THEN
                RAISE EXCEPTION 'Verified transport_unit_type % is not compatible with independent driver license category %',
                    v_veh_unit_type, v_ind_license_category;
            END IF;
        END IF;

        IF upper(regexp_replace(btrim(v_veh_draft.plate_number), '\s+', ' ', 'g')) IS DISTINCT FROM v_veh_plate THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('plate_number', jsonb_build_object('submitted', v_veh_draft.plate_number, 'verified', v_veh_plate));
        END IF;
        IF upper(btrim(v_veh_draft.transport_unit_type)) IS DISTINCT FROM v_veh_unit_type THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('transport_unit_type', jsonb_build_object('submitted', v_veh_draft.transport_unit_type, 'verified', v_veh_unit_type));
        END IF;
        IF upper(btrim(v_veh_draft.body_type)) IS DISTINCT FROM v_veh_body_type THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('body_type', jsonb_build_object('submitted', v_veh_draft.body_type, 'verified', v_veh_body_type));
        END IF;
        IF v_veh_draft.max_load_tons IS DISTINCT FROM v_veh_max_load THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('max_load_tons', jsonb_build_object('submitted', v_veh_draft.max_load_tons, 'verified', v_veh_max_load));
        END IF;
        IF v_veh_draft.registration_expiry_date IS DISTINCT FROM v_veh_reg_expiry THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('registration_expiry_date', jsonb_build_object('submitted', v_veh_draft.registration_expiry_date, 'verified', v_veh_reg_expiry));
        END IF;

        v_verified_snapshot := jsonb_build_object(
            'plate_number', v_veh_plate,
            'transport_unit_type', v_veh_unit_type,
            'body_type', v_veh_body_type,
            'max_load_tons', v_veh_max_load,
            'registration_expiry_date', v_veh_reg_expiry
        );

        IF v_req.target_vehicle_id IS NULL THEN
            INSERT INTO profiles.vehicles (
                portal_account_id, source_request_id,
                plate_number, transport_unit_type, body_type, max_load_tons, registration_expiry_date,
                approved_by_staff_id, approved_at
            ) VALUES (
                v_req.portal_account_id, p_request_id,
                v_veh_plate, v_veh_unit_type, v_veh_body_type,
                v_veh_max_load, v_veh_reg_expiry,
                p_staff_id, v_now
            )
            RETURNING id INTO v_vehicle_id;

            UPDATE verification.requests
            SET target_vehicle_id = v_vehicle_id
            WHERE id = p_request_id;
        ELSE
            v_is_update := TRUE;
            v_vehicle_id := v_req.target_vehicle_id;

            UPDATE profiles.vehicles
            SET plate_number = v_veh_plate,
                transport_unit_type = v_veh_unit_type,
                body_type = v_veh_body_type,
                max_load_tons = v_veh_max_load,
                registration_expiry_date = v_veh_reg_expiry,
                operational_status = 'ACTIVE',
                status_reason = NULL,
                approved_by_staff_id = p_staff_id,
                approved_at = v_now
            WHERE id = v_vehicle_id;
        END IF;
    END IF;
    INSERT INTO administration.admin_audit_logs (
        actor_staff_id, permission_used, action_code,
        target_schema, target_table, target_id,
        metadata
    ) VALUES (
        p_staff_id, v_required_perm, 'VERIFICATION_APPROVED',
        'verification', 'requests', p_request_id,
        jsonb_strip_nulls(jsonb_build_object(
            'request_type', v_req.request_type,
            'revision_number', v_req.attempt_number,
            'is_post_approval_update', v_is_update,
            'portal_account_id', v_req.portal_account_id,
            'identity_id', v_identity_id,
            'company_id', v_company_id,
            'shipper_id', v_shipper_id,
            'driver_id', v_driver_id,
            'partner_id', v_partner_id,
            'vehicle_id', v_vehicle_id,
            'company_code', v_company_code,
            'has_officer_edits', (v_changed_fields <> '{}'::jsonb),
            'changed_fields', v_changed_fields,
            'verified_values_applied', v_verified_snapshot
        ))
    );

    RETURN QUERY SELECT
        p_request_id,
        v_req.request_type,
        v_identity_id,
        v_company_id,
        v_shipper_id,
        v_driver_id,
        v_partner_id,
        v_vehicle_id;
END;
$function$;

-- ----------------------------------------------------------------------------
-- 5. Updated reject_request() with optional assignment_version guard
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS verification.reject_request(uuid, uuid, text);
DROP FUNCTION IF EXISTS verification.reject_request(uuid, uuid, text, integer);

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
    v_req verification.requests%ROWTYPE;
    v_acc_verif_status VARCHAR(25);
    v_approve_perm VARCHAR(60);
    v_used_perm VARCHAR(60);
    v_cmp_role VARCHAR(25);
    v_clean_reason TEXT := btrim(p_rejection_reason);
    v_now TIMESTAMPTZ := NOW();
BEGIN
    IF v_clean_reason IS NULL OR length(v_clean_reason) = 0 THEN
        RAISE EXCEPTION 'Rejection reason is required and cannot be empty';
    END IF;

    SELECT * INTO v_req
    FROM verification.requests r
    WHERE r.id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verification request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'Verification request % must be in SUBMITTED status to reject (current: %)',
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

    IF v_req.request_type = 'PERSONAL_ID' THEN
        v_approve_perm := 'verification.shippers.approve';
    ELSIF v_req.request_type = 'DRIVER' THEN
        v_approve_perm := 'verification.drivers.approve';
    ELSIF v_req.request_type = 'COMPANY' THEN
        SELECT company_role INTO v_cmp_role
        FROM verification.company_drafts
        WHERE request_id = p_request_id;

        v_approve_perm := CASE v_cmp_role
            WHEN 'TRANSPORT_PARTNER' THEN 'verification.partners.approve'
            ELSE 'verification.shippers.approve'
        END;
    ELSIF v_req.request_type = 'VEHICLE' THEN
        v_approve_perm := 'verification.vehicles.approve';
    END IF;

    IF administration.staff_has_permission(p_staff_id, 'verification.requests.review') THEN
        v_used_perm := 'verification.requests.review';
    ELSIF administration.staff_has_permission(p_staff_id, v_approve_perm) THEN
        v_used_perm := v_approve_perm;
    ELSE
        RAISE EXCEPTION 'Staff member % lacks review/approval permission for % request %',
            p_staff_id, v_req.request_type, p_request_id;
    END IF;

    UPDATE verification.requests
    SET status = 'REJECTED',
        reviewed_by_staff_id = p_staff_id,
        reviewed_at = v_now,
        rejection_reason = v_clean_reason,
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id;

    SELECT verification_status INTO v_acc_verif_status
    FROM identity.user_portal_accounts
    WHERE id = v_req.portal_account_id
    FOR UPDATE;

    IF v_acc_verif_status = 'UNDER_REVIEW' THEN
        IF v_req.request_type = 'DRIVER' THEN
            UPDATE identity.user_portal_accounts
            SET account_type = 'DRIVER',
                verification_status = 'REJECTED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        ELSE
            UPDATE identity.user_portal_accounts
            SET verification_status = 'REJECTED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        END IF;
    END IF;

    INSERT INTO administration.admin_audit_logs (
        actor_staff_id, permission_used, action_code,
        target_schema, target_table, target_id,
        reason, metadata
    ) VALUES (
        p_staff_id, v_used_perm, 'VERIFICATION_REJECTED',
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

-- ----------------------------------------------------------------------------
-- 6. Queue Distribution & Draft Atomic Functions (Zero Audit Log Bloat)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION verification.release_expired_assignments()
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_released_count INTEGER;
BEGIN
    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1
    WHERE status = 'SUBMITTED'
      AND assigned_staff_id IS NOT NULL
      AND assignment_expires_at <= NOW();

    GET DIAGNOSTICS v_released_count = ROW_COUNT;
    RETURN v_released_count;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.release_staff_assignments(p_staff_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_released_count INTEGER;
BEGIN
    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1
    WHERE status = 'SUBMITTED'
      AND assigned_staff_id = p_staff_id;

    GET DIAGNOSTICS v_released_count = ROW_COUNT;
    RETURN v_released_count;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.pick_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_timeout_minutes integer,
    p_max_active integer,
    p_ignore_max_limit boolean DEFAULT FALSE
)
 RETURNS verification.requests
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_active_count INTEGER;
BEGIN
    IF p_timeout_minutes IS NULL OR p_timeout_minutes < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_TIMEOUT: timeout must be >= 1 minute';
    END IF;
    IF p_max_active IS NULL OR p_max_active < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_MAX_ACTIVE: max_active must be >= 1';
    END IF;

    IF NOT administration.staff_has_permission(p_staff_id, 'verification.requests.view') THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_FORBIDDEN: Staff % lacks verification.requests.view', p_staff_id;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1
    WHERE status = 'SUBMITTED'
      AND assigned_staff_id = p_staff_id
      AND assignment_expires_at <= v_now;

    SELECT * INTO v_req
    FROM verification.requests r
    WHERE r.id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF v_req.assigned_staff_id = p_staff_id
       AND v_req.assignment_expires_at IS NOT NULL
       AND v_req.assignment_expires_at > v_now THEN
        RETURN v_req;
    END IF;

    IF v_req.assigned_staff_id IS NOT NULL
       AND v_req.assigned_staff_id <> p_staff_id
       AND v_req.assignment_expires_at > v_now THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_ALREADY_ASSIGNED: Request % is already assigned', p_request_id;
    END IF;

    IF NOT COALESCE(p_ignore_max_limit, FALSE) THEN
        SELECT COUNT(*)::int INTO v_active_count
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id = p_staff_id
          AND r.assignment_expires_at > v_now
          AND r.id <> p_request_id;

        IF v_active_count >= p_max_active THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_MAX_ACTIVE_REACHED: Staff % already holds % active requests', p_staff_id, v_active_count;
        END IF;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = p_staff_id,
        assigned_at = v_now,
        assignment_expires_at = v_now + make_interval(mins => p_timeout_minutes),
        assignment_version = v_req.assignment_version + 1
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.save_review_draft(
    p_request_id uuid,
    p_staff_id uuid,
    p_expected_assignment_version integer,
    p_draft_data jsonb DEFAULT NULL::jsonb,
    p_notes text DEFAULT NULL::text
)
 RETURNS verification.requests
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_clean_draft JSONB;
BEGIN
    IF p_draft_data IS NOT NULL AND jsonb_typeof(p_draft_data) <> 'object' THEN
        RAISE EXCEPTION 'VERIFICATION_DRAFT_INVALID_JSON: p_draft_data must be a JSON object';
    END IF;

    v_clean_draft := CASE
        WHEN p_draft_data IS NULL OR p_draft_data = '{}'::jsonb THEN NULL
        ELSE p_draft_data
    END;

    SELECT * INTO v_req
    FROM verification.requests r
    WHERE r.id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_DRAFT_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF v_req.assigned_staff_id IS DISTINCT FROM p_staff_id
       OR v_req.assignment_expires_at IS NULL
       OR v_req.assignment_expires_at <= v_now
       OR (p_expected_assignment_version IS NOT NULL AND v_req.assignment_version <> p_expected_assignment_version) THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Active review assignment mismatch for request %', p_request_id;
    END IF;

    UPDATE verification.requests
    SET review_draft_data = v_clean_draft,
        review_draft_notes = NULLIF(btrim(p_notes), '')
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.return_request_to_queue(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_expected_assignment_version integer DEFAULT NULL::integer,
    p_draft_data jsonb DEFAULT NULL::jsonb,
    p_notes text DEFAULT NULL::text
)
 RETURNS verification.requests
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_is_assignee BOOLEAN := FALSE;
    v_can_manage BOOLEAN := FALSE;
    v_next_draft JSONB;
    v_next_notes TEXT;
BEGIN
    IF p_draft_data IS NOT NULL AND jsonb_typeof(p_draft_data) <> 'object' THEN
        RAISE EXCEPTION 'VERIFICATION_DRAFT_INVALID_JSON: p_draft_data must be a JSON object';
    END IF;

    SELECT * INTO v_req
    FROM verification.requests r
    WHERE r.id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_RETURN_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    v_is_assignee := v_req.assigned_staff_id = p_actor_staff_id
        AND v_req.assignment_expires_at IS NOT NULL
        AND v_req.assignment_expires_at > v_now;
    v_can_manage := administration.staff_has_permission(p_actor_staff_id, 'verification.queue.manage');

    IF NOT v_is_assignee AND NOT v_can_manage THEN
        RAISE EXCEPTION 'VERIFICATION_RETURN_FORBIDDEN: Staff % cannot return request %', p_actor_staff_id, p_request_id;
    END IF;

    IF p_expected_assignment_version IS NOT NULL AND v_req.assignment_version <> p_expected_assignment_version THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Assignment version mismatch for request %', p_request_id;
    END IF;

    IF v_is_assignee THEN
        v_next_draft := CASE
            WHEN p_draft_data IS NULL THEN v_req.review_draft_data
            WHEN p_draft_data = '{}'::jsonb THEN NULL
            ELSE p_draft_data
        END;
        v_next_notes := CASE
            WHEN p_notes IS NULL THEN v_req.review_draft_notes
            ELSE NULLIF(btrim(p_notes), '')
        END;
    ELSE
        v_next_draft := v_req.review_draft_data;
        v_next_notes := v_req.review_draft_notes;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = v_next_draft,
        review_draft_notes = v_next_notes
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.takeover_request(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_timeout_minutes integer,
    p_max_active integer,
    p_ignore_max_limit boolean DEFAULT FALSE
)
 RETURNS verification.requests
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_active_count INTEGER;
BEGIN
    IF p_timeout_minutes IS NULL OR p_timeout_minutes < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_TIMEOUT: timeout must be >= 1 minute';
    END IF;
    IF p_max_active IS NULL OR p_max_active < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_MAX_ACTIVE: max_active must be >= 1';
    END IF;

    IF NOT administration.staff_has_permission(p_actor_staff_id, 'verification.queue.manage') THEN
        RAISE EXCEPTION 'VERIFICATION_TAKEOVER_FORBIDDEN: Staff % lacks verification.queue.manage', p_actor_staff_id;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1
    WHERE status = 'SUBMITTED'
      AND assigned_staff_id = p_actor_staff_id
      AND assignment_expires_at <= v_now;

    SELECT * INTO v_req
    FROM verification.requests r
    WHERE r.id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_TAKEOVER_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF NOT COALESCE(p_ignore_max_limit, FALSE) THEN
        SELECT COUNT(*)::int INTO v_active_count
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id = p_actor_staff_id
          AND r.assignment_expires_at > v_now
          AND r.id <> p_request_id;

        IF v_active_count >= p_max_active THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_MAX_ACTIVE_REACHED: Staff % already holds % active requests', p_actor_staff_id, v_active_count;
        END IF;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = p_actor_staff_id,
        assigned_at = v_now,
        assignment_expires_at = v_now + make_interval(mins => p_timeout_minutes),
        assignment_version = v_req.assignment_version + 1
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$function$;

-- ----------------------------------------------------------------------------
-- 7. Administrative Closure: close_request() -> CANCELLED + VERIFICATION_CLOSED audit log
--    Leaves already-VERIFIED accounts and profiles.* 100% intact.
--    Reverts UNDER_REVIEW accounts back to UNVERIFIED.
-- ----------------------------------------------------------------------------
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
BEGIN
    IF NOT administration.staff_has_permission(p_actor_staff_id, 'verification.queue.manage') THEN
        RAISE EXCEPTION 'VERIFICATION_CLOSE_FORBIDDEN: Staff % lacks verification.queue.manage', p_actor_staff_id;
    END IF;

    SELECT * INTO v_req
    FROM verification.requests r
    WHERE r.id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_CLOSE_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF p_expected_assignment_version IS NOT NULL AND v_req.assignment_version <> p_expected_assignment_version THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Assignment version mismatch for request %', p_request_id;
    END IF;

    UPDATE verification.requests
    SET status = 'CANCELLED',
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id;

    SELECT verification_status INTO v_acc_verif_status
    FROM identity.user_portal_accounts
    WHERE id = v_req.portal_account_id
    FOR UPDATE;

    IF v_acc_verif_status = 'UNDER_REVIEW' THEN
        IF v_req.request_type = 'DRIVER' THEN
            UPDATE identity.user_portal_accounts
            SET account_type = 'DRIVER',
                verification_status = 'UNVERIFIED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        ELSE
            UPDATE identity.user_portal_accounts
            SET verification_status = 'UNVERIFIED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        END IF;
    END IF;

    INSERT INTO administration.admin_audit_logs (
        actor_staff_id, permission_used, action_code,
        target_schema, target_table, target_id,
        reason, metadata
    ) VALUES (
        p_actor_staff_id, 'verification.queue.manage', 'VERIFICATION_CLOSED',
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
