-- ============================================================================
-- Atomic submission_group_id handling for verification.approve_request
-- Ensures parallel bundles (PERSONAL_ID + DRIVER or PERSONAL_ID + COMPANY)
-- are approved atomically in dependency order (PERSONAL_ID first).
-- ============================================================================

BEGIN;
CREATE OR REPLACE FUNCTION verification._approve_single_request(p_request_id uuid, p_staff_id uuid, p_verified_data jsonb DEFAULT NULL::jsonb, p_expected_assignment_version integer DEFAULT NULL::integer)
 RETURNS TABLE(request_id uuid, request_type character varying, identity_id uuid, company_id uuid, shipper_id uuid, driver_id uuid, partner_id uuid)
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc RECORD;
    v_now TIMESTAMPTZ := NOW();
    v_now_utc_date DATE := (NOW() AT TIME ZONE 'UTC')::date;
    v_verified_input JSONB;

    v_id_draft verification.id_drafts%ROWTYPE;
    v_drv_draft verification.driver_drafts%ROWTYPE;
    v_cmp_draft verification.company_drafts%ROWTYPE;

    v_key TEXT;
    v_allowed_keys TEXT[];
    v_changed_fields JSONB := '{}'::jsonb;
    v_verified_snapshot JSONB := '{}'::jsonb;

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

    v_drv_license_number VARCHAR(50);
    v_drv_license_category VARCHAR(30);
    v_drv_license_expiry DATE;

    v_cmp_name VARCHAR(200);
    v_cmp_cr_number VARCHAR(50);
    v_cmp_cr_expiry DATE;
    v_cmp_tp_license_no VARCHAR(50);
    v_cmp_tp_license_exp DATE;

    v_identity_id UUID;
    v_company_id UUID;
    v_shipper_id UUID;
    v_driver_id UUID;
    v_partner_id UUID;
    v_approved_owner_id UUID;
    v_company_code VARCHAR(20);
    v_is_update BOOLEAN := FALSE;
