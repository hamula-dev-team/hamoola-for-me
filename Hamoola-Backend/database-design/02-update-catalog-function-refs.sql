-- Updated PL/pgSQL functions referencing catalog.license_vehicle_compatibilities
CREATE OR REPLACE FUNCTION fleet.validate_vehicle_driver_assignment()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_vehicle RECORD;
    v_affiliation RECORD;
    v_partner RECORD;
    v_driver RECORD;
    v_is_compatible BOOLEAN;
    v_today_utc DATE := (NOW() AT TIME ZONE 'UTC')::date;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.assignment_status = 'ENDED' AND NEW.assignment_status = 'ACTIVE' THEN
            RAISE EXCEPTION 'Cannot reopen an ENDED vehicle assignment; create a new assignment record instead.';
        END IF;
        IF NEW.vehicle_id IS DISTINCT FROM OLD.vehicle_id
           OR NEW.assignment_type IS DISTINCT FROM OLD.assignment_type
           OR NEW.driver_id IS DISTINCT FROM OLD.driver_id
           OR NEW.affiliation_id IS DISTINCT FROM OLD.affiliation_id
           OR NEW.assigned_by_account_id IS DISTINCT FROM OLD.assigned_by_account_id
           OR NEW.assigned_at IS DISTINCT FROM OLD.assigned_at THEN
            RAISE EXCEPTION 'Immutable assignment binding fields cannot be modified after creation.';
        END IF;
        IF OLD.assignment_status = 'ACTIVE' AND NEW.assignment_status = 'ENDED' THEN
            RETURN NEW;
        END IF;
    END IF;

    SELECT id, portal_account_id, transport_unit_type, registration_expiry_date, operational_status
    INTO v_vehicle
    FROM profiles.vehicles
    WHERE id = NEW.vehicle_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verified vehicle (%) not found.', NEW.vehicle_id;
    END IF;
    IF v_vehicle.operational_status <> 'ACTIVE' THEN
        RAISE EXCEPTION 'Vehicle (%) is not ACTIVE (current status: %).', NEW.vehicle_id, v_vehicle.operational_status;
    END IF;
    IF v_vehicle.registration_expiry_date < v_today_utc THEN
        RAISE EXCEPTION 'Vehicle (%) registration expired on %.', NEW.vehicle_id, v_vehicle.registration_expiry_date;
    END IF;

    SELECT id, portal_account_id, driver_type, license_category, license_expiry_date, operational_status
    INTO v_driver
    FROM profiles.drivers
    WHERE id = NEW.driver_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verified driver (%) not found.', NEW.driver_id;
    END IF;
    IF v_driver.driver_type <> NEW.assignment_type THEN
        RAISE EXCEPTION 'Driver (%) has driver_type %, which does not match assignment_type %.',
            NEW.driver_id, v_driver.driver_type, NEW.assignment_type;
    END IF;
    IF v_driver.operational_status <> 'ACTIVE' THEN
        RAISE EXCEPTION 'Driver (%) is not ACTIVE (current status: %).', NEW.driver_id, v_driver.operational_status;
    END IF;
    IF v_driver.license_expiry_date < v_today_utc THEN
        RAISE EXCEPTION 'Driver (%) license expired on %.', NEW.driver_id, v_driver.license_expiry_date;
    END IF;

    IF NEW.assignment_type = 'FLEET' THEN
        SELECT id, transport_partner_id, driver_id, affiliation_status
        INTO v_affiliation
        FROM fleet.partner_driver_affiliations
        WHERE id = NEW.affiliation_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Partner driver affiliation (%) not found.', NEW.affiliation_id;
        END IF;
        IF v_affiliation.driver_id <> NEW.driver_id THEN
            RAISE EXCEPTION 'Affiliation (%) does not belong to fleet driver (%).', NEW.affiliation_id, NEW.driver_id;
        END IF;
        IF v_affiliation.affiliation_status <> 'ACTIVE' THEN
            RAISE EXCEPTION 'Driver affiliation (%) must be ACTIVE (current status: %).', NEW.affiliation_id, v_affiliation.affiliation_status;
        END IF;

        SELECT id, portal_account_id, operational_status
        INTO v_partner
        FROM profiles.partners
        WHERE id = v_affiliation.transport_partner_id;

        IF NOT FOUND OR v_partner.operational_status <> 'ACTIVE' THEN
            RAISE EXCEPTION 'Transport partner (%) is not ACTIVE.', v_affiliation.transport_partner_id;
        END IF;
        IF v_partner.portal_account_id <> v_vehicle.portal_account_id THEN
            RAISE EXCEPTION 'Vehicle (%) does not belong to the transport partner (%) of this affiliation.', NEW.vehicle_id, v_partner.id;
        END IF;
    ELSIF NEW.assignment_type = 'INDEPENDENT' THEN
        IF v_driver.portal_account_id <> v_vehicle.portal_account_id THEN
            RAISE EXCEPTION 'Vehicle (%) is not owned by independent driver (%).', NEW.vehicle_id, NEW.driver_id;
        END IF;
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM catalog.license_vehicle_compatibilities lvc
        WHERE lvc.license_category = v_driver.license_category
          AND lvc.transport_unit_type = v_vehicle.transport_unit_type
          AND lvc.is_active = TRUE
    )
    INTO v_is_compatible;

    IF NOT v_is_compatible THEN
        RAISE EXCEPTION 'Driver license category (%) is not compatible with vehicle transport unit type (%).',
            v_driver.license_category, v_vehicle.transport_unit_type;
    END IF;

    RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION verification.approve_request(p_request_id uuid, p_staff_id uuid, p_verified_data jsonb DEFAULT NULL::jsonb)
 RETURNS TABLE(request_id uuid, request_type character varying, identity_id uuid, company_id uuid, shipper_id uuid, driver_id uuid, partner_id uuid, vehicle_id uuid)
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc RECORD;
    v_required_perm VARCHAR(60);
    v_now TIMESTAMPTZ := NOW();
    v_now_utc_date DATE := (NOW() AT TIME ZONE 'UTC')::date;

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

    IF p_verified_data IS NOT NULL THEN
        IF jsonb_typeof(p_verified_data) <> 'object' THEN
            RAISE EXCEPTION 'p_verified_data must be a JSON object';
        END IF;

        FOR v_key IN SELECT jsonb_object_keys(p_verified_data)
        LOOP
            IF NOT (v_key = ANY(v_allowed_keys)) THEN
                RAISE EXCEPTION 'Unsupported verified field (%) for % request %',
                    v_key, v_req.request_type, p_request_id;
            END IF;

            IF jsonb_typeof(p_verified_data -> v_key) NOT IN ('string', 'number')
               OR NULLIF(btrim(p_verified_data ->> v_key), '') IS NULL THEN
                RAISE EXCEPTION 'Verified field (%) cannot be empty or non-scalar', v_key;
            END IF;
        END LOOP;
    END IF;

    UPDATE verification.requests
    SET status = 'APPROVED',
        reviewed_by_staff_id = p_staff_id,
        reviewed_at = v_now
    WHERE id = p_request_id;

    -- ========================================================================
    -- Promote / Update by request_type using verified officer payload (or draft fallback)
    -- ========================================================================
    IF v_req.request_type = 'PERSONAL_ID' THEN
        SELECT * INTO v_id_draft FROM verification.id_drafts idr WHERE idr.request_id = p_request_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'id_drafts row missing for PERSONAL_ID request %', p_request_id;
        END IF;

        v_id_first_name  := regexp_replace(btrim(CASE WHEN p_verified_data ? 'first_name'  THEN p_verified_data->>'first_name'  ELSE v_id_draft.first_name  END), '\s+', ' ', 'g');
        v_id_second_name := regexp_replace(btrim(CASE WHEN p_verified_data ? 'second_name' THEN p_verified_data->>'second_name' ELSE v_id_draft.second_name END), '\s+', ' ', 'g');
        v_id_third_name  := regexp_replace(btrim(CASE WHEN p_verified_data ? 'third_name'  THEN p_verified_data->>'third_name'  ELSE v_id_draft.third_name  END), '\s+', ' ', 'g');
        v_id_last_name   := regexp_replace(btrim(CASE WHEN p_verified_data ? 'last_name'   THEN p_verified_data->>'last_name'   ELSE v_id_draft.last_name   END), '\s+', ' ', 'g');
        v_id_doc_type    := upper(btrim(CASE WHEN p_verified_data ? 'id_document_type' THEN p_verified_data->>'id_document_type' ELSE v_id_draft.id_document_type END));
        v_id_nationality := upper(btrim(CASE WHEN p_verified_data ? 'nationality_code' THEN p_verified_data->>'nationality_code' ELSE v_id_draft.nationality_code END));
        v_id_number      := btrim(CASE WHEN p_verified_data ? 'id_number' THEN p_verified_data->>'id_number' ELSE v_id_draft.id_number END);
        v_id_authority   := regexp_replace(btrim(CASE WHEN p_verified_data ? 'id_issuing_authority' THEN p_verified_data->>'id_issuing_authority' ELSE v_id_draft.id_issuing_authority END), '\s+', ' ', 'g');
        v_id_issue_date  := CASE WHEN p_verified_data ? 'id_issue_date'  THEN (p_verified_data->>'id_issue_date')::date  ELSE v_id_draft.id_issue_date  END;
        v_id_expiry_date := CASE WHEN p_verified_data ? 'id_expiry_date' THEN (p_verified_data->>'id_expiry_date')::date ELSE v_id_draft.id_expiry_date END;
        v_id_pob         := regexp_replace(btrim(CASE WHEN p_verified_data ? 'place_of_birth' THEN p_verified_data->>'place_of_birth' ELSE v_id_draft.place_of_birth END), '\s+', ' ', 'g');
        v_id_dob         := CASE WHEN p_verified_data ? 'date_of_birth'  THEN (p_verified_data->>'date_of_birth')::date  ELSE v_id_draft.date_of_birth  END;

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

        IF p_verified_data ? 'driver_type'
           AND upper(btrim(p_verified_data->>'driver_type')) <> v_drv_draft.driver_type THEN
            RAISE EXCEPTION 'driver_type cannot be altered during approval (expected %, got %)',
                v_drv_draft.driver_type, upper(btrim(p_verified_data->>'driver_type'));
        END IF;

        v_drv_license_number   := btrim(CASE WHEN p_verified_data ? 'license_number' THEN p_verified_data->>'license_number' ELSE v_drv_draft.license_number END);
        v_drv_license_category := upper(btrim(CASE WHEN p_verified_data ? 'license_category' THEN p_verified_data->>'license_category' ELSE v_drv_draft.license_category END));
        v_drv_license_expiry   := CASE WHEN p_verified_data ? 'license_expiry_date' THEN (p_verified_data->>'license_expiry_date')::date ELSE v_drv_draft.license_expiry_date END;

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

        IF p_verified_data ? 'company_role'
           AND upper(btrim(p_verified_data->>'company_role')) <> v_cmp_draft.company_role THEN
            RAISE EXCEPTION 'company_role cannot be altered during approval (expected %, got %)',
                v_cmp_draft.company_role, upper(btrim(p_verified_data->>'company_role'));
        END IF;

        v_cmp_name      := regexp_replace(btrim(CASE WHEN p_verified_data ? 'enterprise_name' THEN p_verified_data->>'enterprise_name' ELSE v_cmp_draft.enterprise_name END), '\s+', ' ', 'g');
        v_cmp_cr_number := btrim(CASE WHEN p_verified_data ? 'commercial_registration_number' THEN p_verified_data->>'commercial_registration_number' ELSE v_cmp_draft.commercial_registration_number END);
        v_cmp_cr_expiry := CASE WHEN p_verified_data ? 'cr_expiry_date' THEN (p_verified_data->>'cr_expiry_date')::date ELSE v_cmp_draft.cr_expiry_date END;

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
            v_cmp_tp_license_no  := btrim(CASE WHEN p_verified_data ? 'transport_license_number' THEN p_verified_data->>'transport_license_number' ELSE v_cmp_draft.transport_license_number END);
            v_cmp_tp_license_exp := CASE WHEN p_verified_data ? 'transport_license_expiry_date' THEN (p_verified_data->>'transport_license_expiry_date')::date ELSE v_cmp_draft.transport_license_expiry_date END;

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

        v_veh_plate      := upper(regexp_replace(btrim(CASE WHEN p_verified_data ? 'plate_number' THEN p_verified_data->>'plate_number' ELSE v_veh_draft.plate_number END), '\s+', ' ', 'g'));
        v_veh_unit_type  := upper(btrim(CASE WHEN p_verified_data ? 'transport_unit_type' THEN p_verified_data->>'transport_unit_type' ELSE v_veh_draft.transport_unit_type END));
        v_veh_body_type  := upper(btrim(CASE WHEN p_verified_data ? 'body_type' THEN p_verified_data->>'body_type' ELSE v_veh_draft.body_type END));
        v_veh_max_load   := CASE WHEN p_verified_data ? 'max_load_tons' THEN (p_verified_data->>'max_load_tons')::numeric(6,2) ELSE v_veh_draft.max_load_tons END;
        v_veh_reg_expiry := CASE WHEN p_verified_data ? 'registration_expiry_date' THEN (p_verified_data->>'registration_expiry_date')::date ELSE v_veh_draft.registration_expiry_date END;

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
$function$
;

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

        IF OLD.status IN ('APPROVED', 'REJECTED') AND NEW.status IS DISTINCT FROM OLD.status THEN
            IF NEW.status <> 'DRAFT' OR NEW.attempt_number <> OLD.attempt_number + 1 THEN
                RAISE EXCEPTION 'Closed request (%) can only re-open into DRAFT with attempt_number = %',
                    OLD.status, OLD.attempt_number + 1;
            END IF;
        ELSIF OLD.status = 'CANCELLED' AND NEW.status IS DISTINCT FROM OLD.status THEN
            RAISE EXCEPTION 'Cannot reopen a CANCELLED request';
        ELSE
            IF NEW.attempt_number IS DISTINCT FROM OLD.attempt_number THEN
                RAISE EXCEPTION 'attempt_number can only increment when reopening a REJECTED/APPROVED request into DRAFT';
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

            SELECT COUNT(DISTINCT document_type)
            INTO v_doc_count
            FROM verification.request_documents
            WHERE request_id = NEW.id
              AND document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID');

            IF v_doc_count <> 3 THEN
                RAISE EXCEPTION 'Personal identity documents (ID_FRONT, ID_BACK, SELFIE_WITH_ID) are incomplete on request % (found %/3)',
                    NEW.id, v_doc_count;
            END IF;

        ELSIF NEW.request_type = 'DRIVER' THEN
            SELECT * INTO v_rec FROM verification.driver_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_rec.license_number IS NULL OR length(btrim(v_rec.license_number)) = 0
               OR v_rec.license_category IS NULL
               OR v_rec.license_expiry_date IS NULL THEN
                RAISE EXCEPTION 'DRIVER request % is incomplete for status %', NEW.id, NEW.status;
            END IF;

            IF v_rec.license_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'Driver license is expired (%) at submission date (%)', v_rec.license_expiry_date, v_sub_date;
            END IF;

            SELECT COUNT(DISTINCT document_type)
            INTO v_doc_count
            FROM verification.request_documents
            WHERE request_id = NEW.id
              AND document_type IN ('LICENSE_FRONT', 'LICENSE_BACK');

            IF v_doc_count <> 2 THEN
                RAISE EXCEPTION 'Driver license documents (LICENSE_FRONT, LICENSE_BACK) are incomplete on request % (found %/2)',
                    NEW.id, v_doc_count;
            END IF;

            IF v_rec.driver_type = 'INDEPENDENT' THEN
                IF NOT EXISTS (
                    SELECT 1 FROM verification.request_documents
                    WHERE request_id = NEW.id AND document_type = 'COMMERCIAL_GUARANTEE'
                ) THEN
                    RAISE EXCEPTION 'INDEPENDENT driver request % requires COMMERCIAL_GUARANTEE document', NEW.id;
                END IF;
            END IF;

        ELSIF NEW.request_type = 'COMPANY' THEN
            SELECT * INTO v_rec FROM verification.company_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_rec.enterprise_name IS NULL OR length(btrim(v_rec.enterprise_name)) = 0
               OR v_rec.commercial_registration_number IS NULL OR length(btrim(v_rec.commercial_registration_number)) = 0
               OR v_rec.cr_expiry_date IS NULL THEN
                RAISE EXCEPTION 'COMPANY request % is incomplete for status % (cr_expiry_date required)', NEW.id, NEW.status;
            END IF;

            IF v_rec.cr_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'Commercial registration is expired (%) at submission date (%)', v_rec.cr_expiry_date, v_sub_date;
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
$function$
;