BEGIN
    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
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

    IF NOT staff.staff_has_permission(p_staff_id, 'verification.manage') THEN
        RAISE EXCEPTION 'Staff member % lacks verification.manage permission for % request %',
            p_staff_id, v_req.request_type, p_request_id;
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
        v_allowed_keys := ARRAY[
            'first_name', 'second_name', 'third_name', 'last_name',
            'id_document_type', 'nationality_code', 'id_number', 'id_issuing_authority',
            'id_issue_date', 'id_expiry_date', 'place_of_birth', 'date_of_birth'
        ];
    ELSIF v_req.request_type = 'DRIVER' THEN
        v_allowed_keys := ARRAY[
            'driver_type', 'license_number', 'license_category', 'license_expiry_date'
        ];
    ELSIF v_req.request_type = 'COMPANY' THEN
        SELECT * INTO v_cmp_draft FROM verification.company_drafts cd WHERE cd.request_id = p_request_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'company_drafts row missing for COMPANY request %', p_request_id;
        END IF;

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

        IF v_id_dob > (v_now_utc_date - INTERVAL '18 years')::date THEN
            RAISE EXCEPTION 'Verified date_of_birth (%) indicates age under 18', v_id_dob;
        END IF;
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
            'first_name', v_id_first_name, 'second_name', v_id_second_name,
            'third_name', v_id_third_name, 'last_name', v_id_last_name,
            'id_document_type', v_id_doc_type, 'nationality_code', v_id_nationality,
            'id_number', v_id_number, 'id_issuing_authority', v_id_authority,
            'id_issue_date', v_id_issue_date, 'id_expiry_date', v_id_expiry_date,
            'place_of_birth', v_id_pob, 'date_of_birth', v_id_dob
        );

        SELECT pi.id INTO v_identity_id FROM profiles.identities pi WHERE pi.user_id = v_req.user_id;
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
            SET source_request_id = p_request_id,
                first_name = v_id_first_name, second_name = v_id_second_name,
                third_name = v_id_third_name, last_name = v_id_last_name,
                id_document_type = v_id_doc_type, nationality_code = v_id_nationality,
                id_number = v_id_number, id_issuing_authority = v_id_authority,
                id_issue_date = v_id_issue_date, id_expiry_date = v_id_expiry_date,
                place_of_birth = v_id_pob, date_of_birth = v_id_dob,
                operational_status = 'ACTIVE', status_reason = NULL,
                approved_by_staff_id = p_staff_id, approved_at = v_now
            WHERE id = v_identity_id;
        END IF;

        IF v_acc.primary_role = 'SHIPPER' THEN
            SELECT s.id INTO v_shipper_id FROM profiles.shippers s WHERE s.portal_account_id = v_req.portal_account_id;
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

        SELECT d.id INTO v_driver_id FROM profiles.drivers d WHERE d.portal_account_id = v_req.portal_account_id;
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

        v_company_id := NULL;
        IF v_cmp_draft.company_role = 'BUSINESS_SHIPPER' THEN
            SELECT s.commercial_entity_id INTO v_company_id
            FROM profiles.shippers s
            WHERE s.portal_account_id = v_req.portal_account_id
            LIMIT 1;
        ELSIF v_cmp_draft.company_role = 'TRANSPORT_PARTNER' THEN
            SELECT p.commercial_entity_id INTO v_company_id
            FROM profiles.partners p
            WHERE p.portal_account_id = v_req.portal_account_id
            LIMIT 1;
        END IF;

        IF v_company_id IS NULL THEN
            SELECT c.id INTO v_company_id FROM profiles.companies c WHERE c.source_request_id = p_request_id;
        END IF;

        IF v_company_id IS NULL THEN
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
            SET source_request_id = p_request_id,
                enterprise_name = v_cmp_name,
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
                operational_status = 'ACTIVE',
                status_reason = NULL,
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
            FROM profiles.partners p WHERE p.portal_account_id = v_req.portal_account_id;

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
    END IF;

    -- Persist approved document archive separately from active verification queue attachments
    v_approved_owner_id := CASE v_req.request_type
        WHEN 'PERSONAL_ID' THEN v_identity_id
        WHEN 'DRIVER' THEN v_driver_id
        WHEN 'COMPANY' THEN v_company_id
        ELSE NULL
    END;

    IF v_approved_owner_id IS NOT NULL THEN
        UPDATE documents.approved_attachments aa
        SET is_current = FALSE,
            superseded_at = v_now,
            updated_at = v_now
        WHERE aa.entity_type = v_req.request_type
          AND aa.owner_id = v_approved_owner_id
          AND aa.is_current = TRUE
          AND (
              aa.document_type IN (
                  SELECT a.document_type FROM documents.attachments a WHERE a.request_id = p_request_id
              )
              OR (
                  v_req.request_type = 'COMPANY'
                  AND aa.document_type IN ('CR_PDF', 'CR_FRONT', 'CR_BACK')
                  AND EXISTS (
                      SELECT 1
                      FROM documents.attachments a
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
            a.id, v_req.request_type, v_approved_owner_id, v_req.user_id, v_req.portal_account_id, p_request_id,
            a.document_type, a.file_storage_key, a.mime_type, a.file_size_bytes,
            CASE a.document_type
                WHEN 'ID_FRONT' THEN v_id_expiry_date
                WHEN 'ID_BACK' THEN v_id_expiry_date
                WHEN 'SELFIE_WITH_ID' THEN v_id_expiry_date
                WHEN 'LICENSE_FRONT' THEN v_drv_license_expiry
                WHEN 'LICENSE_BACK' THEN v_drv_license_expiry
                WHEN 'CR_FRONT' THEN v_cmp_cr_expiry
                WHEN 'CR_BACK' THEN v_cmp_cr_expiry
                WHEN 'CR_PDF' THEN v_cmp_cr_expiry
                WHEN 'TRANSPORT_LICENSE' THEN v_cmp_tp_license_exp
                ELSE NULL
            END,
            TRUE, NULL,
            p_staff_id, v_now, v_now, v_now
        FROM documents.attachments a
        WHERE a.request_id = p_request_id;
    END IF;

    -- Clear active request working attachments after promoting to approved archive
    PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);
    DELETE FROM documents.attachments a WHERE a.request_id = p_request_id;

    INSERT INTO audit.logs (
        actor_type, actor_id, permission_used, action_code,
        target_schema, target_table, target_id,
        metadata
    ) VALUES (
        'STAFF', p_staff_id, 'verification.manage', 'VERIFICATION_APPROVED',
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
            'company_code', v_company_code,
            'has_officer_edits', (v_changed_fields <> '{}'::jsonb),
            'officer_changed_fields', CASE WHEN v_changed_fields <> '{}'::jsonb THEN v_changed_fields ELSE NULL END,
            'verified_snapshot', v_verified_snapshot
        ))
    );

    RETURN QUERY SELECT
        p_request_id,
        v_req.request_type,
        v_identity_id,
        v_company_id,
        v_shipper_id,
        v_driver_id,
        v_partner_id;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.approve_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_verified_data jsonb DEFAULT NULL::jsonb,
    p_expected_assignment_version integer DEFAULT NULL::integer)
 RETURNS TABLE(request_id uuid, request_type character varying, identity_id uuid, company_id uuid, shipper_id uuid, driver_id uuid, partner_id uuid)
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_item RECORD;
    v_res RECORD;
    v_identity_id UUID;
    v_company_id UUID;
    v_shipper_id UUID;
    v_driver_id UUID;
    v_partner_id UUID;
BEGIN
    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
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

    IF NOT staff.staff_has_permission(p_staff_id, 'verification.manage') THEN
        RAISE EXCEPTION 'Staff member % lacks verification.manage permission for % request %',
            p_staff_id, v_req.request_type, p_request_id;
    END IF;

    FOR v_item IN
        SELECT r.id, r.request_type
        FROM verification.requests r
        WHERE r.id = p_request_id
           OR (v_req.submission_group_id IS NOT NULL
               AND r.submission_group_id = v_req.submission_group_id
               AND r.status = 'SUBMITTED')
        ORDER BY CASE r.request_type
            WHEN 'PERSONAL_ID' THEN 1
            WHEN 'DRIVER' THEN 2
            WHEN 'COMPANY' THEN 3
            ELSE 4
        END, r.created_at
        FOR UPDATE OF r
    LOOP
        SELECT * INTO v_res
        FROM verification._approve_single_request(
            v_item.id,
            p_staff_id,
            CASE WHEN v_item.id = p_request_id THEN p_verified_data ELSE NULL END,
            CASE WHEN v_item.id = p_request_id THEN p_expected_assignment_version ELSE NULL END
        );

        v_identity_id := COALESCE(v_res.identity_id, v_identity_id);
        v_company_id  := COALESCE(v_res.company_id, v_company_id);
        v_shipper_id  := COALESCE(v_res.shipper_id, v_shipper_id);
        v_driver_id   := COALESCE(v_res.driver_id, v_driver_id);
        v_partner_id  := COALESCE(v_res.partner_id, v_partner_id);
    END LOOP;

    RETURN QUERY SELECT
        p_request_id,
        v_req.request_type,
        v_identity_id,
        v_company_id,
        v_shipper_id,
        v_driver_id,
        v_partner_id;
END;
$function$;
COMMIT;

