-- Hamoola PostgreSQL 18 Clean Baseline (Shehab 8 Schemas: identity, staff, rbac, settings, audit, profiles, verification, documents)
-- Generated via pg_dump --no-owner --no-privileges (DDL + Reference Data + EF History only; zero personal/test accounts or tokens)

--
-- PostgreSQL database dump
--

\restrict kj6KWBdj9kMlLOB5czndHtFtDvIKN7Fj4rhrXVPeLv5vn4ARND3rMEkjboQeI5H

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: audit; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA audit;


--
-- Name: documents; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA documents;


--
-- Name: identity; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA identity;


--
-- Name: profiles; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA profiles;


--
-- Name: rbac; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA rbac;


--
-- Name: settings; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA settings;


--
-- Name: staff; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA staff;


--
-- Name: verification; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA verification;


--
-- Name: guard_logs_immutable(); Type: FUNCTION; Schema: audit; Owner: -
--

CREATE FUNCTION audit.guard_logs_immutable() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    RAISE EXCEPTION 'audit.logs is append-only and cannot be updated or deleted.';
END;
$$;


--
-- Name: guard_attachment_delete(); Type: FUNCTION; Schema: documents; Owner: -
--

CREATE FUNCTION documents.guard_attachment_delete() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_status VARCHAR(20);
BEGIN
    IF current_setting('hamoola.allow_attachment_cleanup', true) = 'true' THEN
        RETURN OLD;
    END IF;

    SELECT status INTO v_status FROM verification.requests WHERE id = OLD.request_id;
    IF NOT FOUND THEN
        RETURN OLD;
    END IF;

    IF v_status <> 'DRAFT' THEN
        RAISE EXCEPTION 'Cannot delete attachment record when parent request % is in status % (only DRAFT is mutable)',
            OLD.request_id, v_status;
    END IF;

    RETURN OLD;
END;
$$;


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: documents; Owner: -
--

CREATE FUNCTION documents.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;


--
-- Name: validate_attachment(); Type: FUNCTION; Schema: documents; Owner: -
--

CREATE FUNCTION documents.validate_attachment() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_req RECORD;
    v_driver_type VARCHAR(20);
    v_company_role VARCHAR(25);
BEGIN
    NEW.document_type := upper(btrim(NEW.document_type));
    NEW.mime_type     := lower(btrim(NEW.mime_type));

    IF TG_OP = 'UPDATE' THEN
        IF NEW.request_id IS DISTINCT FROM OLD.request_id
           OR NEW.document_type IS DISTINCT FROM OLD.document_type THEN
            RAISE EXCEPTION 'request_id and document_type are immutable on documents.attachments';
        END IF;
    END IF;

    SELECT request_type, status INTO v_req
    FROM verification.requests
    WHERE id = NEW.request_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request % not found for document %', NEW.request_id, NEW.document_type;
    END IF;

    IF v_req.status <> 'DRAFT' THEN
        RAISE EXCEPTION 'Cannot attach or update document % when request % has status % (must be DRAFT)',
            NEW.document_type, NEW.request_id, v_req.status;
    END IF;

    IF v_req.request_type = 'PERSONAL_ID' THEN
        IF NEW.document_type NOT IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID') THEN
            RAISE EXCEPTION 'Document type % is invalid for PERSONAL_ID request', NEW.document_type;
        END IF;

    ELSIF v_req.request_type = 'DRIVER' THEN
        SELECT driver_type INTO v_driver_type FROM verification.driver_drafts WHERE request_id = NEW.request_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Create driver_drafts row before attaching driver documents to DRIVER request %', NEW.request_id;
        END IF;

        IF v_driver_type = 'INDEPENDENT' AND NEW.document_type NOT IN ('LICENSE_FRONT', 'LICENSE_BACK', 'COMMERCIAL_GUARANTEE') THEN
            RAISE EXCEPTION 'Document type % is invalid for INDEPENDENT driver request', NEW.document_type;
        ELSIF v_driver_type = 'FLEET' AND NEW.document_type NOT IN ('LICENSE_FRONT', 'LICENSE_BACK') THEN
            RAISE EXCEPTION 'Document type % is invalid for FLEET driver request', NEW.document_type;
        END IF;

    ELSIF v_req.request_type = 'COMPANY' THEN
        SELECT company_role INTO v_company_role FROM verification.company_drafts WHERE request_id = NEW.request_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Create company_drafts row before attaching company documents to COMPANY request %', NEW.request_id;
        END IF;

        IF v_company_role = 'BUSINESS_SHIPPER' AND NEW.document_type NOT IN ('CR_FRONT', 'CR_BACK', 'CR_PDF', 'TAX_CARD') THEN
            RAISE EXCEPTION 'Document type % is invalid for BUSINESS_SHIPPER company request', NEW.document_type;
        ELSIF v_company_role = 'TRANSPORT_PARTNER' AND NEW.document_type NOT IN ('CR_FRONT', 'CR_BACK', 'CR_PDF', 'TAX_CARD', 'TRANSPORT_LICENSE') THEN
            RAISE EXCEPTION 'Document type % is invalid for TRANSPORT_PARTNER company request', NEW.document_type;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: guard_user_terms_acceptance_immutability(); Type: FUNCTION; Schema: identity; Owner: -
--

CREATE FUNCTION identity.guard_user_terms_acceptance_immutability() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        RAISE EXCEPTION 'identity.user_terms_acceptances records are immutable and cannot be updated';
    END IF;

    IF TG_OP = 'DELETE' THEN
        IF EXISTS (SELECT 1 FROM identity.users WHERE id = OLD.user_id) THEN
            RAISE EXCEPTION 'identity.user_terms_acceptances records cannot be deleted directly while user exists';
        END IF;
        RETURN OLD;
    END IF;

    RETURN NULL;
END;
$$;


--
-- Name: normalize_and_guard_user(); Type: FUNCTION; Schema: identity; Owner: -
--

CREATE FUNCTION identity.normalize_and_guard_user() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_is_verified BOOLEAN := FALSE;
    v_allow_sync TEXT;
BEGIN
    NEW.primary_role := upper(btrim(NEW.primary_role));
    NEW.country_code := btrim(NEW.country_code);
    NEW.phone_number := btrim(NEW.phone_number);

    NEW.first_name  := regexp_replace(btrim(NEW.first_name),  '\s+', ' ', 'g');
    NEW.second_name := regexp_replace(btrim(NEW.second_name), '\s+', ' ', 'g');
    NEW.third_name  := regexp_replace(btrim(NEW.third_name),  '\s+', ' ', 'g');
    NEW.last_name   := regexp_replace(btrim(NEW.last_name),   '\s+', ' ', 'g');

    IF TG_OP = 'UPDATE' THEN
        IF NEW.primary_role IS DISTINCT FROM OLD.primary_role THEN
            RAISE EXCEPTION 'identity.users.primary_role is immutable once created (cannot change from % to %)',
                OLD.primary_role, NEW.primary_role;
        END IF;

        IF NEW.first_name IS DISTINCT FROM OLD.first_name
           OR NEW.second_name IS DISTINCT FROM OLD.second_name
           OR NEW.third_name IS DISTINCT FROM OLD.third_name
           OR NEW.last_name IS DISTINCT FROM OLD.last_name THEN
            SELECT EXISTS (
                SELECT 1
                FROM identity.user_portal_accounts upa
                WHERE upa.user_id = OLD.id
                  AND upa.verification_status = 'VERIFIED'
            ) INTO v_is_verified;

            v_allow_sync := COALESCE(current_setting('hamoola.allow_verified_name_sync', true), '');

            IF v_is_verified AND v_allow_sync <> 'on' THEN
                RAISE EXCEPTION 'Verified user full name cannot be modified directly outside official verification sync';
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: normalize_user_email(); Type: FUNCTION; Schema: identity; Owner: -
--

CREATE FUNCTION identity.normalize_user_email() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.email IS NOT NULL THEN
        NEW.email := NULLIF(btrim(lower(NEW.email)), '');
    END IF;

    IF NEW.email IS NULL THEN
        NEW.email_verified_at := NULL;
    ELSIF TG_OP = 'UPDATE'
      AND NEW.email IS DISTINCT FROM OLD.email
      AND NEW.email_verified_at IS NOT DISTINCT FROM OLD.email_verified_at THEN
        NEW.email_verified_at := NULL;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: propagate_user_status_to_accounts(); Type: FUNCTION; Schema: identity; Owner: -
--

CREATE FUNCTION identity.propagate_user_status_to_accounts() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.global_status = 'DELETED'
       AND OLD.global_status IS DISTINCT FROM NEW.global_status THEN
        UPDATE identity.user_portal_accounts
        SET account_status = 'REVOKED'
        WHERE user_id = NEW.id
          AND account_status <> 'REVOKED';
    END IF;
    RETURN NEW;
END;
$$;


--
-- Name: revoke_refresh_tokens_on_account_freeze(); Type: FUNCTION; Schema: identity; Owner: -
--

CREATE FUNCTION identity.revoke_refresh_tokens_on_account_freeze() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.account_status IS DISTINCT FROM OLD.account_status
       AND NEW.account_status <> 'ACTIVE' THEN
        UPDATE identity.refresh_tokens
        SET revoked_at = COALESCE(revoked_at, GREATEST(clock_timestamp(), created_at)),
            revoke_reason = COALESCE(revoke_reason, 'ACTOR_SUSPENDED')
        WHERE portal_account_id = NEW.id
          AND revoked_at IS NULL;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: revoke_refresh_tokens_on_user_freeze(); Type: FUNCTION; Schema: identity; Owner: -
--

CREATE FUNCTION identity.revoke_refresh_tokens_on_user_freeze() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.global_status IS DISTINCT FROM OLD.global_status
       AND NEW.global_status <> 'ACTIVE' THEN
        UPDATE identity.refresh_tokens
        SET revoked_at = COALESCE(revoked_at, GREATEST(clock_timestamp(), created_at)),
            revoke_reason = COALESCE(revoke_reason, 'ACTOR_SUSPENDED')
        WHERE user_id = NEW.id
          AND revoked_at IS NULL;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: identity; Owner: -
--

CREATE FUNCTION identity.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;


--
-- Name: validate_otp_verification(); Type: FUNCTION; Schema: identity; Owner: -
--

CREATE FUNCTION identity.validate_otp_verification() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_portal_category VARCHAR(20);
    v_allowed_auth_method VARCHAR(20);
    v_portal_active BOOLEAN;
    v_expected_role VARCHAR(20);
    v_existing_user_id UUID;
    v_existing_role VARCHAR(20);
    v_target_user_role VARCHAR(20);
BEGIN
    NEW.portal_code  := upper(btrim(NEW.portal_code));
    NEW.country_code := btrim(NEW.country_code);
    NEW.phone_number := btrim(NEW.phone_number);
    NEW.purpose      := upper(btrim(NEW.purpose));

    SELECT portal_category, allowed_auth_method, is_active
    INTO v_portal_category, v_allowed_auth_method, v_portal_active
    FROM identity.portals
    WHERE code = NEW.portal_code;

    IF NOT FOUND OR NOT v_portal_active OR v_portal_category <> 'TRANSACTIONAL' OR v_allowed_auth_method <> 'PHONE' THEN
        RAISE EXCEPTION 'Portal % is not an active TRANSACTIONAL PHONE portal', NEW.portal_code;
    END IF;

    v_expected_role := CASE NEW.portal_code
        WHEN 'SHIPPER_APP' THEN 'SHIPPER'
        WHEN 'SHIPPER_WEB' THEN 'SHIPPER'
        WHEN 'DRIVER_APP'  THEN 'DRIVER'
        WHEN 'PARTNER_WEB' THEN 'PARTNER'
        ELSE NULL
    END;

    IF v_expected_role IS NULL THEN
        RAISE EXCEPTION 'Portal % does not map to an external transactional role', NEW.portal_code;
    END IF;

    IF NEW.purpose = 'REGISTRATION' THEN
        SELECT id, primary_role
        INTO v_existing_user_id, v_existing_role
        FROM identity.users
        WHERE country_code = NEW.country_code
          AND phone_number = NEW.phone_number
          AND global_status <> 'DELETED';

        IF FOUND AND v_existing_role <> v_expected_role THEN
            RAISE EXCEPTION 'Phone % % already belongs to role %, cannot start REGISTRATION on portal % (role %)',
                NEW.country_code, NEW.phone_number, v_existing_role, NEW.portal_code, v_expected_role;
        END IF;
    END IF;

    IF NEW.purpose IN ('PASSWORD_RESET', 'PHONE_CHANGE', 'DEVICE_VERIFICATION') AND NEW.user_id IS NULL THEN
        RAISE EXCEPTION 'user_id is required for OTP purpose %', NEW.purpose;
    END IF;

    IF NEW.user_id IS NOT NULL THEN
        SELECT primary_role
        INTO v_target_user_role
        FROM identity.users
        WHERE id = NEW.user_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'User % not found for OTP verification', NEW.user_id;
        END IF;

        IF v_target_user_role <> v_expected_role THEN
            RAISE EXCEPTION 'User % primary_role (%) does not match portal % role (%)',
                NEW.user_id, v_target_user_role, NEW.portal_code, v_expected_role;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: validate_user_portal_account(); Type: FUNCTION; Schema: identity; Owner: -
--

CREATE FUNCTION identity.validate_user_portal_account() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_portal_category VARCHAR(20);
    v_allowed_auth_method VARCHAR(20);
    v_portal_active BOOLEAN;
    v_user_role VARCHAR(20);
    v_expected_role VARCHAR(20);
BEGIN
    NEW.portal_code         := upper(btrim(NEW.portal_code));
    NEW.account_type        := upper(btrim(NEW.account_type));
    NEW.verification_status := upper(btrim(NEW.verification_status));
    NEW.account_status      := upper(btrim(NEW.account_status));

    IF TG_OP = 'UPDATE' THEN
        IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
            RAISE EXCEPTION 'identity.user_portal_accounts.user_id is immutable';
        END IF;
        IF NEW.portal_code IS DISTINCT FROM OLD.portal_code THEN
            RAISE EXCEPTION 'identity.user_portal_accounts.portal_code is immutable';
        END IF;
    END IF;

    SELECT portal_category, allowed_auth_method, is_active
    INTO v_portal_category, v_allowed_auth_method, v_portal_active
    FROM identity.portals
    WHERE code = NEW.portal_code;

    IF NOT FOUND OR NOT v_portal_active OR v_portal_category <> 'TRANSACTIONAL' OR v_allowed_auth_method <> 'PHONE' THEN
        RAISE EXCEPTION 'Portal % is not an active TRANSACTIONAL PHONE portal', NEW.portal_code;
    END IF;

    SELECT primary_role
    INTO v_user_role
    FROM identity.users
    WHERE id = NEW.user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User % does not exist', NEW.user_id;
    END IF;

    v_expected_role := CASE NEW.portal_code
        WHEN 'SHIPPER_APP' THEN 'SHIPPER'
        WHEN 'SHIPPER_WEB' THEN 'SHIPPER'
        WHEN 'DRIVER_APP'  THEN 'DRIVER'
        WHEN 'PARTNER_WEB' THEN 'PARTNER'
        ELSE NULL
    END;

    IF v_expected_role IS NULL OR v_user_role <> v_expected_role THEN
        RAISE EXCEPTION 'User % primary_role (%) does not match portal %',
            NEW.user_id, v_user_role, NEW.portal_code;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: validate_user_terms_acceptance(); Type: FUNCTION; Schema: identity; Owner: -
--

CREATE FUNCTION identity.validate_user_terms_acceptance() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_user_role VARCHAR(20);
    v_terms_role VARCHAR(20);
BEGIN
    SELECT primary_role INTO v_user_role
    FROM identity.users
    WHERE id = NEW.user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User % not found', NEW.user_id;
    END IF;

    SELECT target_role INTO v_terms_role
    FROM identity.terms_versions
    WHERE id = NEW.terms_version_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Terms version % not found', NEW.terms_version_id;
    END IF;

    IF v_user_role <> v_terms_role THEN
        RAISE EXCEPTION 'Terms target_role (%) does not match user primary_role (%)',
            v_terms_role, v_user_role;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: profiles; Owner: -
--

CREATE FUNCTION profiles.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN NEW.updated_at := NOW(); RETURN NEW; END; $$;


--
-- Name: validate_driver_profile(); Type: FUNCTION; Schema: profiles; Owner: -
--

CREATE FUNCTION profiles.validate_driver_profile() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_acc RECORD;
    v_id_user UUID;
BEGIN
    SELECT upa.user_id, upa.account_type, u.primary_role
    INTO v_acc
    FROM identity.user_portal_accounts upa
    JOIN identity.users u ON u.id = upa.user_id
    WHERE upa.id = NEW.portal_account_id;

    IF NOT FOUND OR v_acc.primary_role <> 'DRIVER' THEN
        RAISE EXCEPTION 'profiles.drivers requires a DRIVER portal account';
    END IF;

    IF (NEW.driver_type = 'INDEPENDENT' AND v_acc.account_type <> 'DRIVER_INDEPENDENT')
       OR (NEW.driver_type = 'FLEET' AND v_acc.account_type <> 'DRIVER_FLEET') THEN
        RAISE EXCEPTION 'Driver type (%) mismatches portal account_type (%)', NEW.driver_type, v_acc.account_type;
    END IF;

    SELECT user_id INTO v_id_user FROM profiles.identities WHERE id = NEW.personal_identity_id;
    IF NOT FOUND OR v_id_user <> v_acc.user_id THEN
        RAISE EXCEPTION 'personal_identity_id does not belong to portal account user';
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: validate_partner_profile(); Type: FUNCTION; Schema: profiles; Owner: -
--

CREATE FUNCTION profiles.validate_partner_profile() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_acc RECORD;
    v_comp_user UUID;
BEGIN
    SELECT upa.user_id, upa.account_type, u.primary_role
    INTO v_acc
    FROM identity.user_portal_accounts upa
    JOIN identity.users u ON u.id = upa.user_id
    WHERE upa.id = NEW.portal_account_id;

    IF NOT FOUND OR v_acc.primary_role <> 'PARTNER' OR v_acc.account_type <> 'TRANSPORT_PARTNER' THEN
        RAISE EXCEPTION 'profiles.partners requires a PARTNER / TRANSPORT_PARTNER portal account';
    END IF;

    SELECT pi.user_id INTO v_comp_user
    FROM profiles.companies c
    JOIN profiles.identities pi ON pi.id = c.personal_identity_id
    WHERE c.id = NEW.commercial_entity_id;

    IF NOT FOUND OR v_comp_user <> v_acc.user_id THEN
        RAISE EXCEPTION 'commercial_entity_id does not belong to partner portal account user';
    END IF;

    IF EXISTS (SELECT 1 FROM profiles.shippers s WHERE s.commercial_entity_id = NEW.commercial_entity_id) THEN
        RAISE EXCEPTION 'Company % is already bound to profiles.shippers and cannot also back profiles.partners',
            NEW.commercial_entity_id;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: validate_shipper_profile(); Type: FUNCTION; Schema: profiles; Owner: -
--

CREATE FUNCTION profiles.validate_shipper_profile() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_acc RECORD;
    v_id_user UUID;
    v_comp_id_owner UUID;
BEGIN
    SELECT upa.user_id, upa.account_type, u.primary_role
    INTO v_acc
    FROM identity.user_portal_accounts upa
    JOIN identity.users u ON u.id = upa.user_id
    WHERE upa.id = NEW.portal_account_id;

    IF NOT FOUND OR v_acc.primary_role <> 'SHIPPER' THEN
        RAISE EXCEPTION 'profiles.shippers requires a SHIPPER portal account';
    END IF;

    SELECT user_id INTO v_id_user FROM profiles.identities WHERE id = NEW.personal_identity_id;
    IF NOT FOUND OR v_id_user <> v_acc.user_id THEN
        RAISE EXCEPTION 'personal_identity_id does not belong to portal account user';
    END IF;

    IF NEW.shipper_type = 'BUSINESS' THEN
        SELECT personal_identity_id INTO v_comp_id_owner
        FROM profiles.companies
        WHERE id = NEW.commercial_entity_id;

        IF NOT FOUND OR v_comp_id_owner <> NEW.personal_identity_id THEN
            RAISE EXCEPTION 'commercial_entity_id does not belong to shipper personal_identity_id';
        END IF;

        IF EXISTS (SELECT 1 FROM profiles.partners p WHERE p.commercial_entity_id = NEW.commercial_entity_id) THEN
            RAISE EXCEPTION 'Company % is already bound to profiles.partners and cannot also back profiles.shippers',
                NEW.commercial_entity_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: protect_system_role(); Type: FUNCTION; Schema: rbac; Owner: -
--

CREATE FUNCTION rbac.protect_system_role() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
                BEGIN
                    IF TG_OP = 'DELETE' THEN
                        IF OLD.is_system IS TRUE THEN
                            RAISE EXCEPTION 'System role (%) cannot be deleted.', OLD.code;
                        END IF;
                        RETURN OLD;
                    END IF;

                    NEW.code := btrim(upper(NEW.code));
                    NEW.department_code := btrim(upper(NEW.department_code));
                    NEW.name_ar := btrim(NEW.name_ar);
                    NEW.name_en := btrim(NEW.name_en);

                    IF TG_OP = 'UPDATE' AND OLD.is_system IS TRUE THEN
                        IF NEW.code IS DISTINCT FROM OLD.code
                           OR NEW.department_code IS DISTINCT FROM OLD.department_code
                           OR NEW.hierarchy_level IS DISTINCT FROM OLD.hierarchy_level
                           OR NEW.is_system IS DISTINCT FROM OLD.is_system
                           OR NEW.is_active IS NOT TRUE THEN
                            RAISE EXCEPTION 'System role (%) cannot have its code, department, hierarchy level, system flag, or active status modified.', OLD.code;
                        END IF;
                    END IF;

                    RETURN NEW;
                END;
                $$;


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: rbac; Owner: -
--

CREATE FUNCTION rbac.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;


--
-- Name: validate_permission(); Type: FUNCTION; Schema: rbac; Owner: -
--

CREATE FUNCTION rbac.validate_permission() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
                DECLARE
                    v_dept_exists BOOLEAN;
                BEGIN
                    NEW.code := btrim(lower(NEW.code));
                    NEW.department_code := btrim(upper(NEW.department_code));
                    NEW.name_ar := btrim(NEW.name_ar);
                    NEW.name_en := btrim(NEW.name_en);

                    IF TG_OP = 'UPDATE'
                       AND OLD.code IN ('staff.view', 'staff.manage', 'rbac.view', 'rbac.manage', 'settings.view', 'settings.manage', 'audit.view')
                       AND NEW.department_code <> 'EXECUTIVE' THEN
                        RAISE EXCEPTION 'Administrative permission (%) must remain isolated in EXECUTIVE department.', OLD.code;
                    END IF;

                    IF TG_OP = 'UPDATE'
                       AND OLD.code IN ('staff.view', 'staff.manage', 'rbac.view', 'rbac.manage')
                       AND NEW.is_active IS NOT TRUE THEN
                        RAISE EXCEPTION 'Core governance permission (%) cannot be deactivated.', OLD.code;
                    END IF;

                    IF TG_OP = 'INSERT' OR NEW.department_code IS DISTINCT FROM OLD.department_code THEN
                        SELECT EXISTS(SELECT 1 FROM rbac.departments WHERE code = NEW.department_code)
                        INTO v_dept_exists;

                        IF NOT v_dept_exists THEN
                            RAISE EXCEPTION 'Owning department (%) not found.', NEW.department_code;
                        END IF;
                    END IF;

                    RETURN NEW;
                END;
                $$;


--
-- Name: validate_role_permission(); Type: FUNCTION; Schema: rbac; Owner: -
--

CREATE FUNCTION rbac.validate_role_permission() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
                DECLARE
                    v_role RECORD;
                    v_perm RECORD;
                    v_actor_status VARCHAR(20);
                BEGIN
                    IF TG_OP = 'DELETE' THEN
                        IF OLD.role_code = 'SUPER_ADMIN'
                           AND COALESCE(current_setting('hamoola.allow_root_bootstrap', true), '') <> 'on' THEN
                            RAISE EXCEPTION 'SUPER_ADMIN role permissions cannot be modified or revoked.';
                        END IF;
                        RETURN OLD;
                    END IF;

                    NEW.role_code := btrim(upper(NEW.role_code));
                    NEW.permission_code := btrim(lower(NEW.permission_code));

                    IF NEW.role_code = 'SUPER_ADMIN'
                       AND COALESCE(current_setting('hamoola.allow_root_bootstrap', true), '') <> 'on' THEN
                        RAISE EXCEPTION 'SUPER_ADMIN role permissions are system-managed and cannot be modified.';
                    END IF;

                    SELECT code, department_code, is_active
                    INTO v_role
                    FROM rbac.roles
                    WHERE code = NEW.role_code;

                    IF NOT FOUND OR v_role.is_active IS NOT TRUE THEN
                        RAISE EXCEPTION 'Role (%) does not exist or is inactive.', NEW.role_code;
                    END IF;

                    SELECT code, department_code, is_active
                    INTO v_perm
                    FROM rbac.permissions
                    WHERE code = NEW.permission_code;

                    IF NOT FOUND OR v_perm.is_active IS NOT TRUE THEN
                        RAISE EXCEPTION 'Permission (%) does not exist or is inactive.', NEW.permission_code;
                    END IF;

                    IF v_perm.department_code = 'EXECUTIVE' AND v_role.department_code <> 'EXECUTIVE' THEN
                        RAISE EXCEPTION 'Administrative (EXECUTIVE) permission (%) cannot be assigned to non-EXECUTIVE role (%).', NEW.permission_code, NEW.role_code;
                    END IF;

                    IF v_role.department_code = 'EXECUTIVE' AND v_role.code <> 'SUPER_ADMIN' THEN
                        IF v_perm.department_code <> 'EXECUTIVE' OR NEW.permission_code IN ('rbac.view', 'rbac.manage') THEN
                            RAISE EXCEPTION 'Permission (%) is not eligible for role (%) in EXECUTIVE.', NEW.permission_code, NEW.role_code;
                        END IF;
                    END IF;

                    IF NEW.granted_by_staff_id IS NOT NULL THEN
                        SELECT employment_status INTO v_actor_status
                        FROM staff.employees
                        WHERE id = NEW.granted_by_staff_id;

                        IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                            RAISE EXCEPTION 'Granting employee (%) must be ACTIVE.', NEW.granted_by_staff_id;
                        END IF;
                    END IF;

                    RETURN NEW;
                END;
                $$;


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: settings; Owner: -
--

CREATE FUNCTION settings.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;


--
-- Name: get_staff_effective_permissions(uuid); Type: FUNCTION; Schema: staff; Owner: -
--

CREATE FUNCTION staff.get_staff_effective_permissions(p_staff_id uuid) RETURNS TABLE(permission_code character varying, grant_source character varying)
    LANGUAGE plpgsql STABLE
    AS $$
DECLARE
    v_status VARCHAR(20);
BEGIN
    SELECT employment_status INTO v_status
    FROM staff.employees
    WHERE id = p_staff_id;

    IF NOT FOUND OR v_status <> 'ACTIVE' THEN
        RETURN;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM staff.employee_roles er
        JOIN rbac.roles r ON r.code = er.role_code
        WHERE er.staff_id = p_staff_id
          AND er.role_code = 'SUPER_ADMIN'
          AND er.assignment_status = 'ACTIVE'
          AND r.is_active = TRUE
    ) THEN
        RETURN QUERY
        SELECT p.code::VARCHAR(60) AS perm_code, 'ROLE'::VARCHAR(20) AS grant_source
        FROM rbac.permissions p
        WHERE p.is_active = TRUE
        ORDER BY p.code;
        RETURN;
    END IF;

    RETURN QUERY
    WITH role_grants AS (
        SELECT rp.permission_code::VARCHAR(60) AS perm_code, 'ROLE'::VARCHAR(20) AS src
        FROM staff.employee_roles er
        JOIN rbac.roles r ON r.code = er.role_code
        JOIN rbac.role_permissions rp ON rp.role_code = r.code
        JOIN rbac.permissions p ON p.code = rp.permission_code
        WHERE er.staff_id = p_staff_id
          AND er.assignment_status = 'ACTIVE'
          AND r.is_active = TRUE
          AND p.is_active = TRUE
    ),
    direct_grants AS (
        SELECT ep.permission_code::VARCHAR(60) AS perm_code, 'DIRECT'::VARCHAR(20) AS src
        FROM staff.employee_permissions ep
        JOIN rbac.permissions p ON p.code = ep.permission_code
        WHERE ep.staff_id = p_staff_id
          AND ep.assignment_status = 'ACTIVE'
          AND ep.effect = 'ALLOW'
          AND p.is_active = TRUE
    ),
    combined AS (
        SELECT perm_code, src FROM role_grants
        UNION ALL
        SELECT perm_code, src FROM direct_grants
    )
    SELECT c.perm_code, MIN(c.src)::VARCHAR(20) AS grant_source
    FROM combined c
    WHERE NOT EXISTS (
        SELECT 1
        FROM staff.employee_permissions deny_ep
        WHERE deny_ep.staff_id = p_staff_id
          AND deny_ep.permission_code = c.perm_code
          AND deny_ep.assignment_status = 'ACTIVE'
          AND deny_ep.effect = 'DENY'
    )
    GROUP BY c.perm_code
    ORDER BY c.perm_code;
END;
$$;


--
-- Name: get_staff_hierarchy_level(uuid); Type: FUNCTION; Schema: staff; Owner: -
--

CREATE FUNCTION staff.get_staff_hierarchy_level(p_staff_id uuid) RETURNS smallint
    LANGUAGE sql STABLE
    AS $$
                    SELECT COALESCE(MAX(r.hierarchy_level), 0)::smallint
                    FROM staff.employee_roles er
                    JOIN staff.employees e ON e.id = er.staff_id
                    JOIN rbac.roles r ON r.code = er.role_code
                    WHERE er.staff_id = p_staff_id
                      AND er.assignment_status = 'ACTIVE'
                      AND e.employment_status = 'ACTIVE'
                      AND r.is_active = TRUE;
                $$;


--
-- Name: is_super_admin(uuid); Type: FUNCTION; Schema: staff; Owner: -
--

CREATE FUNCTION staff.is_super_admin(p_staff_id uuid) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
    SELECT EXISTS (
        SELECT 1
        FROM staff.employee_roles er
        JOIN staff.employees e ON e.id = er.staff_id
        WHERE er.staff_id = p_staff_id
          AND er.role_code = 'SUPER_ADMIN'
          AND er.assignment_status = 'ACTIVE'
          AND e.employment_status = 'ACTIVE'
    );
$$;


--
-- Name: propagate_employee_status(); Type: FUNCTION; Schema: staff; Owner: -
--

CREATE FUNCTION staff.propagate_employee_status() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.employment_status IS DISTINCT FROM OLD.employment_status
       AND NEW.employment_status <> 'ACTIVE' THEN
        UPDATE staff.refresh_tokens
        SET revoked_at = COALESCE(revoked_at, GREATEST(clock_timestamp(), created_at)),
            revoke_reason = COALESCE(revoke_reason, 'ACTOR_SUSPENDED')
        WHERE staff_id = NEW.id
          AND revoked_at IS NULL;
    END IF;

    IF NEW.employment_status = 'TERMINATED'
       AND OLD.employment_status IS DISTINCT FROM NEW.employment_status THEN
        UPDATE staff.employee_roles
        SET assignment_status = 'REVOKED',
            revoked_by_staff_id = NEW.terminated_by_staff_id,
            revoked_at = GREATEST(NOW(), assigned_at)
        WHERE staff_id = NEW.id
          AND assignment_status = 'ACTIVE';

        UPDATE staff.employee_permissions
        SET assignment_status = 'REVOKED',
            revoked_by_staff_id = NEW.terminated_by_staff_id,
            revoked_at = GREATEST(NOW(), granted_at)
        WHERE staff_id = NEW.id
          AND assignment_status = 'ACTIVE';
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: staff; Owner: -
--

CREATE FUNCTION staff.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;


--
-- Name: staff_has_permission(uuid, character varying); Type: FUNCTION; Schema: staff; Owner: -
--

CREATE FUNCTION staff.staff_has_permission(p_staff_id uuid, p_permission_code character varying) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
    SELECT EXISTS (
        SELECT 1
        FROM staff.get_staff_effective_permissions(p_staff_id) ep
        WHERE ep.permission_code = btrim(lower(p_permission_code))
    );
$$;


--
-- Name: validate_employee(); Type: FUNCTION; Schema: staff; Owner: -
--

CREATE FUNCTION staff.validate_employee() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_dept_active BOOLEAN;
    v_actor_status VARCHAR(20);
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.is_system_protected IS TRUE THEN
            RAISE EXCEPTION 'System-protected root employee (%) cannot be deleted.', OLD.employee_code;
        END IF;
        RETURN OLD;
    END IF;

    NEW.employee_code   := btrim(upper(NEW.employee_code));
    NEW.department_code := btrim(upper(NEW.department_code));
    NEW.email           := btrim(lower(NEW.email));
    NEW.full_name_ar    := btrim(NEW.full_name_ar);
    NEW.full_name_en    := btrim(NEW.full_name_en);

    IF TG_OP = 'INSERT' THEN
        IF NEW.is_system_protected IS TRUE
           AND COALESCE(current_setting('hamoola.allow_root_bootstrap', true), '') <> 'on' THEN
            RAISE EXCEPTION 'Creating a system-protected root employee requires bootstrap privilege.';
        END IF;

        IF NEW.created_by_staff_id IS NULL AND NEW.is_system_protected IS NOT TRUE THEN
            RAISE EXCEPTION 'created_by_staff_id is required for non-root employees.';
        END IF;

        IF NEW.created_by_staff_id IS NOT NULL THEN
            SELECT employment_status INTO v_actor_status
            FROM staff.employees
            WHERE id = NEW.created_by_staff_id;

            IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                RAISE EXCEPTION 'Creator employee (%) must be ACTIVE.', NEW.created_by_staff_id;
            END IF;

            IF NOT staff.staff_has_permission(NEW.created_by_staff_id, 'staff.manage') THEN
                RAISE EXCEPTION 'Creator employee (%) lacks staff.manage permission.', NEW.created_by_staff_id;
            END IF;

            IF NEW.department_code = 'EXECUTIVE' AND NOT staff.is_super_admin(NEW.created_by_staff_id) THEN
                RAISE EXCEPTION 'Only SUPER_ADMIN can create employees in EXECUTIVE department.';
            END IF;
        END IF;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.is_system_protected IS DISTINCT FROM OLD.is_system_protected
           AND COALESCE(current_setting('hamoola.allow_root_bootstrap', true), '') <> 'on' THEN
            RAISE EXCEPTION 'The is_system_protected flag cannot be modified.';
        END IF;

        IF OLD.is_system_protected IS TRUE AND (NEW.employment_status <> 'ACTIVE' OR NEW.department_code <> 'EXECUTIVE') THEN
            RAISE EXCEPTION 'System-protected root employee (%) must remain ACTIVE inside EXECUTIVE.', OLD.employee_code;
        END IF;

        IF OLD.employment_status = 'TERMINATED' AND NEW.employment_status <> 'TERMINATED' THEN
            RAISE EXCEPTION 'Cannot reopen a TERMINATED employee record; create a new record instead.';
        END IF;
    END IF;

    IF TG_OP = 'INSERT' OR NEW.department_code IS DISTINCT FROM OLD.department_code THEN
        SELECT is_active INTO v_dept_active
        FROM rbac.departments
        WHERE code = NEW.department_code;

        IF NOT FOUND OR v_dept_active IS NOT TRUE THEN
            RAISE EXCEPTION 'Department (%) is inactive and cannot accept assignments.', NEW.department_code;
        END IF;
    END IF;

    IF NEW.employment_status = 'TERMINATED'
       AND (TG_OP = 'INSERT' OR OLD.employment_status IS DISTINCT FROM 'TERMINATED') THEN
        SELECT employment_status INTO v_actor_status
        FROM staff.employees
        WHERE id = NEW.terminated_by_staff_id;

        IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
            RAISE EXCEPTION 'Terminating actor employee (%) must be ACTIVE.', NEW.terminated_by_staff_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: validate_employee_permission(); Type: FUNCTION; Schema: staff; Owner: -
--

CREATE FUNCTION staff.validate_employee_permission() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
                DECLARE
                    v_staff RECORD;
                    v_perm RECORD;
                    v_actor_status VARCHAR(20);
                BEGIN
                    NEW.permission_code := btrim(lower(NEW.permission_code));
                    NEW.effect := btrim(upper(COALESCE(NEW.effect, 'ALLOW')));

                    SELECT id, department_code, employment_status, is_system_protected
                    INTO v_staff
                    FROM staff.employees
                    WHERE id = NEW.staff_id;

                    IF NOT FOUND THEN
                        RAISE EXCEPTION 'Employee (%) not found.', NEW.staff_id;
                    END IF;

                    IF TG_OP = 'UPDATE' THEN
                        IF OLD.assignment_status = 'REVOKED' AND NEW.assignment_status = 'ACTIVE' THEN
                            RAISE EXCEPTION 'Cannot reopen a REVOKED permission grant; create a new record instead.';
                        END IF;

                        IF NEW.staff_id IS DISTINCT FROM OLD.staff_id
                           OR NEW.permission_code IS DISTINCT FROM OLD.permission_code
                           OR NEW.effect IS DISTINCT FROM OLD.effect
                           OR NEW.granted_by_staff_id IS DISTINCT FROM OLD.granted_by_staff_id
                           OR NEW.granted_at IS DISTINCT FROM OLD.granted_at THEN
                            RAISE EXCEPTION 'Immutable employee permission grant fields cannot be modified after creation.';
                        END IF;
                    END IF;

                    IF TG_OP = 'INSERT' THEN
                        IF v_staff.is_system_protected IS TRUE THEN
                            RAISE EXCEPTION 'Permissions on protected root SUPER_ADMIN account cannot be modified.';
                        END IF;

                        IF v_staff.employment_status IN ('SUSPENDED', 'TERMINATED') THEN
                            RAISE EXCEPTION 'Cannot modify permissions for employee (%) with status (%).', NEW.staff_id, v_staff.employment_status;
                        END IF;

                        IF NEW.effect = 'ALLOW' AND NEW.granted_by_staff_id = NEW.staff_id THEN
                            RAISE EXCEPTION 'Employee (%) cannot grant permissions to themselves.', NEW.staff_id;
                        END IF;

                        SELECT employment_status INTO v_actor_status
                        FROM staff.employees
                        WHERE id = NEW.granted_by_staff_id;

                        IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                            RAISE EXCEPTION 'Acting employee (%) must be an ACTIVE employee.', NEW.granted_by_staff_id;
                        END IF;

                        SELECT code, department_code, is_active
                        INTO v_perm
                        FROM rbac.permissions
                        WHERE code = NEW.permission_code;

                        IF NOT FOUND THEN
                            RAISE EXCEPTION 'Permission (%) does not exist.', NEW.permission_code;
                        END IF;

                        IF NEW.effect = 'ALLOW' AND v_perm.is_active IS NOT TRUE THEN
                            RAISE EXCEPTION 'Permission (%) is inactive.', NEW.permission_code;
                        END IF;

                        IF v_perm.department_code = 'EXECUTIVE' AND v_staff.department_code <> 'EXECUTIVE' THEN
                            RAISE EXCEPTION 'Administrative (EXECUTIVE) permission (%) cannot be assigned outside EXECUTIVE department.', NEW.permission_code;
                        END IF;

                        IF v_staff.department_code = 'EXECUTIVE' THEN
                            IF v_perm.department_code <> 'EXECUTIVE' OR NEW.permission_code IN ('rbac.view', 'rbac.manage') THEN
                                RAISE EXCEPTION 'Permission (%) cannot be assigned directly inside EXECUTIVE department.', NEW.permission_code;
                            END IF;
                        END IF;

                        IF NOT staff.is_super_admin(NEW.granted_by_staff_id) THEN
                            IF v_staff.department_code = 'EXECUTIVE'
                               OR staff.get_staff_hierarchy_level(NEW.staff_id) >= staff.get_staff_hierarchy_level(NEW.granted_by_staff_id) THEN
                                RAISE EXCEPTION 'Non-SuperAdmin actor (%) cannot modify permissions for employee (%).',
                                    NEW.granted_by_staff_id, NEW.staff_id;
                            END IF;

                            IF v_perm.department_code <> v_staff.department_code THEN
                                RAISE EXCEPTION 'Non-SuperAdmin actor (%) can only manage permissions within employee department (%).',
                                    NEW.granted_by_staff_id, v_staff.department_code;
                            END IF;
                        END IF;
                    END IF;

                    IF NEW.assignment_status = 'REVOKED'
                       AND (TG_OP = 'INSERT' OR OLD.assignment_status IS DISTINCT FROM 'REVOKED') THEN
                        IF NEW.revoked_by_staff_id IS NOT NULL THEN
                            SELECT employment_status INTO v_actor_status
                            FROM staff.employees
                            WHERE id = NEW.revoked_by_staff_id;

                            IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                                RAISE EXCEPTION 'Revoking actor (%) must be an ACTIVE employee.', NEW.revoked_by_staff_id;
                            END IF;

                            IF v_staff.employment_status <> 'TERMINATED'
                               AND staff.is_super_admin(OLD.granted_by_staff_id)
                               AND NOT staff.is_super_admin(NEW.revoked_by_staff_id) THEN
                                RAISE EXCEPTION 'Permission (%) granted or denied by SUPER_ADMIN cannot be revoked by non-SuperAdmin actor.', OLD.permission_code;
                            END IF;
                        END IF;
                    END IF;

                    RETURN NEW;
                END;
                $$;


--
-- Name: validate_employee_role(); Type: FUNCTION; Schema: staff; Owner: -
--

CREATE FUNCTION staff.validate_employee_role() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
                DECLARE
                    v_role RECORD;
                    v_staff RECORD;
                    v_actor_status VARCHAR(20);
                BEGIN
                    IF TG_OP = 'DELETE' THEN
                        SELECT id, is_system_protected INTO v_staff FROM staff.employees WHERE id = OLD.staff_id;
                        IF FOUND AND v_staff.is_system_protected IS TRUE AND OLD.role_code = 'SUPER_ADMIN' THEN
                            RAISE EXCEPTION 'Cannot delete SUPER_ADMIN role from system-protected root employee.';
                        END IF;
                        RETURN OLD;
                    END IF;

                    NEW.role_code := btrim(upper(NEW.role_code));

                    SELECT id, department_code, employment_status, is_system_protected
                    INTO v_staff
                    FROM staff.employees
                    WHERE id = NEW.staff_id;

                    IF NOT FOUND THEN
                        RAISE EXCEPTION 'Employee (%) not found.', NEW.staff_id;
                    END IF;

                    IF TG_OP = 'UPDATE' THEN
                        IF OLD.assignment_status = 'REVOKED' AND NEW.assignment_status = 'ACTIVE' THEN
                            RAISE EXCEPTION 'Cannot reopen a REVOKED role assignment; create a new record instead.';
                        END IF;

                        IF NEW.staff_id IS DISTINCT FROM OLD.staff_id
                           OR NEW.role_code IS DISTINCT FROM OLD.role_code
                           OR NEW.assigned_by_staff_id IS DISTINCT FROM OLD.assigned_by_staff_id
                           OR NEW.assigned_at IS DISTINCT FROM OLD.assigned_at THEN
                            RAISE EXCEPTION 'Immutable employee role assignment fields cannot be modified after creation.';
                        END IF;
                    END IF;

                    IF TG_OP = 'INSERT' THEN
                        IF NEW.role_code = 'SUPER_ADMIN'
                           AND COALESCE(current_setting('hamoola.allow_root_bootstrap', true), '') <> 'on' THEN
                            RAISE EXCEPTION 'Assigning SUPER_ADMIN role is forbidden; only one root SUPER_ADMIN can exist.';
                        END IF;

                        SELECT code, department_code, hierarchy_level, is_active
                        INTO v_role
                        FROM rbac.roles
                        WHERE code = NEW.role_code;

                        IF NOT FOUND OR v_role.is_active IS NOT TRUE THEN
                            RAISE EXCEPTION 'Role (%) does not exist or is inactive.', NEW.role_code;
                        END IF;

                        IF v_role.department_code <> v_staff.department_code THEN
                            RAISE EXCEPTION 'Role (%) belongs to department (%) and cannot be assigned to employee in (%).',
                                NEW.role_code, v_role.department_code, v_staff.department_code;
                        END IF;

                        IF v_staff.employment_status IN ('SUSPENDED', 'TERMINATED') THEN
                            RAISE EXCEPTION 'Cannot assign roles to employee (%) with status (%).', NEW.staff_id, v_staff.employment_status;
                        END IF;

                        IF NEW.assigned_by_staff_id IS NULL AND v_staff.is_system_protected IS NOT TRUE THEN
                            RAISE EXCEPTION 'assigned_by_staff_id is required for non-root employee role assignments.';
                        END IF;

                        IF NEW.assigned_by_staff_id IS NOT NULL THEN
                            IF NEW.assigned_by_staff_id = NEW.staff_id THEN
                                RAISE EXCEPTION 'Employee (%) cannot assign roles to themselves.', NEW.staff_id;
                            END IF;

                            SELECT employment_status INTO v_actor_status FROM staff.employees WHERE id = NEW.assigned_by_staff_id;
                            IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                                RAISE EXCEPTION 'Assigning actor (%) must be an ACTIVE employee.', NEW.assigned_by_staff_id;
                            END IF;

                            IF NOT staff.is_super_admin(NEW.assigned_by_staff_id) THEN
                                IF v_role.department_code = 'EXECUTIVE'
                                   OR v_role.hierarchy_level >= staff.get_staff_hierarchy_level(NEW.assigned_by_staff_id) THEN
                                    RAISE EXCEPTION 'Non-SuperAdmin actor (%) cannot assign executive or peer/higher role (%).',
                                        NEW.assigned_by_staff_id, NEW.role_code;
                                END IF;
                            END IF;
                        END IF;
                    END IF;

                    IF NEW.assignment_status = 'REVOKED'
                       AND (TG_OP = 'INSERT' OR OLD.assignment_status IS DISTINCT FROM 'REVOKED') THEN
                        IF v_staff.is_system_protected IS TRUE AND NEW.role_code = 'SUPER_ADMIN' THEN
                            RAISE EXCEPTION 'Cannot revoke SUPER_ADMIN role from system-protected root employee.';
                        END IF;

                        IF NEW.revoked_by_staff_id IS NOT NULL THEN
                            SELECT employment_status INTO v_actor_status FROM staff.employees WHERE id = NEW.revoked_by_staff_id;
                            IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                                RAISE EXCEPTION 'Revoking actor (%) must be an ACTIVE employee.', NEW.revoked_by_staff_id;
                            END IF;
                        END IF;
                    END IF;

                    RETURN NEW;
                END;
                $$;


--
-- Name: acknowledge_staff_notice(uuid, uuid); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.acknowledge_staff_notice(p_staff_id uuid, p_request_id uuid) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_cleared INTEGER := 0;
BEGIN
    UPDATE verification.staff_queue_restrictions
    SET pending_notice_type = NULL
    WHERE staff_id = p_staff_id
      AND request_id = p_request_id
      AND pending_notice_type IS NOT NULL;

    GET DIAGNOSTICS v_cleared = ROW_COUNT;
    RETURN COALESCE(v_cleared, 0);
END;
$$;


--
-- Name: approve_request(uuid, uuid, jsonb, integer); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.approve_request(p_request_id uuid, p_staff_id uuid, p_verified_data jsonb DEFAULT NULL::jsonb, p_expected_assignment_version integer DEFAULT NULL::integer) RETURNS TABLE(request_id uuid, request_type character varying, identity_id uuid, company_id uuid, shipper_id uuid, driver_id uuid, partner_id uuid)
    LANGUAGE plpgsql
    AS $$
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

        SELECT c.id INTO v_company_id FROM profiles.companies c WHERE c.source_request_id = p_request_id;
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
        INSERT INTO documents.approved_attachments (
            id, entity_type, owner_id, user_id, portal_account_id, source_request_id,
            document_type, file_storage_key, mime_type, file_size_bytes,
            approved_by_staff_id, approved_at, created_at, updated_at
        )
        SELECT
            a.id, v_req.request_type, v_approved_owner_id, v_req.user_id, v_req.portal_account_id, p_request_id,
            a.document_type, a.file_storage_key, a.mime_type, a.file_size_bytes,
            p_staff_id, v_now, v_now, v_now
        FROM documents.attachments a
        WHERE a.request_id = p_request_id
        ON CONFLICT (entity_type, owner_id, document_type) DO UPDATE SET
            source_request_id = EXCLUDED.source_request_id,
            file_storage_key = EXCLUDED.file_storage_key,
            mime_type = EXCLUDED.mime_type,
            file_size_bytes = EXCLUDED.file_size_bytes,
            approved_by_staff_id = EXCLUDED.approved_by_staff_id,
            approved_at = EXCLUDED.approved_at,
            updated_at = v_now;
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
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: requests; Type: TABLE; Schema: verification; Owner: -
--

CREATE TABLE verification.requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    portal_account_id uuid NOT NULL,
    request_type character varying(20) NOT NULL,
    submission_group_id uuid,
    attempt_number smallint DEFAULT 1 NOT NULL,
    status character varying(20) DEFAULT 'DRAFT'::character varying NOT NULL,
    submitted_at timestamp with time zone,
    reviewed_by_staff_id uuid,
    reviewed_at timestamp with time zone,
    rejection_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    assigned_staff_id uuid,
    assigned_at timestamp with time zone,
    assignment_expires_at timestamp with time zone,
    assignment_version integer DEFAULT 0 NOT NULL,
    review_draft_data jsonb,
    review_draft_notes text,
    CONSTRAINT chk_requests_assignment_consistency CHECK ((((assigned_staff_id IS NULL) AND (assigned_at IS NULL) AND (assignment_expires_at IS NULL)) OR ((assigned_staff_id IS NOT NULL) AND ((status)::text = 'SUBMITTED'::text) AND (assigned_at IS NOT NULL) AND (assignment_expires_at IS NOT NULL) AND (assignment_expires_at > assigned_at)))),
    CONSTRAINT chk_requests_assignment_version_non_neg CHECK ((assignment_version >= 0)),
    CONSTRAINT chk_requests_attempt_positive CHECK ((attempt_number >= 1)),
    CONSTRAINT chk_requests_rejection_reason CHECK (((((status)::text = 'REJECTED'::text) AND (rejection_reason IS NOT NULL) AND (length(btrim(rejection_reason)) > 0)) OR (((status)::text <> 'REJECTED'::text) AND (rejection_reason IS NULL)))),
    CONSTRAINT chk_requests_review_draft_data_object CHECK (((review_draft_data IS NULL) OR (jsonb_typeof(review_draft_data) = 'object'::text))),
    CONSTRAINT chk_requests_reviewed_lifecycle CHECK (((((status)::text = ANY ((ARRAY['APPROVED'::character varying, 'REJECTED'::character varying])::text[])) AND (reviewed_at IS NOT NULL) AND (reviewed_by_staff_id IS NOT NULL) AND (reviewed_at >= submitted_at)) OR (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'SUBMITTED'::character varying, 'CANCELLED'::character varying])::text[])) AND (reviewed_at IS NULL) AND (reviewed_by_staff_id IS NULL)))),
    CONSTRAINT chk_requests_status CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'SUBMITTED'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'CANCELLED'::character varying])::text[]))),
    CONSTRAINT chk_requests_submitted_timestamp CHECK (((((status)::text = 'DRAFT'::text) AND (submitted_at IS NULL)) OR (((status)::text = ANY ((ARRAY['SUBMITTED'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])) AND (submitted_at IS NOT NULL)) OR ((status)::text = 'CANCELLED'::text))),
    CONSTRAINT chk_requests_type CHECK (((request_type)::text = ANY (ARRAY['PERSONAL_ID'::text, 'DRIVER'::text, 'COMPANY'::text]))),
    CONSTRAINT chk_requests_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: begin_request_update(uuid, uuid); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.begin_request_update(p_request_id uuid, p_user_id uuid) RETURNS verification.requests
    LANGUAGE plpgsql
    AS $$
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
$$;


--
-- Name: clear_cooldown_on_request_finalized(); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.clear_cooldown_on_request_finalized() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF OLD.status = 'SUBMITTED' AND NEW.status IN ('APPROVED', 'REJECTED', 'CANCELLED') THEN
        UPDATE verification.staff_queue_restrictions
        SET blocked_until = NULL
        WHERE request_id = NEW.id
          AND blocked_until IS NOT NULL;
    END IF;
    RETURN NEW;
END;
$$;


--
-- Name: close_request(uuid, uuid, text, integer); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.close_request(p_request_id uuid, p_actor_staff_id uuid, p_closure_reason text DEFAULT NULL::text, p_expected_assignment_version integer DEFAULT NULL::integer) RETURNS uuid
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc_verif_status VARCHAR(25);
    v_clean_reason TEXT := NULLIF(btrim(p_closure_reason), '');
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

    UPDATE verification.requests
    SET status = 'CANCELLED',
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id;

    -- Closed request attachments are discarded cleanly
    PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);
    DELETE FROM documents.attachments WHERE request_id = p_request_id;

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
$$;


--
-- Name: generate_partner_company_code(); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.generate_partner_company_code() RETURNS character varying
    LANGUAGE plpgsql
    AS $$
DECLARE
    c_alphabet CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_bytes BYTEA;
    v_suffix TEXT;
    v_code VARCHAR(20);
    i INTEGER;
BEGIN
    LOOP
        v_bytes := gen_random_bytes(8);
        v_suffix := '';
        FOR i IN 0..7 LOOP
            v_suffix := v_suffix || substr(c_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
        END LOOP;
        v_code := 'HML-TP-' || v_suffix;

        EXIT WHEN NOT EXISTS (
            SELECT 1 FROM profiles.partners p WHERE p.company_code = v_code
        );
    END LOOP;

    RETURN v_code;
END;
$$;


--
-- Name: get_cooldown_minutes(); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.get_cooldown_minutes() RETURNS integer
    LANGUAGE plpgsql STABLE
    AS $$
DECLARE
    v_val INTEGER;
BEGIN
    SELECT NULLIF(btrim(value_text), '')::integer
    INTO v_val
    FROM settings.entries
    WHERE key = 'verification.queue.cooldown_minutes';

    RETURN LEAST(GREATEST(COALESCE(v_val, 5), 0), 120);
EXCEPTION
    WHEN OTHERS THEN
        RETURN 5;
END;
$$;


--
-- Name: guard_draft_child_delete(); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.guard_draft_child_delete() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_status VARCHAR(20);
BEGIN
    SELECT status INTO v_status
    FROM verification.requests
    WHERE id = OLD.request_id;

    -- Allow ON DELETE CASCADE when parent DRAFT request itself was just deleted
    IF NOT FOUND THEN
        RETURN OLD;
    END IF;

    IF v_status <> 'DRAFT' THEN
        RAISE EXCEPTION 'Cannot delete % record when parent request % is in status % (only DRAFT is mutable)',
            TG_TABLE_NAME, OLD.request_id, v_status;
    END IF;

    RETURN OLD;
END;
$$;


--
-- Name: guard_requests_delete(); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.guard_requests_delete() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF OLD.status <> 'DRAFT' OR OLD.attempt_number > 1 THEN
        RAISE EXCEPTION 'Cannot delete verification request % (status: %, attempt: %)',
            OLD.id, OLD.status, OLD.attempt_number;
    END IF;
    RETURN OLD;
END;
$$;


--
-- Name: pick_request(uuid, uuid, integer, integer, boolean); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.pick_request(p_request_id uuid, p_staff_id uuid, p_timeout_minutes integer, p_max_active integer, p_ignore_max_limit boolean DEFAULT false) RETURNS verification.requests
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_cooldown_minutes INTEGER := verification.get_cooldown_minutes();
    v_blocked_until TIMESTAMPTZ := NULL;
    v_active_count INTEGER;
    v_is_super_admin BOOLEAN := staff.is_super_admin(p_staff_id);
BEGIN
    IF p_timeout_minutes IS NULL OR p_timeout_minutes < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_TIMEOUT: timeout must be >= 1 minute';
    END IF;
    IF p_max_active IS NULL OR p_max_active < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_MAX_ACTIVE: max_active must be >= 1';
    END IF;

    IF NOT staff.staff_has_permission(p_staff_id, 'verification.manage') THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_FORBIDDEN: Employee % lacks verification.manage', p_staff_id;
    END IF;

    IF v_cooldown_minutes > 0 THEN
        v_blocked_until := v_now + make_interval(mins => v_cooldown_minutes);
    END IF;

    -- Flush expired assignments belonging to this request or this caller before evaluating lock/max
    WITH expired_local AS (
        SELECT r.id, r.assigned_staff_id AS prev_staff_id
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id IS NOT NULL
          AND r.assignment_expires_at <= v_now
          AND (r.id = p_request_id OR r.assigned_staff_id = p_staff_id)
        FOR UPDATE OF r
    ),
    updated_local AS (
        UPDATE verification.requests r
        SET assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = r.assignment_version + 1,
            review_draft_data = NULL,
            review_draft_notes = NULL
        FROM expired_local el
        WHERE r.id = el.id
        RETURNING el.id AS request_id, el.prev_staff_id
    )
    INSERT INTO verification.staff_queue_restrictions (
        request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
    )
    SELECT
        ul.request_id,
        ul.prev_staff_id,
        v_blocked_until,
        'EXPIRED',
        'EXPIRED',
        v_now
    FROM updated_local ul
    WHERE NOT staff.is_super_admin(ul.prev_staff_id)
    ON CONFLICT (request_id, staff_id) DO UPDATE SET
        blocked_until = EXCLUDED.blocked_until,
        reason_code = EXCLUDED.reason_code,
        pending_notice_type = EXCLUDED.pending_notice_type,
        notice_created_at = EXCLUDED.notice_created_at,
        updated_at = v_now;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;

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

    IF NOT v_is_super_admin THEN
        IF EXISTS (
            SELECT 1
            FROM verification.staff_queue_restrictions sr
            WHERE sr.request_id = p_request_id
              AND sr.staff_id = p_staff_id
              AND sr.blocked_until IS NOT NULL
              AND sr.blocked_until > v_now
        ) THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_COOLDOWN_ACTIVE: Request % is in cooldown for employee %', p_request_id, p_staff_id;
        END IF;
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
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$$;


--
-- Name: reject_request(uuid, uuid, text, integer); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.reject_request(p_request_id uuid, p_staff_id uuid, p_rejection_reason text, p_expected_assignment_version integer DEFAULT NULL::integer) RETURNS uuid
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc_verif_status VARCHAR(25);
    v_clean_reason TEXT := btrim(p_rejection_reason);
    v_now TIMESTAMPTZ := NOW();
BEGIN
    IF v_clean_reason IS NULL OR length(v_clean_reason) = 0 THEN
        RAISE EXCEPTION 'Rejection reason is required and cannot be empty';
    END IF;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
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

    IF NOT staff.staff_has_permission(p_staff_id, 'verification.manage') THEN
        RAISE EXCEPTION 'Staff member % lacks verification.manage permission for % request %',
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

    -- Rejected request attachments must never reappear after rejection decision
    PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);
    DELETE FROM documents.attachments WHERE request_id = p_request_id;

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

    INSERT INTO audit.logs (
        actor_type, actor_id, permission_used, action_code,
        target_schema, target_table, target_id,
        reason, metadata
    ) VALUES (
        'STAFF', p_staff_id, 'verification.manage', 'VERIFICATION_REJECTED',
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
$$;


--
-- Name: release_expired_assignments(); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.release_expired_assignments() RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_now TIMESTAMPTZ := NOW();
    v_cooldown_minutes INTEGER := verification.get_cooldown_minutes();
    v_blocked_until TIMESTAMPTZ := NULL;
    v_released_count INTEGER := 0;
BEGIN
    IF v_cooldown_minutes > 0 THEN
        v_blocked_until := v_now + make_interval(mins => v_cooldown_minutes);
    END IF;

    WITH expired_targets AS (
        SELECT r.id, r.assigned_staff_id AS prev_staff_id
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id IS NOT NULL
          AND r.assignment_expires_at <= v_now
        FOR UPDATE OF r
    ),
    updated_requests AS (
        UPDATE verification.requests r
        SET assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = r.assignment_version + 1,
            review_draft_data = NULL,
            review_draft_notes = NULL
        FROM expired_targets et
        WHERE r.id = et.id
        RETURNING et.id AS request_id, et.prev_staff_id
    ),
    upserted_restrictions AS (
        INSERT INTO verification.staff_queue_restrictions (
            request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
        )
        SELECT
            ur.request_id,
            ur.prev_staff_id,
            v_blocked_until,
            'EXPIRED',
            'EXPIRED',
            v_now
        FROM updated_requests ur
        WHERE NOT staff.is_super_admin(ur.prev_staff_id)
        ON CONFLICT (request_id, staff_id) DO UPDATE SET
            blocked_until = EXCLUDED.blocked_until,
            reason_code = EXCLUDED.reason_code,
            pending_notice_type = EXCLUDED.pending_notice_type,
            notice_created_at = EXCLUDED.notice_created_at,
            updated_at = v_now
        RETURNING 1
    )
    SELECT COUNT(*)::int INTO v_released_count FROM updated_requests;

    RETURN COALESCE(v_released_count, 0);
END;
$$;


--
-- Name: release_staff_assignments(uuid); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.release_staff_assignments(p_staff_id uuid) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_released_count INTEGER;
BEGIN
    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE status = 'SUBMITTED'
      AND assigned_staff_id = p_staff_id;

    GET DIAGNOSTICS v_released_count = ROW_COUNT;
    RETURN v_released_count;
END;
$$;


--
-- Name: return_request_to_queue(uuid, uuid, integer, jsonb, text, boolean, integer); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.return_request_to_queue(p_request_id uuid, p_actor_staff_id uuid, p_expected_assignment_version integer DEFAULT NULL::integer, p_draft_data jsonb DEFAULT NULL::jsonb, p_notes text DEFAULT NULL::text, p_is_voluntary_close boolean DEFAULT false, p_cooldown_minutes integer DEFAULT 5) RETURNS verification.requests
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_is_active_assignee BOOLEAN := FALSE;
    v_is_super_admin BOOLEAN := staff.is_super_admin(p_actor_staff_id);
    v_prev_staff_id UUID;
    v_had_active_lease BOOLEAN := FALSE;
    v_effective_cooldown INTEGER := LEAST(GREATEST(COALESCE(p_cooldown_minutes, 5), 0), 120);
    v_blocked_until TIMESTAMPTZ := NULL;
BEGIN
    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_RETURN_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    v_is_active_assignee := v_req.assigned_staff_id = p_actor_staff_id
        AND v_req.assignment_expires_at IS NOT NULL
        AND v_req.assignment_expires_at > v_now;

    IF COALESCE(p_is_voluntary_close, FALSE) THEN
        IF NOT v_is_active_assignee AND NOT v_is_super_admin THEN
            RAISE EXCEPTION 'VERIFICATION_RETURN_FORBIDDEN: Staff % is not the active assignee for voluntary close on %', p_actor_staff_id, p_request_id;
        END IF;
    ELSE
        IF NOT v_is_super_admin THEN
            RAISE EXCEPTION 'VERIFICATION_RETURN_FORBIDDEN: Staff % lacks SUPER_ADMIN unlock privilege on %', p_actor_staff_id, p_request_id;
        END IF;
    END IF;

    IF p_expected_assignment_version IS NOT NULL AND v_req.assignment_version <> p_expected_assignment_version THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Assignment version mismatch for request %', p_request_id;
    END IF;

    v_prev_staff_id := v_req.assigned_staff_id;
    v_had_active_lease := v_prev_staff_id IS NOT NULL
        AND v_req.assignment_expires_at IS NOT NULL
        AND v_req.assignment_expires_at > v_now;

    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    -- Apply cooldown + blocking center-screen notice ONLY on explicit SUPER_ADMIN unlock of a non-super-admin lease
    IF NOT COALESCE(p_is_voluntary_close, FALSE)
       AND v_had_active_lease
       AND v_prev_staff_id IS NOT NULL
       AND NOT staff.is_super_admin(v_prev_staff_id) THEN
        IF v_effective_cooldown > 0 THEN
            v_blocked_until := v_now + make_interval(mins => v_effective_cooldown);
        END IF;

        INSERT INTO verification.staff_queue_restrictions (
            request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
        ) VALUES (
            p_request_id,
            v_prev_staff_id,
            v_blocked_until,
            'UNLOCKED_BY_ADMIN',
            'UNLOCKED_BY_ADMIN',
            v_now
        )
        ON CONFLICT (request_id, staff_id) DO UPDATE SET
            blocked_until = EXCLUDED.blocked_until,
            reason_code = EXCLUDED.reason_code,
            pending_notice_type = EXCLUDED.pending_notice_type,
            notice_created_at = EXCLUDED.notice_created_at,
            updated_at = v_now;
    END IF;

    RETURN v_req;
END;
$$;


--
-- Name: save_review_draft(uuid, uuid, integer, jsonb, text); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.save_review_draft(p_request_id uuid, p_staff_id uuid, p_expected_assignment_version integer, p_draft_data jsonb DEFAULT NULL::jsonb, p_notes text DEFAULT NULL::text) RETURNS verification.requests
    LANGUAGE plpgsql
    AS $$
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
$$;


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN NEW.updated_at := NOW(); RETURN NEW; END; $$;


--
-- Name: takeover_request(uuid, uuid, integer, integer, boolean, integer); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.takeover_request(p_request_id uuid, p_actor_staff_id uuid, p_timeout_minutes integer, p_max_active integer, p_ignore_max_limit boolean DEFAULT false, p_cooldown_minutes integer DEFAULT 5) RETURNS verification.requests
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_active_count INTEGER;
    v_prev_staff_id UUID;
    v_prev_expires_at TIMESTAMPTZ;
    v_effective_cooldown INTEGER := LEAST(GREATEST(COALESCE(p_cooldown_minutes, 5), 0), 120);
    v_blocked_until TIMESTAMPTZ := NULL;
BEGIN
    IF p_timeout_minutes IS NULL OR p_timeout_minutes < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_TIMEOUT: timeout must be >= 1 minute';
    END IF;
    IF p_max_active IS NULL OR p_max_active < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_MAX_ACTIVE: max_active must be >= 1';
    END IF;

    IF NOT staff.is_super_admin(p_actor_staff_id) THEN
        RAISE EXCEPTION 'VERIFICATION_TAKEOVER_FORBIDDEN: Employee % lacks SUPER_ADMIN role', p_actor_staff_id;
    END IF;

    IF v_effective_cooldown > 0 THEN
        v_blocked_until := v_now + make_interval(mins => v_effective_cooldown);
    END IF;

    -- Flush actor's or target request's expired lease first cleanly
    WITH expired_local AS (
        SELECT r.id, r.assigned_staff_id AS prev_staff_id
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id IS NOT NULL
          AND r.assignment_expires_at <= v_now
          AND (r.id = p_request_id OR r.assigned_staff_id = p_actor_staff_id)
        FOR UPDATE OF r
    ),
    updated_local AS (
        UPDATE verification.requests r
        SET assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = r.assignment_version + 1,
            review_draft_data = NULL,
            review_draft_notes = NULL
        FROM expired_local el
        WHERE r.id = el.id
        RETURNING el.id AS request_id, el.prev_staff_id
    )
    INSERT INTO verification.staff_queue_restrictions (
        request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
    )
    SELECT
        ul.request_id,
        ul.prev_staff_id,
        v_blocked_until,
        'EXPIRED',
        'EXPIRED',
        v_now
    FROM updated_local ul
    WHERE NOT staff.is_super_admin(ul.prev_staff_id)
    ON CONFLICT (request_id, staff_id) DO UPDATE SET
        blocked_until = EXCLUDED.blocked_until,
        reason_code = EXCLUDED.reason_code,
        pending_notice_type = EXCLUDED.pending_notice_type,
        notice_created_at = EXCLUDED.notice_created_at,
        updated_at = v_now;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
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

    v_prev_staff_id := v_req.assigned_staff_id;
    v_prev_expires_at := v_req.assignment_expires_at;

    UPDATE verification.requests
    SET assigned_staff_id = p_actor_staff_id,
        assigned_at = v_now,
        assignment_expires_at = v_now + make_interval(mins => p_timeout_minutes),
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    IF v_prev_staff_id IS NOT NULL
       AND v_prev_staff_id <> p_actor_staff_id
       AND v_prev_expires_at IS NOT NULL
       AND v_prev_expires_at > v_now
       AND NOT staff.is_super_admin(v_prev_staff_id) THEN
        INSERT INTO verification.staff_queue_restrictions (
            request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
        ) VALUES (
            p_request_id,
            v_prev_staff_id,
            v_blocked_until,
            'TAKEN_OVER_BY_ADMIN',
            'TAKEN_OVER_BY_ADMIN',
            v_now
        )
        ON CONFLICT (request_id, staff_id) DO UPDATE SET
            blocked_until = EXCLUDED.blocked_until,
            reason_code = EXCLUDED.reason_code,
            pending_notice_type = EXCLUDED.pending_notice_type,
            notice_created_at = EXCLUDED.notice_created_at,
            updated_at = v_now;
    END IF;

    RETURN v_req;
END;
$$;


--
-- Name: validate_request(); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.validate_request() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_acc RECORD;
    v_has_verified_id BOOLEAN;
    v_has_active_shipper BOOLEAN;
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
            FROM documents.attachments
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
            FROM documents.attachments
            WHERE request_id = NEW.id
              AND document_type IN ('LICENSE_FRONT', 'LICENSE_BACK');

            IF v_doc_count <> 2 THEN
                RAISE EXCEPTION 'DRIVER request % requires LICENSE_FRONT and LICENSE_BACK documents', NEW.id;
            END IF;

            IF v_rec.driver_type = 'INDEPENDENT' AND NOT EXISTS (
                SELECT 1 FROM documents.attachments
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
                EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = NEW.id AND document_type = 'CR_PDF'),
                (
                    EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = NEW.id AND document_type = 'CR_FRONT')
                    AND EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = NEW.id AND document_type = 'CR_BACK')
                )
            INTO v_has_cr_pdf, v_has_cr_imgs;

            IF NOT (v_has_cr_pdf OR v_has_cr_imgs) THEN
                RAISE EXCEPTION 'COMPANY request % requires either CR_PDF or both CR_FRONT and CR_BACK documents', NEW.id;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM documents.attachments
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
                    SELECT 1 FROM documents.attachments
                    WHERE request_id = NEW.id AND document_type = 'TRANSPORT_LICENSE'
                ) THEN
                    RAISE EXCEPTION 'TRANSPORT_PARTNER company request % requires TRANSPORT_LICENSE document', NEW.id;
                END IF;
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
$$;


--
-- Name: validate_subtype_draft(); Type: FUNCTION; Schema: verification; Owner: -
--

CREATE FUNCTION verification.validate_subtype_draft() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_req RECORD;
    v_primary_role VARCHAR(20);
    v_existing_driver_type VARCHAR(20);
BEGIN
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

    IF v_req.status <> 'DRAFT' THEN
        RAISE EXCEPTION 'Cannot insert or modify % when parent request % has status % (must call begin_request_update first)',
            TG_TABLE_NAME, NEW.request_id, v_req.status;
    END IF;

    v_primary_role := v_req.primary_role;

    IF TG_TABLE_NAME = 'id_drafts' THEN
        IF v_req.request_type <> 'PERSONAL_ID' THEN
            RAISE EXCEPTION 'id_drafts belongs strictly to request_type = PERSONAL_ID (got %)', v_req.request_type;
        END IF;

    ELSIF TG_TABLE_NAME = 'driver_drafts' THEN
        IF v_req.request_type <> 'DRIVER' OR v_primary_role <> 'DRIVER' THEN
            RAISE EXCEPTION 'driver_drafts requires DRIVER request & DRIVER role (got %, %)', v_req.request_type, v_primary_role;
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
        IF v_req.request_type <> 'COMPANY' THEN
            RAISE EXCEPTION 'company_drafts requires parent request_type = COMPANY (got %)', v_req.request_type;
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
$$;


--
-- Name: logs; Type: TABLE; Schema: audit; Owner: -
--

CREATE TABLE audit.logs (
    id uuid DEFAULT gen_random_uuid() CONSTRAINT admin_audit_logs_id_not_null NOT NULL,
    actor_id uuid,
    permission_used character varying(60),
    action_code character varying(60) CONSTRAINT admin_audit_logs_action_code_not_null NOT NULL,
    target_schema character varying(40) CONSTRAINT admin_audit_logs_target_schema_not_null NOT NULL,
    target_table character varying(60) CONSTRAINT admin_audit_logs_target_table_not_null NOT NULL,
    target_id uuid,
    reason text,
    metadata jsonb DEFAULT '{}'::jsonb CONSTRAINT admin_audit_logs_metadata_not_null NOT NULL,
    created_at timestamp with time zone DEFAULT now() CONSTRAINT admin_audit_logs_created_at_not_null NOT NULL,
    actor_type character varying(20) DEFAULT 'STAFF'::character varying NOT NULL,
    CONSTRAINT chk_aal_action_code_format CHECK ((((action_code)::text = btrim(upper((action_code)::text))) AND ((action_code)::text ~ '^[A-Z0-9_]{3,60}$'::text))),
    CONSTRAINT chk_aal_reason_non_empty CHECK (((reason IS NULL) OR (length(btrim(reason)) > 0))),
    CONSTRAINT chk_aal_target_non_empty CHECK (((length(btrim((target_schema)::text)) > 0) AND (length(btrim((target_table)::text)) > 0))),
    CONSTRAINT chk_audit_logs_actor_consistency CHECK (((((actor_type)::text = 'SYSTEM'::text) AND (actor_id IS NULL)) OR (((actor_type)::text = ANY ((ARRAY['STAFF'::character varying, 'USER'::character varying])::text[])) AND (actor_id IS NOT NULL)))),
    CONSTRAINT chk_audit_logs_actor_type CHECK (((actor_type)::text = ANY ((ARRAY['STAFF'::character varying, 'USER'::character varying, 'SYSTEM'::character varying])::text[])))
);


--
-- Name: approved_attachments; Type: TABLE; Schema: documents; Owner: -
--

CREATE TABLE documents.approved_attachments (
    id uuid NOT NULL,
    entity_type character varying(20) NOT NULL,
    owner_id uuid NOT NULL,
    user_id uuid NOT NULL,
    portal_account_id uuid NOT NULL,
    source_request_id uuid NOT NULL,
    document_type character varying(30) NOT NULL,
    file_storage_key text NOT NULL,
    mime_type character varying(100) NOT NULL,
    file_size_bytes bigint NOT NULL,
    approved_by_staff_id uuid NOT NULL,
    approved_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT approved_attachments_document_type_check CHECK (((document_type)::text = ANY ((ARRAY['ID_FRONT'::character varying, 'ID_BACK'::character varying, 'SELFIE_WITH_ID'::character varying, 'LICENSE_FRONT'::character varying, 'LICENSE_BACK'::character varying, 'COMMERCIAL_GUARANTEE'::character varying, 'CR_FRONT'::character varying, 'CR_BACK'::character varying, 'CR_PDF'::character varying, 'TAX_CARD'::character varying, 'TRANSPORT_LICENSE'::character varying])::text[]))),
    CONSTRAINT approved_attachments_entity_type_check CHECK (((entity_type)::text = ANY ((ARRAY['PERSONAL_ID'::character varying, 'DRIVER'::character varying, 'COMPANY'::character varying])::text[]))),
    CONSTRAINT approved_attachments_file_size_bytes_check CHECK ((file_size_bytes > 0))
);


--
-- Name: attachments; Type: TABLE; Schema: documents; Owner: -
--

CREATE TABLE documents.attachments (
    id uuid DEFAULT gen_random_uuid() CONSTRAINT request_documents_id_not_null NOT NULL,
    request_id uuid CONSTRAINT request_documents_request_id_not_null NOT NULL,
    document_type character varying(40) CONSTRAINT request_documents_document_type_not_null NOT NULL,
    file_storage_key text CONSTRAINT request_documents_file_storage_key_not_null NOT NULL,
    mime_type character varying(80) CONSTRAINT request_documents_mime_type_not_null NOT NULL,
    file_size_bytes integer CONSTRAINT request_documents_file_size_bytes_not_null NOT NULL,
    created_at timestamp with time zone DEFAULT now() CONSTRAINT request_documents_created_at_not_null NOT NULL,
    updated_at timestamp with time zone DEFAULT now() CONSTRAINT request_documents_updated_at_not_null NOT NULL,
    CONSTRAINT chk_attachments_type_valid CHECK (((document_type)::text = ANY (ARRAY['ID_FRONT'::text, 'ID_BACK'::text, 'SELFIE_WITH_ID'::text, 'LICENSE_FRONT'::text, 'LICENSE_BACK'::text, 'COMMERCIAL_GUARANTEE'::text, 'CR_FRONT'::text, 'CR_BACK'::text, 'CR_PDF'::text, 'TAX_CARD'::text, 'TRANSPORT_LICENSE'::text]))),
    CONSTRAINT chk_request_documents_file_size_valid CHECK (((file_size_bytes > 0) AND (file_size_bytes <= 15728640))),
    CONSTRAINT chk_request_documents_mime_type CHECK (((mime_type)::text = ANY ((ARRAY['image/jpeg'::character varying, 'image/png'::character varying, 'image/webp'::character varying, 'application/pdf'::character varying])::text[]))),
    CONSTRAINT chk_request_documents_storage_key_non_empty CHECK ((length(btrim(file_storage_key)) > 0)),
    CONSTRAINT chk_request_documents_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: __EFMigrationsHistory; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity."__EFMigrationsHistory" (
    migration_id character varying(150) NOT NULL,
    product_version character varying(32) NOT NULL
);


--
-- Name: account_deletion_requests; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.account_deletion_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    user_reason text,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    requested_at_utc timestamp with time zone DEFAULT now() CONSTRAINT account_deletion_requests_requested_at_not_null NOT NULL,
    reviewed_by_staff_id uuid,
    admin_reason text,
    reviewed_at_utc timestamp with time zone,
    CONSTRAINT chk_account_deletion_requests_reviewed_after_requested CHECK (((reviewed_at_utc IS NULL) OR (reviewed_at_utc >= requested_at_utc))),
    CONSTRAINT chk_account_deletion_requests_status CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'CANCELLED'::character varying, 'REJECTED'::character varying, 'APPROVED'::character varying])::text[])))
);


--
-- Name: nationalities; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.nationalities (
    code character(2) CONSTRAINT arab_nationalities_code_not_null NOT NULL,
    name_ar character varying(50) CONSTRAINT arab_nationalities_name_ar_not_null NOT NULL,
    name_en character varying(50) CONSTRAINT arab_nationalities_name_en_not_null NOT NULL,
    is_active boolean DEFAULT true CONSTRAINT arab_nationalities_is_active_not_null NOT NULL,
    country_name_ar character varying(60),
    country_name_en character varying(60),
    dial_code character varying(8),
    display_order integer DEFAULT 100 NOT NULL,
    phone_max_length integer DEFAULT 12 NOT NULL,
    phone_min_length integer DEFAULT 8 NOT NULL,
    CONSTRAINT chk_arab_nationalities_code_format CHECK ((code ~ '^[A-Z]{2}$'::text)),
    CONSTRAINT chk_arab_nationalities_dial_code_format CHECK (((dial_code IS NULL) OR ((dial_code)::text ~ '^\+[0-9]{1,4}$'::text))),
    CONSTRAINT chk_arab_nationalities_phone_length CHECK (((phone_min_length >= 6) AND (phone_max_length >= phone_min_length) AND (phone_max_length <= 15)))
);


--
-- Name: otp_verifications; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.otp_verifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    portal_code character varying(30) NOT NULL,
    country_code character varying(6) DEFAULT '+967'::character varying NOT NULL,
    phone_number character varying(20) NOT NULL,
    purpose character varying(30) NOT NULL,
    otp_code_hash text NOT NULL,
    attempt_count smallint DEFAULT 0 NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    verified_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    consumed_at timestamp with time zone,
    CONSTRAINT chk_otp_attempt_count_non_negative CHECK ((attempt_count >= 0)),
    CONSTRAINT chk_otp_consumed_after_verified CHECK (((consumed_at IS NULL) OR ((verified_at IS NOT NULL) AND (consumed_at >= verified_at)))),
    CONSTRAINT chk_otp_country_code_format CHECK (((country_code)::text ~ '^\+[0-9]{1,4}$'::text)),
    CONSTRAINT chk_otp_expires_after_created CHECK ((expires_at > created_at)),
    CONSTRAINT chk_otp_phone_number_format CHECK (((((country_code)::text = '+967'::text) AND ((phone_number)::text ~ '^(70|71|73|77|78)[0-9]{7}$'::text)) OR (((country_code)::text = '+968'::text) AND ((phone_number)::text ~ '^[0-9]{8}$'::text)) OR (((country_code)::text = ANY ((ARRAY['+966'::character varying, '+971'::character varying])::text[])) AND ((phone_number)::text ~ '^[0-9]{9}$'::text)) OR (((country_code)::text <> ALL ((ARRAY['+967'::character varying, '+968'::character varying, '+966'::character varying, '+971'::character varying])::text[])) AND ((phone_number)::text ~ '^[0-9]{8,12}$'::text)))),
    CONSTRAINT chk_otp_purpose CHECK (((purpose)::text = ANY ((ARRAY['REGISTRATION'::character varying, 'PASSWORD_RESET'::character varying, 'PHONE_CHANGE'::character varying, 'DEVICE_VERIFICATION'::character varying])::text[]))),
    CONSTRAINT chk_otp_verified_after_created CHECK (((verified_at IS NULL) OR (verified_at >= created_at)))
);


--
-- Name: portals; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.portals (
    code character varying(30) NOT NULL,
    name_ar character varying(100) NOT NULL,
    name_en character varying(100) NOT NULL,
    portal_category character varying(20) NOT NULL,
    allowed_auth_method character varying(20) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_portals_auth_method CHECK (((allowed_auth_method)::text = ANY ((ARRAY['NONE'::character varying, 'PHONE'::character varying, 'EMAIL_PASSWORD'::character varying])::text[]))),
    CONSTRAINT chk_portals_category CHECK (((portal_category)::text = ANY ((ARRAY['PUBLIC_INFO'::character varying, 'TRANSACTIONAL'::character varying, 'ADMIN'::character varying])::text[]))),
    CONSTRAINT chk_portals_category_auth_consistency CHECK (((((portal_category)::text = 'PUBLIC_INFO'::text) AND ((allowed_auth_method)::text = 'NONE'::text)) OR (((portal_category)::text = 'TRANSACTIONAL'::text) AND ((allowed_auth_method)::text = 'PHONE'::text)) OR (((portal_category)::text = 'ADMIN'::text) AND ((allowed_auth_method)::text = 'EMAIL_PASSWORD'::text)))),
    CONSTRAINT chk_portals_code_format CHECK (((code)::text ~ '^[A-Z][A-Z0-9_]{2,29}$'::text)),
    CONSTRAINT chk_portals_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: refresh_tokens; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.refresh_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    portal_account_id uuid NOT NULL,
    token_family_id uuid NOT NULL,
    token_hash character varying(128) NOT NULL,
    client_platform character varying(24) DEFAULT 'WEB'::character varying NOT NULL,
    device_id character varying(128),
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked_at timestamp with time zone,
    replaced_by_token_id uuid,
    revoke_reason character varying(64),
    client_ip character varying(64),
    user_agent character varying(256),
    absolute_expires_at timestamp with time zone NOT NULL,
    CONSTRAINT chk_identity_refresh_tokens_absolute_deadline CHECK (((absolute_expires_at > created_at) AND (expires_at <= absolute_expires_at))),
    CONSTRAINT chk_identity_refresh_tokens_client_platform CHECK (((client_platform)::text = ANY ((ARRAY['WEB'::character varying, 'MOBILE'::character varying, 'MOBILE_ANDROID'::character varying, 'MOBILE_IOS'::character varying])::text[]))),
    CONSTRAINT chk_identity_refresh_tokens_expires_after_created CHECK ((expires_at > created_at)),
    CONSTRAINT chk_identity_refresh_tokens_revoked_after_created CHECK (((revoked_at IS NULL) OR (revoked_at >= created_at))),
    CONSTRAINT chk_identity_refresh_tokens_token_hash_non_empty CHECK ((length(btrim((token_hash)::text)) = 64))
);


--
-- Name: seq_customer_code; Type: SEQUENCE; Schema: identity; Owner: -
--

CREATE SEQUENCE identity.seq_customer_code
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: terms_versions; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.terms_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    target_role character varying(20) NOT NULL,
    version_code character varying(20) NOT NULL,
    title_ar character varying(150) NOT NULL,
    title_en character varying(150) NOT NULL,
    content_ar text NOT NULL,
    content_en text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    published_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by_staff_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_terms_versions_target_role CHECK (((target_role)::text = ANY ((ARRAY['SHIPPER'::character varying, 'DRIVER'::character varying, 'PARTNER'::character varying])::text[]))),
    CONSTRAINT chk_terms_versions_text_non_empty CHECK (((length(btrim((title_ar)::text)) > 0) AND (length(btrim((title_en)::text)) > 0) AND (length(btrim(content_ar)) > 0) AND (length(btrim(content_en)) > 0))),
    CONSTRAINT chk_terms_versions_updated_after_created CHECK ((updated_at >= created_at)),
    CONSTRAINT chk_terms_versions_version_non_empty CHECK (((length(btrim((version_code)::text)) > 0) AND ((version_code)::text = btrim((version_code)::text))))
);


--
-- Name: user_portal_accounts; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.user_portal_accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    portal_code character varying(30) NOT NULL,
    account_type character varying(30) NOT NULL,
    verification_status character varying(25) DEFAULT 'UNVERIFIED'::character varying NOT NULL,
    account_status character varying(20) DEFAULT 'ACTIVE'::character varying NOT NULL,
    verified_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_user_portal_accounts_account_status CHECK (((account_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'SUSPENDED'::character varying, 'REVOKED'::character varying])::text[]))),
    CONSTRAINT chk_user_portal_accounts_account_type CHECK (((account_type)::text = ANY ((ARRAY['SHIPPER_INDIVIDUAL'::character varying, 'SHIPPER_BUSINESS'::character varying, 'DRIVER'::character varying, 'DRIVER_INDEPENDENT'::character varying, 'DRIVER_FLEET'::character varying, 'TRANSPORT_PARTNER'::character varying])::text[]))),
    CONSTRAINT chk_user_portal_accounts_portal_type_consistency CHECK (((((portal_code)::text = ANY ((ARRAY['SHIPPER_APP'::character varying, 'SHIPPER_WEB'::character varying])::text[])) AND ((account_type)::text = ANY ((ARRAY['SHIPPER_INDIVIDUAL'::character varying, 'SHIPPER_BUSINESS'::character varying])::text[]))) OR (((portal_code)::text = 'DRIVER_APP'::text) AND ((((account_type)::text = 'DRIVER'::text) AND ((verification_status)::text = ANY ((ARRAY['UNVERIFIED'::character varying, 'REJECTED'::character varying])::text[]))) OR ((account_type)::text = ANY ((ARRAY['DRIVER_INDEPENDENT'::character varying, 'DRIVER_FLEET'::character varying])::text[])))) OR (((portal_code)::text = 'PARTNER_WEB'::text) AND ((account_type)::text = 'TRANSPORT_PARTNER'::text)))),
    CONSTRAINT chk_user_portal_accounts_updated_after_created CHECK ((updated_at >= created_at)),
    CONSTRAINT chk_user_portal_accounts_verification_status CHECK (((verification_status)::text = ANY ((ARRAY['UNVERIFIED'::character varying, 'UNDER_REVIEW'::character varying, 'VERIFIED'::character varying, 'REJECTED'::character varying])::text[]))),
    CONSTRAINT chk_user_portal_accounts_verified_after_created CHECK (((verified_at IS NULL) OR (verified_at >= created_at))),
    CONSTRAINT chk_user_portal_accounts_verified_consistency CHECK (((((verification_status)::text = 'VERIFIED'::text) AND (verified_at IS NOT NULL)) OR (((verification_status)::text <> 'VERIFIED'::text) AND (verified_at IS NULL))))
);


--
-- Name: user_terms_acceptances; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.user_terms_acceptances (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    terms_version_id uuid NOT NULL,
    accepted_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: users; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    country_code character varying(6) DEFAULT '+967'::character varying NOT NULL,
    phone_number character varying(20) NOT NULL,
    password_hash text,
    is_phone_verified boolean DEFAULT false NOT NULL,
    global_status character varying(20) DEFAULT 'ACTIVE'::character varying NOT NULL,
    preferred_language character varying(5) DEFAULT 'ar'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    email character varying(254),
    email_verified_at timestamp with time zone,
    primary_role character varying(20) NOT NULL,
    first_name character varying(50) NOT NULL,
    second_name character varying(50) NOT NULL,
    third_name character varying(50) NOT NULL,
    last_name character varying(50) NOT NULL,
    failed_login_attempts smallint DEFAULT 0 NOT NULL,
    locked_until timestamp with time zone,
    last_login_at timestamp with time zone,
    customer_code character varying(32) DEFAULT ('HML-CUS-'::text || lpad((nextval('identity.seq_customer_code'::regclass))::text, 5, '0'::text)) NOT NULL,
    otp_rate_limit_reset_at timestamp with time zone,
    primary_device_id character varying(128),
    CONSTRAINT chk_users_country_code_format CHECK (((country_code)::text ~ '^\+[0-9]{1,4}$'::text)),
    CONSTRAINT chk_users_customer_code_format CHECK (((customer_code)::text ~ '^HML-CUS-[0-9]{5,}$'::text)),
    CONSTRAINT chk_users_email_format CHECK (((email IS NULL) OR (((email)::text = btrim(lower((email)::text))) AND ((length((email)::text) >= 5) AND (length((email)::text) <= 254)) AND ((email)::text ~ '^[^@\s]+@[^@\s.]+\.[^@\s]+$'::text)))),
    CONSTRAINT chk_users_email_verified_consistency CHECK (((email_verified_at IS NULL) OR ((email IS NOT NULL) AND (email_verified_at >= created_at)))),
    CONSTRAINT chk_users_failed_login_attempts_non_negative CHECK ((failed_login_attempts >= 0)),
    CONSTRAINT chk_users_global_status CHECK (((global_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'LOCKED'::character varying, 'BANNED'::character varying, 'PENDING_DELETION'::character varying, 'DELETED'::character varying])::text[]))),
    CONSTRAINT chk_users_last_login_after_created CHECK (((last_login_at IS NULL) OR (last_login_at >= created_at))),
    CONSTRAINT chk_users_locked_until_after_created CHECK (((locked_until IS NULL) OR (locked_until >= created_at))),
    CONSTRAINT chk_users_names_non_empty CHECK ((((global_status)::text = 'DELETED'::text) OR ((length(btrim((first_name)::text)) >= 2) AND (length(btrim((second_name)::text)) >= 2) AND (length(btrim((third_name)::text)) >= 2) AND (length(btrim((last_name)::text)) >= 2) AND ((first_name)::text = btrim((first_name)::text)) AND ((second_name)::text = btrim((second_name)::text)) AND ((third_name)::text = btrim((third_name)::text)) AND ((last_name)::text = btrim((last_name)::text))))),
    CONSTRAINT chk_users_phone_number_format CHECK ((((global_status)::text = 'DELETED'::text) OR (((country_code)::text = '+967'::text) AND ((phone_number)::text ~ '^(70|71|73|77|78)[0-9]{7}$'::text)) OR (((country_code)::text = '+968'::text) AND ((phone_number)::text ~ '^[0-9]{8}$'::text)) OR (((country_code)::text = ANY ((ARRAY['+966'::character varying, '+971'::character varying])::text[])) AND ((phone_number)::text ~ '^[0-9]{9}$'::text)) OR (((country_code)::text <> ALL ((ARRAY['+967'::character varying, '+968'::character varying, '+966'::character varying, '+971'::character varying])::text[])) AND ((phone_number)::text ~ '^[0-9]{8,12}$'::text)))),
    CONSTRAINT chk_users_preferred_language CHECK (((preferred_language)::text = ANY ((ARRAY['ar'::character varying, 'en'::character varying])::text[]))),
    CONSTRAINT chk_users_primary_role CHECK (((primary_role)::text = ANY ((ARRAY['SHIPPER'::character varying, 'DRIVER'::character varying, 'PARTNER'::character varying])::text[]))),
    CONSTRAINT chk_users_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: companies; Type: TABLE; Schema: profiles; Owner: -
--

CREATE TABLE profiles.companies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    personal_identity_id uuid NOT NULL,
    source_request_id uuid NOT NULL,
    enterprise_name character varying(200) NOT NULL,
    commercial_registration_number character varying(50) NOT NULL,
    operational_status character varying(20) DEFAULT 'ACTIVE'::character varying NOT NULL,
    approved_by_staff_id uuid NOT NULL,
    approved_at timestamp with time zone DEFAULT now() NOT NULL,
    status_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    cr_expiry_date date NOT NULL,
    CONSTRAINT chk_companies_cr_expiry_valid CHECK ((cr_expiry_date >= ((approved_at AT TIME ZONE 'UTC'::text))::date)),
    CONSTRAINT chk_companies_cr_number_non_empty CHECK ((length(btrim((commercial_registration_number)::text)) > 0)),
    CONSTRAINT chk_companies_enterprise_name_non_empty CHECK ((length(btrim((enterprise_name)::text)) > 0)),
    CONSTRAINT chk_companies_operational_status CHECK (((operational_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'SUSPENDED'::character varying, 'REVOKED'::character varying])::text[]))),
    CONSTRAINT chk_companies_status_reason CHECK (((((operational_status)::text = ANY ((ARRAY['SUSPENDED'::character varying, 'REVOKED'::character varying])::text[])) AND (status_reason IS NOT NULL) AND (length(btrim(status_reason)) > 0)) OR (((operational_status)::text = 'ACTIVE'::text) AND (status_reason IS NULL)))),
    CONSTRAINT chk_companies_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: drivers; Type: TABLE; Schema: profiles; Owner: -
--

CREATE TABLE profiles.drivers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    portal_account_id uuid NOT NULL,
    personal_identity_id uuid NOT NULL,
    source_request_id uuid NOT NULL,
    driver_type character varying(20) NOT NULL,
    license_number character varying(50) NOT NULL,
    license_category character varying(30) NOT NULL,
    license_expiry_date date NOT NULL,
    operational_status character varying(20) DEFAULT 'ACTIVE'::character varying NOT NULL,
    approved_by_staff_id uuid NOT NULL,
    approved_at timestamp with time zone DEFAULT now() NOT NULL,
    status_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_drivers_license_category CHECK (((license_category)::text = ANY ((ARRAY['HEAVY_TRANSPORT'::character varying, 'PUBLIC_WORKS'::character varying, 'MEDIUM_TRANSPORT'::character varying])::text[]))),
    CONSTRAINT chk_drivers_license_expiry_valid CHECK ((license_expiry_date >= ((approved_at AT TIME ZONE 'UTC'::text))::date)),
    CONSTRAINT chk_drivers_license_number_non_empty CHECK ((length(btrim((license_number)::text)) > 0)),
    CONSTRAINT chk_drivers_operational_status CHECK (((operational_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'SUSPENDED'::character varying, 'REVOKED'::character varying])::text[]))),
    CONSTRAINT chk_drivers_status_reason CHECK (((((operational_status)::text = ANY ((ARRAY['SUSPENDED'::character varying, 'REVOKED'::character varying])::text[])) AND (status_reason IS NOT NULL) AND (length(btrim(status_reason)) > 0)) OR (((operational_status)::text = 'ACTIVE'::text) AND (status_reason IS NULL)))),
    CONSTRAINT chk_drivers_type CHECK (((driver_type)::text = ANY ((ARRAY['INDEPENDENT'::character varying, 'FLEET'::character varying])::text[]))),
    CONSTRAINT chk_drivers_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: identities; Type: TABLE; Schema: profiles; Owner: -
--

CREATE TABLE profiles.identities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    source_request_id uuid NOT NULL,
    first_name character varying(50) NOT NULL,
    second_name character varying(50) NOT NULL,
    third_name character varying(50) NOT NULL,
    last_name character varying(50) NOT NULL,
    id_document_type character varying(30) DEFAULT 'NATIONAL_ID'::character varying NOT NULL,
    nationality_code character(2) NOT NULL,
    id_number character varying(30) NOT NULL,
    id_issuing_authority character varying(100) NOT NULL,
    id_issue_date date NOT NULL,
    id_expiry_date date NOT NULL,
    place_of_birth character varying(100) NOT NULL,
    date_of_birth date NOT NULL,
    operational_status character varying(20) DEFAULT 'ACTIVE'::character varying NOT NULL,
    approved_by_staff_id uuid NOT NULL,
    approved_at timestamp with time zone DEFAULT now() NOT NULL,
    status_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_identities_birth_before_issue CHECK ((id_issue_date > date_of_birth)),
    CONSTRAINT chk_identities_dates_order CHECK ((id_expiry_date > id_issue_date)),
    CONSTRAINT chk_identities_doc_type CHECK (((id_document_type)::text = 'NATIONAL_ID'::text)),
    CONSTRAINT chk_identities_id_number_format CHECK (((id_number)::text ~ '^[A-Za-z0-9-]+$'::text)),
    CONSTRAINT chk_identities_issuing_authority_non_empty CHECK ((length(btrim((id_issuing_authority)::text)) > 0)),
    CONSTRAINT chk_identities_names_non_empty CHECK (((length(btrim((first_name)::text)) >= 2) AND (length(btrim((second_name)::text)) >= 2) AND (length(btrim((third_name)::text)) >= 2) AND (length(btrim((last_name)::text)) >= 2))),
    CONSTRAINT chk_identities_not_expired_at_approval CHECK ((id_expiry_date >= ((approved_at AT TIME ZONE 'UTC'::text))::date)),
    CONSTRAINT chk_identities_operational_status CHECK (((operational_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'SUSPENDED'::character varying, 'REVOKED'::character varying])::text[]))),
    CONSTRAINT chk_identities_place_of_birth_non_empty CHECK ((length(btrim((place_of_birth)::text)) > 0)),
    CONSTRAINT chk_identities_status_reason CHECK (((((operational_status)::text = ANY ((ARRAY['SUSPENDED'::character varying, 'REVOKED'::character varying])::text[])) AND (status_reason IS NOT NULL) AND (length(btrim(status_reason)) > 0)) OR (((operational_status)::text = 'ACTIVE'::text) AND (status_reason IS NULL)))),
    CONSTRAINT chk_identities_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: partners; Type: TABLE; Schema: profiles; Owner: -
--

CREATE TABLE profiles.partners (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    portal_account_id uuid NOT NULL,
    commercial_entity_id uuid NOT NULL,
    source_request_id uuid NOT NULL,
    company_code character varying(20) NOT NULL,
    transport_license_number character varying(50) NOT NULL,
    transport_license_expiry_date date NOT NULL,
    operational_status character varying(20) DEFAULT 'ACTIVE'::character varying NOT NULL,
    approved_by_staff_id uuid NOT NULL,
    approved_at timestamp with time zone DEFAULT now() NOT NULL,
    status_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_partners_company_code_non_empty CHECK ((length(btrim((company_code)::text)) > 0)),
    CONSTRAINT chk_partners_license_expiry_valid CHECK ((transport_license_expiry_date >= ((approved_at AT TIME ZONE 'UTC'::text))::date)),
    CONSTRAINT chk_partners_license_number_non_empty CHECK ((length(btrim((transport_license_number)::text)) > 0)),
    CONSTRAINT chk_partners_operational_status CHECK (((operational_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'SUSPENDED'::character varying, 'REVOKED'::character varying])::text[]))),
    CONSTRAINT chk_partners_status_reason CHECK (((((operational_status)::text = ANY ((ARRAY['SUSPENDED'::character varying, 'REVOKED'::character varying])::text[])) AND (status_reason IS NOT NULL) AND (length(btrim(status_reason)) > 0)) OR (((operational_status)::text = 'ACTIVE'::text) AND (status_reason IS NULL)))),
    CONSTRAINT chk_partners_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: shippers; Type: TABLE; Schema: profiles; Owner: -
--

CREATE TABLE profiles.shippers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    portal_account_id uuid NOT NULL,
    shipper_type character varying(20) NOT NULL,
    personal_identity_id uuid NOT NULL,
    commercial_entity_id uuid,
    source_request_id uuid NOT NULL,
    operational_status character varying(20) DEFAULT 'ACTIVE'::character varying NOT NULL,
    approved_by_staff_id uuid NOT NULL,
    approved_at timestamp with time zone DEFAULT now() NOT NULL,
    status_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_shippers_operational_status CHECK (((operational_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'SUSPENDED'::character varying, 'REVOKED'::character varying])::text[]))),
    CONSTRAINT chk_shippers_status_reason CHECK (((((operational_status)::text = ANY ((ARRAY['SUSPENDED'::character varying, 'REVOKED'::character varying])::text[])) AND (status_reason IS NOT NULL) AND (length(btrim(status_reason)) > 0)) OR (((operational_status)::text = 'ACTIVE'::text) AND (status_reason IS NULL)))),
    CONSTRAINT chk_shippers_type CHECK (((shipper_type)::text = ANY ((ARRAY['INDIVIDUAL'::character varying, 'BUSINESS'::character varying])::text[]))),
    CONSTRAINT chk_shippers_type_company_consistency CHECK (((((shipper_type)::text = 'INDIVIDUAL'::text) AND (commercial_entity_id IS NULL)) OR (((shipper_type)::text = 'BUSINESS'::text) AND (commercial_entity_id IS NOT NULL)))),
    CONSTRAINT chk_shippers_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: departments; Type: TABLE; Schema: rbac; Owner: -
--

CREATE TABLE rbac.departments (
    code character varying(30) CONSTRAINT admin_departments_code_not_null NOT NULL,
    name_ar character varying(100) CONSTRAINT admin_departments_name_ar_not_null NOT NULL,
    name_en character varying(100) CONSTRAINT admin_departments_name_en_not_null NOT NULL,
    description_ar text,
    description_en text,
    is_active boolean DEFAULT true CONSTRAINT admin_departments_is_active_not_null NOT NULL,
    created_at timestamp with time zone DEFAULT now() CONSTRAINT admin_departments_created_at_not_null NOT NULL,
    updated_at timestamp with time zone DEFAULT now() CONSTRAINT admin_departments_updated_at_not_null NOT NULL,
    default_role_code character varying(40) CONSTRAINT admin_departments_default_role_code_not_null NOT NULL,
    CONSTRAINT chk_admin_departments_code_format CHECK ((((code)::text = btrim(upper((code)::text))) AND ((code)::text ~ '^[A-Z0-9_]{3,30}$'::text))),
    CONSTRAINT chk_admin_departments_default_role_non_super_admin CHECK (((default_role_code)::text <> 'SUPER_ADMIN'::text)),
    CONSTRAINT chk_admin_departments_descriptions_non_empty CHECK ((((description_ar IS NULL) OR (length(btrim(description_ar)) > 0)) AND ((description_en IS NULL) OR (length(btrim(description_en)) > 0)))),
    CONSTRAINT chk_admin_departments_names_non_empty CHECK (((length(btrim((name_ar)::text)) > 0) AND (length(btrim((name_en)::text)) > 0))),
    CONSTRAINT chk_admin_departments_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: permissions; Type: TABLE; Schema: rbac; Owner: -
--

CREATE TABLE rbac.permissions (
    code character varying(60) CONSTRAINT admin_permissions_code_not_null NOT NULL,
    domain_code character varying(30) CONSTRAINT admin_permissions_domain_code_not_null NOT NULL,
    name_ar character varying(120) CONSTRAINT admin_permissions_name_ar_not_null NOT NULL,
    name_en character varying(120) CONSTRAINT admin_permissions_name_en_not_null NOT NULL,
    description_ar text,
    description_en text,
    is_active boolean DEFAULT true CONSTRAINT admin_permissions_is_active_not_null NOT NULL,
    created_at timestamp with time zone DEFAULT now() CONSTRAINT admin_permissions_created_at_not_null NOT NULL,
    updated_at timestamp with time zone DEFAULT now() CONSTRAINT admin_permissions_updated_at_not_null NOT NULL,
    department_code character varying(30) CONSTRAINT admin_permissions_department_code_not_null NOT NULL,
    CONSTRAINT chk_admin_permissions_descriptions_non_empty CHECK ((((description_ar IS NULL) OR (length(btrim(description_ar)) > 0)) AND ((description_en IS NULL) OR (length(btrim(description_en)) > 0)))),
    CONSTRAINT chk_admin_permissions_names_non_empty CHECK (((length(btrim((name_ar)::text)) > 0) AND (length(btrim((name_en)::text)) > 0))),
    CONSTRAINT chk_admin_permissions_updated_after_created CHECK ((updated_at >= created_at)),
    CONSTRAINT chk_permissions_code_format CHECK ((((code)::text = btrim(lower((code)::text))) AND ((code)::text ~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$'::text))),
    CONSTRAINT chk_permissions_domain_code CHECK ((((domain_code)::text = btrim(upper((domain_code)::text))) AND ((domain_code)::text = ANY (ARRAY['STAFF'::text, 'RBAC'::text, 'SETTINGS'::text, 'AUDIT'::text, 'IDENTITY'::text, 'VERIFICATION'::text, 'PROFILES'::text, 'SHIPMENTS'::text, 'FINANCE'::text]))))
);


--
-- Name: role_permissions; Type: TABLE; Schema: rbac; Owner: -
--

CREATE TABLE rbac.role_permissions (
    role_code character varying(40) CONSTRAINT admin_role_permissions_role_code_not_null NOT NULL,
    permission_code character varying(60) CONSTRAINT admin_role_permissions_permission_code_not_null NOT NULL,
    granted_by_staff_id uuid,
    created_at timestamp with time zone DEFAULT now() CONSTRAINT admin_role_permissions_created_at_not_null NOT NULL
);


--
-- Name: roles; Type: TABLE; Schema: rbac; Owner: -
--

CREATE TABLE rbac.roles (
    code character varying(40) CONSTRAINT admin_roles_code_not_null NOT NULL,
    name_ar character varying(100) CONSTRAINT admin_roles_name_ar_not_null NOT NULL,
    name_en character varying(100) CONSTRAINT admin_roles_name_en_not_null NOT NULL,
    description_ar text,
    description_en text,
    is_system boolean DEFAULT false CONSTRAINT admin_roles_is_system_not_null NOT NULL,
    is_active boolean DEFAULT true CONSTRAINT admin_roles_is_active_not_null NOT NULL,
    created_at timestamp with time zone DEFAULT now() CONSTRAINT admin_roles_created_at_not_null NOT NULL,
    updated_at timestamp with time zone DEFAULT now() CONSTRAINT admin_roles_updated_at_not_null NOT NULL,
    department_code character varying(30) NOT NULL,
    hierarchy_level smallint DEFAULT 10 NOT NULL,
    CONSTRAINT chk_admin_roles_code_format CHECK ((((code)::text = btrim(upper((code)::text))) AND ((code)::text ~ '^[A-Z0-9_]{3,40}$'::text))),
    CONSTRAINT chk_admin_roles_descriptions_non_empty CHECK ((((description_ar IS NULL) OR (length(btrim(description_ar)) > 0)) AND ((description_en IS NULL) OR (length(btrim(description_en)) > 0)))),
    CONSTRAINT chk_admin_roles_names_non_empty CHECK (((length(btrim((name_ar)::text)) > 0) AND (length(btrim((name_en)::text)) > 0))),
    CONSTRAINT chk_admin_roles_updated_after_created CHECK ((updated_at >= created_at)),
    CONSTRAINT chk_rbac_roles_hierarchy_bounds CHECK (((((code)::text = 'SUPER_ADMIN'::text) AND ((department_code)::text = 'EXECUTIVE'::text) AND (hierarchy_level = 100)) OR (((code)::text = 'ADMIN'::text) AND ((department_code)::text = 'EXECUTIVE'::text) AND (hierarchy_level = 50)) OR (((code)::text <> ALL ((ARRAY['SUPER_ADMIN'::character varying, 'ADMIN'::character varying])::text[])) AND ((department_code)::text <> 'EXECUTIVE'::text) AND ((hierarchy_level >= 10) AND (hierarchy_level <= 40)))))
);


--
-- Name: entries; Type: TABLE; Schema: settings; Owner: -
--

CREATE TABLE settings.entries (
    key character varying(100) CONSTRAINT system_settings_key_not_null NOT NULL,
    category character varying(40) CONSTRAINT system_settings_category_not_null NOT NULL,
    value_type character varying(20) CONSTRAINT system_settings_value_type_not_null NOT NULL,
    value_text text CONSTRAINT system_settings_value_text_not_null NOT NULL,
    default_value_text text CONSTRAINT system_settings_default_value_text_not_null NOT NULL,
    min_numeric_value numeric(18,4),
    max_numeric_value numeric(18,4),
    name_ar character varying(120) CONSTRAINT system_settings_name_ar_not_null NOT NULL,
    name_en character varying(120) CONSTRAINT system_settings_name_en_not_null NOT NULL,
    description_ar text,
    description_en text,
    unit_ar character varying(30),
    unit_en character varying(30),
    is_editable boolean DEFAULT true CONSTRAINT system_settings_is_editable_not_null NOT NULL,
    is_sensitive boolean DEFAULT false CONSTRAINT system_settings_is_sensitive_not_null NOT NULL,
    version integer DEFAULT 1 CONSTRAINT system_settings_version_not_null NOT NULL,
    updated_by_staff_id uuid,
    created_at timestamp with time zone DEFAULT now() CONSTRAINT system_settings_created_at_not_null NOT NULL,
    updated_at timestamp with time zone DEFAULT now() CONSTRAINT system_settings_updated_at_not_null NOT NULL,
    CONSTRAINT chk_system_settings_boolean_values CHECK ((((value_type)::text <> 'BOOLEAN'::text) OR ((value_text = ANY (ARRAY['true'::text, 'false'::text])) AND (default_value_text = ANY (ARRAY['true'::text, 'false'::text]))))),
    CONSTRAINT chk_system_settings_bounds_valid CHECK (((min_numeric_value IS NULL) OR (max_numeric_value IS NULL) OR (max_numeric_value >= min_numeric_value))),
    CONSTRAINT chk_system_settings_category_format CHECK ((((category)::text = btrim(upper((category)::text))) AND ((category)::text ~ '^[A-Z0-9_]{2,40}$'::text))),
    CONSTRAINT chk_system_settings_integer_bounds CHECK ((((value_type)::text <> 'INTEGER'::text) OR ((value_text ~ '^-?[0-9]+$'::text) AND (default_value_text ~ '^-?[0-9]+$'::text) AND ((min_numeric_value IS NULL) OR ((value_text)::numeric >= min_numeric_value)) AND ((max_numeric_value IS NULL) OR ((value_text)::numeric <= max_numeric_value)) AND ((min_numeric_value IS NULL) OR ((default_value_text)::numeric >= min_numeric_value)) AND ((max_numeric_value IS NULL) OR ((default_value_text)::numeric <= max_numeric_value))))),
    CONSTRAINT chk_system_settings_key_format CHECK ((((key)::text = btrim(lower((key)::text))) AND ((key)::text ~ '^[a-z0-9_]+\.[a-z0-9_]+\.[a-z0-9_]+$'::text))),
    CONSTRAINT chk_system_settings_names_non_empty CHECK (((length(btrim((name_ar)::text)) > 0) AND (length(btrim((name_en)::text)) > 0))),
    CONSTRAINT chk_system_settings_otp_delivery_provider CHECK ((((key)::text <> 'identity.otp.delivery_provider'::text) OR (value_text = ANY (ARRAY['DEV_PREVIEW'::text, 'ANDROID_SMS_GATEWAY'::text])))),
    CONSTRAINT chk_system_settings_queue_hex_color CHECK ((((key)::text <> ALL ((ARRAY['verification.queue.available_color'::character varying, 'verification.queue.in_review_color'::character varying, 'verification.queue.rejected_color'::character varying])::text[])) OR ((value_text ~ '^#[0-9A-Fa-f]{6}$'::text) AND (default_value_text ~ '^#[0-9A-Fa-f]{6}$'::text)))),
    CONSTRAINT chk_system_settings_sms_gateway_url CHECK ((((key)::text <> 'identity.sms_gateway.base_url'::text) OR (value_text ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT chk_system_settings_sms_template_has_code CHECK ((((key)::text <> ALL ((ARRAY['identity.otp.sms_template_ar'::character varying, 'identity.otp.sms_template_en'::character varying])::text[])) OR (POSITION(('{code}'::text) IN (value_text)) > 0))),
    CONSTRAINT chk_system_settings_updated_after_created CHECK ((updated_at >= created_at)),
    CONSTRAINT chk_system_settings_value_non_empty CHECK ((is_sensitive = true) OR ((key)::text = ANY ((ARRAY['identity.sms_gateway.username'::character varying, 'identity.sms_gateway.device_id'::character varying])::text[])) OR ((length(btrim(value_text)) > 0) AND (length(btrim(default_value_text)) > 0))),
    CONSTRAINT chk_system_settings_value_type CHECK (((value_type)::text = ANY ((ARRAY['INTEGER'::character varying, 'DECIMAL'::character varying, 'BOOLEAN'::character varying, 'STRING'::character varying])::text[]))),
    CONSTRAINT chk_system_settings_version_positive CHECK ((version >= 1))
);


--
-- Name: __EFMigrationsHistory; Type: TABLE; Schema: staff; Owner: -
--

CREATE TABLE staff."__EFMigrationsHistory" (
    migration_id character varying(150) NOT NULL,
    product_version character varying(32) NOT NULL
);


--
-- Name: employee_permissions; Type: TABLE; Schema: staff; Owner: -
--

CREATE TABLE staff.employee_permissions (
    id uuid DEFAULT gen_random_uuid() CONSTRAINT admin_staff_permissions_id_not_null NOT NULL,
    staff_id uuid CONSTRAINT admin_staff_permissions_staff_id_not_null NOT NULL,
    permission_code character varying(60) CONSTRAINT admin_staff_permissions_permission_code_not_null NOT NULL,
    assignment_status character varying(20) DEFAULT 'ACTIVE'::character varying CONSTRAINT admin_staff_permissions_assignment_status_not_null NOT NULL,
    granted_by_staff_id uuid CONSTRAINT admin_staff_permissions_granted_by_account_id_not_null NOT NULL,
    granted_at timestamp with time zone DEFAULT now() CONSTRAINT admin_staff_permissions_granted_at_not_null NOT NULL,
    revoked_by_staff_id uuid,
    revoked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() CONSTRAINT admin_staff_permissions_created_at_not_null NOT NULL,
    updated_at timestamp with time zone DEFAULT now() CONSTRAINT admin_staff_permissions_updated_at_not_null NOT NULL,
    effect character varying(10) DEFAULT 'ALLOW'::character varying NOT NULL,
    CONSTRAINT chk_asp_assignment_status CHECK (((assignment_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'REVOKED'::character varying])::text[]))),
    CONSTRAINT chk_asp_updated_after_created CHECK ((updated_at >= created_at)),
    CONSTRAINT chk_employee_permissions_effect CHECK (((effect)::text = ANY ((ARRAY['ALLOW'::character varying, 'DENY'::character varying])::text[]))),
    CONSTRAINT chk_employee_permissions_revocation_lifecycle CHECK (((((assignment_status)::text = 'ACTIVE'::text) AND (revoked_by_staff_id IS NULL) AND (revoked_at IS NULL)) OR (((assignment_status)::text = 'REVOKED'::text) AND (revoked_at IS NOT NULL) AND (revoked_at >= granted_at))))
);


--
-- Name: employee_roles; Type: TABLE; Schema: staff; Owner: -
--

CREATE TABLE staff.employee_roles (
    id uuid DEFAULT gen_random_uuid() CONSTRAINT admin_staff_roles_id_not_null NOT NULL,
    staff_id uuid CONSTRAINT admin_staff_roles_staff_id_not_null NOT NULL,
    role_code character varying(40) CONSTRAINT admin_staff_roles_role_code_not_null NOT NULL,
    assignment_status character varying(20) DEFAULT 'ACTIVE'::character varying CONSTRAINT admin_staff_roles_assignment_status_not_null NOT NULL,
    assigned_by_staff_id uuid,
    assigned_at timestamp with time zone DEFAULT now() CONSTRAINT admin_staff_roles_assigned_at_not_null NOT NULL,
    revoked_by_staff_id uuid,
    revoked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() CONSTRAINT admin_staff_roles_created_at_not_null NOT NULL,
    updated_at timestamp with time zone DEFAULT now() CONSTRAINT admin_staff_roles_updated_at_not_null NOT NULL,
    CONSTRAINT chk_asr_assignment_status CHECK (((assignment_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'REVOKED'::character varying])::text[]))),
    CONSTRAINT chk_asr_revocation_lifecycle CHECK (((((assignment_status)::text = 'ACTIVE'::text) AND (revoked_by_staff_id IS NULL) AND (revoked_at IS NULL)) OR (((assignment_status)::text = 'REVOKED'::text) AND (revoked_at IS NOT NULL) AND (revoked_at >= assigned_at)))),
    CONSTRAINT chk_asr_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: employees; Type: TABLE; Schema: staff; Owner: -
--

CREATE TABLE staff.employees (
    id uuid DEFAULT gen_random_uuid() CONSTRAINT admin_staff_id_not_null NOT NULL,
    employee_code character varying(20) CONSTRAINT admin_staff_employee_code_not_null NOT NULL,
    full_name_ar character varying(150) CONSTRAINT admin_staff_full_name_ar_not_null NOT NULL,
    full_name_en character varying(150) CONSTRAINT admin_staff_full_name_en_not_null NOT NULL,
    department_code character varying(30) CONSTRAINT admin_staff_department_code_not_null NOT NULL,
    employment_status character varying(20) DEFAULT 'ACTIVE'::character varying CONSTRAINT admin_staff_employment_status_not_null NOT NULL,
    hired_at date DEFAULT ((now() AT TIME ZONE 'UTC'::text))::date CONSTRAINT admin_staff_hired_at_not_null NOT NULL,
    created_by_staff_id uuid,
    status_reason text,
    terminated_by_staff_id uuid,
    terminated_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() CONSTRAINT admin_staff_created_at_not_null NOT NULL,
    updated_at timestamp with time zone DEFAULT now() CONSTRAINT admin_staff_updated_at_not_null NOT NULL,
    email character varying(254) CONSTRAINT admin_staff_email_not_null NOT NULL,
    password_hash text CONSTRAINT admin_staff_password_hash_not_null NOT NULL,
    is_system_protected boolean DEFAULT false CONSTRAINT admin_staff_is_system_protected_not_null NOT NULL,
    last_login_at timestamp with time zone,
    failed_login_attempts smallint DEFAULT 0 CONSTRAINT admin_staff_failed_login_attempts_not_null NOT NULL,
    locked_until timestamp with time zone,
    password_updated_at timestamp with time zone,
    password_updated_by_staff_id uuid,
    CONSTRAINT chk_admin_staff_email_format CHECK ((((email)::text = btrim(lower((email)::text))) AND ((length((email)::text) >= 5) AND (length((email)::text) <= 254)) AND ((email)::text ~ '^[^@\s]+@[^@\s.]+\.[^@\s]+$'::text))),
    CONSTRAINT chk_admin_staff_employee_code_format CHECK ((((employee_code)::text = btrim(upper((employee_code)::text))) AND ((employee_code)::text ~ '^[A-Z0-9-]{4,20}$'::text))),
    CONSTRAINT chk_admin_staff_employment_status CHECK (((employment_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'ON_LEAVE'::character varying, 'SUSPENDED'::character varying, 'TERMINATED'::character varying])::text[]))),
    CONSTRAINT chk_admin_staff_failed_login_attempts_non_negative CHECK ((failed_login_attempts >= 0)),
    CONSTRAINT chk_admin_staff_last_login_after_created CHECK (((last_login_at IS NULL) OR (last_login_at >= created_at))),
    CONSTRAINT chk_admin_staff_locked_until_after_created CHECK (((locked_until IS NULL) OR (locked_until >= created_at))),
    CONSTRAINT chk_admin_staff_names_non_empty CHECK (((length(btrim((full_name_ar)::text)) > 0) AND (length(btrim((full_name_en)::text)) > 0))),
    CONSTRAINT chk_admin_staff_no_self_termination CHECK (((terminated_by_staff_id IS NULL) OR (terminated_by_staff_id <> id))),
    CONSTRAINT chk_admin_staff_password_audit_consistency CHECK ((((password_updated_at IS NULL) AND (password_updated_by_staff_id IS NULL)) OR ((password_updated_at IS NOT NULL) AND (password_updated_by_staff_id IS NOT NULL) AND (password_updated_at >= created_at)))),
    CONSTRAINT chk_admin_staff_password_hash_non_empty CHECK ((length(btrim(password_hash)) >= 20)),
    CONSTRAINT chk_admin_staff_status_reason CHECK (((((employment_status)::text = ANY ((ARRAY['SUSPENDED'::character varying, 'TERMINATED'::character varying])::text[])) AND (status_reason IS NOT NULL) AND (length(btrim(status_reason)) > 0)) OR (((employment_status)::text = 'ACTIVE'::text) AND (status_reason IS NULL)) OR (((employment_status)::text = 'ON_LEAVE'::text) AND ((status_reason IS NULL) OR (length(btrim(status_reason)) > 0))))),
    CONSTRAINT chk_admin_staff_termination_lifecycle CHECK (((((employment_status)::text = 'TERMINATED'::text) AND (terminated_by_staff_id IS NOT NULL) AND (terminated_at IS NOT NULL) AND (terminated_at >= created_at)) OR (((employment_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'ON_LEAVE'::character varying, 'SUSPENDED'::character varying])::text[])) AND (terminated_by_staff_id IS NULL) AND (terminated_at IS NULL)))),
    CONSTRAINT chk_admin_staff_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: refresh_tokens; Type: TABLE; Schema: staff; Owner: -
--

CREATE TABLE staff.refresh_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    staff_id uuid NOT NULL,
    token_family_id uuid NOT NULL,
    token_hash character varying(128) NOT NULL,
    client_platform character varying(24) DEFAULT 'WEB'::character varying NOT NULL,
    device_id character varying(128),
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked_at timestamp with time zone,
    replaced_by_token_id uuid,
    revoke_reason character varying(64),
    client_ip character varying(64),
    user_agent character varying(256),
    CONSTRAINT chk_staff_refresh_tokens_client_platform CHECK (((client_platform)::text = ANY ((ARRAY['WEB'::character varying, 'MOBILE'::character varying, 'MOBILE_ANDROID'::character varying, 'MOBILE_IOS'::character varying])::text[]))),
    CONSTRAINT chk_staff_refresh_tokens_expires_after_created CHECK ((expires_at > created_at)),
    CONSTRAINT chk_staff_refresh_tokens_revoked_after_created CHECK (((revoked_at IS NULL) OR (revoked_at >= created_at))),
    CONSTRAINT chk_staff_refresh_tokens_token_hash_non_empty CHECK ((length(btrim((token_hash)::text)) = 64))
);


--
-- Name: seq_employee_code; Type: SEQUENCE; Schema: staff; Owner: -
--

CREATE SEQUENCE staff.seq_employee_code
    START WITH 2
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: company_drafts; Type: TABLE; Schema: verification; Owner: -
--

CREATE TABLE verification.company_drafts (
    request_id uuid NOT NULL,
    company_role character varying(25) NOT NULL,
    enterprise_name character varying(200),
    commercial_registration_number character varying(50),
    transport_license_number character varying(50),
    transport_license_expiry_date date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    cr_expiry_date date,
    CONSTRAINT chk_company_drafts_role CHECK (((company_role)::text = ANY ((ARRAY['BUSINESS_SHIPPER'::character varying, 'TRANSPORT_PARTNER'::character varying])::text[]))),
    CONSTRAINT chk_company_drafts_shipper_no_tp_license CHECK ((((company_role)::text <> 'BUSINESS_SHIPPER'::text) OR ((transport_license_number IS NULL) AND (transport_license_expiry_date IS NULL)))),
    CONSTRAINT chk_company_drafts_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: driver_drafts; Type: TABLE; Schema: verification; Owner: -
--

CREATE TABLE verification.driver_drafts (
    request_id uuid NOT NULL,
    driver_type character varying(20) NOT NULL,
    license_number character varying(50),
    license_category character varying(30),
    license_expiry_date date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_driver_drafts_driver_type CHECK (((driver_type)::text = ANY ((ARRAY['INDEPENDENT'::character varying, 'FLEET'::character varying])::text[]))),
    CONSTRAINT chk_driver_drafts_license_category CHECK (((license_category IS NULL) OR ((license_category)::text = ANY ((ARRAY['HEAVY_TRANSPORT'::character varying, 'PUBLIC_WORKS'::character varying, 'MEDIUM_TRANSPORT'::character varying])::text[])))),
    CONSTRAINT chk_driver_drafts_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: id_drafts; Type: TABLE; Schema: verification; Owner: -
--

CREATE TABLE verification.id_drafts (
    request_id uuid NOT NULL,
    first_name character varying(50),
    second_name character varying(50),
    third_name character varying(50),
    last_name character varying(50),
    id_document_type character varying(30) DEFAULT 'NATIONAL_ID'::character varying,
    nationality_code character(2),
    id_number character varying(30),
    id_issuing_authority character varying(100),
    id_issue_date date,
    id_expiry_date date,
    place_of_birth character varying(100),
    date_of_birth date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_id_drafts_birth_before_issue CHECK (((date_of_birth IS NULL) OR (id_issue_date IS NULL) OR (id_issue_date > date_of_birth))),
    CONSTRAINT chk_id_drafts_dates_order CHECK (((id_issue_date IS NULL) OR (id_expiry_date IS NULL) OR (id_expiry_date > id_issue_date))),
    CONSTRAINT chk_id_drafts_doc_type CHECK (((id_document_type IS NULL) OR ((id_document_type)::text = 'NATIONAL_ID'::text))),
    CONSTRAINT chk_id_drafts_id_number_format CHECK (((id_number IS NULL) OR ((id_number)::text ~ '^[A-Za-z0-9-]+$'::text))),
    CONSTRAINT chk_id_drafts_names_non_empty CHECK ((((first_name IS NULL) OR (length(btrim((first_name)::text)) >= 2)) AND ((second_name IS NULL) OR (length(btrim((second_name)::text)) >= 2)) AND ((third_name IS NULL) OR (length(btrim((third_name)::text)) >= 2)) AND ((last_name IS NULL) OR (length(btrim((last_name)::text)) >= 2)))),
    CONSTRAINT chk_id_drafts_updated_after_created CHECK ((updated_at >= created_at))
);


--
-- Name: staff_queue_restrictions; Type: TABLE; Schema: verification; Owner: -
--

CREATE TABLE verification.staff_queue_restrictions (
    request_id uuid NOT NULL,
    staff_id uuid NOT NULL,
    blocked_until timestamp with time zone,
    reason_code character varying(40) NOT NULL,
    pending_notice_type character varying(40),
    notice_created_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT staff_queue_restrictions_pending_notice_type_check CHECK (((pending_notice_type IS NULL) OR ((pending_notice_type)::text = ANY ((ARRAY['UNLOCKED_BY_ADMIN'::character varying, 'TAKEN_OVER_BY_ADMIN'::character varying, 'EXPIRED'::character varying])::text[])))),
    CONSTRAINT staff_queue_restrictions_reason_code_check CHECK (((reason_code)::text = ANY ((ARRAY['UNLOCKED_BY_ADMIN'::character varying, 'TAKEN_OVER_BY_ADMIN'::character varying, 'EXPIRED'::character varying])::text[])))
);


--
-- Name: logs pk_audit_logs; Type: CONSTRAINT; Schema: audit; Owner: -
--

ALTER TABLE ONLY audit.logs
    ADD CONSTRAINT pk_audit_logs PRIMARY KEY (id);


--
-- Name: approved_attachments approved_attachments_pkey; Type: CONSTRAINT; Schema: documents; Owner: -
--

ALTER TABLE ONLY documents.approved_attachments
    ADD CONSTRAINT approved_attachments_pkey PRIMARY KEY (id);


--
-- Name: attachments pk_attachments; Type: CONSTRAINT; Schema: documents; Owner: -
--

ALTER TABLE ONLY documents.attachments
    ADD CONSTRAINT pk_attachments PRIMARY KEY (id);


--
-- Name: approved_attachments uq_approved_attachments_owner_doc; Type: CONSTRAINT; Schema: documents; Owner: -
--

ALTER TABLE ONLY documents.approved_attachments
    ADD CONSTRAINT uq_approved_attachments_owner_doc UNIQUE (entity_type, owner_id, document_type);


--
-- Name: attachments uq_request_documents_request_type; Type: CONSTRAINT; Schema: documents; Owner: -
--

ALTER TABLE ONLY documents.attachments
    ADD CONSTRAINT uq_request_documents_request_type UNIQUE (request_id, document_type);


--
-- Name: attachments uq_request_documents_storage_key; Type: CONSTRAINT; Schema: documents; Owner: -
--

ALTER TABLE ONLY documents.attachments
    ADD CONSTRAINT uq_request_documents_storage_key UNIQUE (file_storage_key);


--
-- Name: __EFMigrationsHistory pk___ef_migrations_history; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."__EFMigrationsHistory"
    ADD CONSTRAINT pk___ef_migrations_history PRIMARY KEY (migration_id);


--
-- Name: account_deletion_requests pk_account_deletion_requests; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.account_deletion_requests
    ADD CONSTRAINT pk_account_deletion_requests PRIMARY KEY (id);


--
-- Name: refresh_tokens pk_identity_refresh_tokens; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.refresh_tokens
    ADD CONSTRAINT pk_identity_refresh_tokens PRIMARY KEY (id);


--
-- Name: nationalities pk_nationalities; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.nationalities
    ADD CONSTRAINT pk_nationalities PRIMARY KEY (code);


--
-- Name: otp_verifications pk_otp_verifications; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.otp_verifications
    ADD CONSTRAINT pk_otp_verifications PRIMARY KEY (id);


--
-- Name: portals pk_portals; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.portals
    ADD CONSTRAINT pk_portals PRIMARY KEY (code);


--
-- Name: terms_versions pk_terms_versions; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.terms_versions
    ADD CONSTRAINT pk_terms_versions PRIMARY KEY (id);


--
-- Name: user_portal_accounts pk_user_portal_accounts; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.user_portal_accounts
    ADD CONSTRAINT pk_user_portal_accounts PRIMARY KEY (id);


--
-- Name: user_terms_acceptances pk_user_terms_acceptances; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.user_terms_acceptances
    ADD CONSTRAINT pk_user_terms_acceptances PRIMARY KEY (id);


--
-- Name: users pk_users; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.users
    ADD CONSTRAINT pk_users PRIMARY KEY (id);


--
-- Name: nationalities uq_nationalities_name_ar; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.nationalities
    ADD CONSTRAINT uq_nationalities_name_ar UNIQUE (name_ar);


--
-- Name: nationalities uq_nationalities_name_en; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.nationalities
    ADD CONSTRAINT uq_nationalities_name_en UNIQUE (name_en);


--
-- Name: terms_versions uq_terms_versions_role_version; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.terms_versions
    ADD CONSTRAINT uq_terms_versions_role_version UNIQUE (target_role, version_code);


--
-- Name: user_portal_accounts uq_user_portal_accounts_one_per_user; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.user_portal_accounts
    ADD CONSTRAINT uq_user_portal_accounts_one_per_user UNIQUE (user_id);


--
-- Name: user_terms_acceptances uq_user_terms_acceptances_user_version; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.user_terms_acceptances
    ADD CONSTRAINT uq_user_terms_acceptances_user_version UNIQUE (user_id, terms_version_id);


--
-- Name: companies pk_companies; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.companies
    ADD CONSTRAINT pk_companies PRIMARY KEY (id);


--
-- Name: drivers pk_drivers; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.drivers
    ADD CONSTRAINT pk_drivers PRIMARY KEY (id);


--
-- Name: identities pk_identities; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.identities
    ADD CONSTRAINT pk_identities PRIMARY KEY (id);


--
-- Name: partners pk_partners; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.partners
    ADD CONSTRAINT pk_partners PRIMARY KEY (id);


--
-- Name: shippers pk_shippers; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.shippers
    ADD CONSTRAINT pk_shippers PRIMARY KEY (id);


--
-- Name: companies uq_companies_cr_number; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.companies
    ADD CONSTRAINT uq_companies_cr_number UNIQUE (commercial_registration_number);


--
-- Name: companies uq_companies_source_request; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.companies
    ADD CONSTRAINT uq_companies_source_request UNIQUE (source_request_id);


--
-- Name: drivers uq_drivers_license_number; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.drivers
    ADD CONSTRAINT uq_drivers_license_number UNIQUE (license_number);


--
-- Name: drivers uq_drivers_personal_identity; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.drivers
    ADD CONSTRAINT uq_drivers_personal_identity UNIQUE (personal_identity_id);


--
-- Name: drivers uq_drivers_portal_account; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.drivers
    ADD CONSTRAINT uq_drivers_portal_account UNIQUE (portal_account_id);


--
-- Name: drivers uq_drivers_source_request; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.drivers
    ADD CONSTRAINT uq_drivers_source_request UNIQUE (source_request_id);


--
-- Name: identities uq_identities_nationality_id_number; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.identities
    ADD CONSTRAINT uq_identities_nationality_id_number UNIQUE (nationality_code, id_number);


--
-- Name: identities uq_identities_source_request; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.identities
    ADD CONSTRAINT uq_identities_source_request UNIQUE (source_request_id);


--
-- Name: identities uq_identities_user; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.identities
    ADD CONSTRAINT uq_identities_user UNIQUE (user_id);


--
-- Name: partners uq_partners_commercial_entity; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.partners
    ADD CONSTRAINT uq_partners_commercial_entity UNIQUE (commercial_entity_id);


--
-- Name: partners uq_partners_company_code; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.partners
    ADD CONSTRAINT uq_partners_company_code UNIQUE (company_code);


--
-- Name: partners uq_partners_portal_account; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.partners
    ADD CONSTRAINT uq_partners_portal_account UNIQUE (portal_account_id);


--
-- Name: partners uq_partners_source_request; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.partners
    ADD CONSTRAINT uq_partners_source_request UNIQUE (source_request_id);


--
-- Name: partners uq_partners_transport_license; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.partners
    ADD CONSTRAINT uq_partners_transport_license UNIQUE (transport_license_number);


--
-- Name: shippers uq_shippers_commercial_entity; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.shippers
    ADD CONSTRAINT uq_shippers_commercial_entity UNIQUE (commercial_entity_id);


--
-- Name: shippers uq_shippers_personal_identity; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.shippers
    ADD CONSTRAINT uq_shippers_personal_identity UNIQUE (personal_identity_id);


--
-- Name: shippers uq_shippers_portal_account; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.shippers
    ADD CONSTRAINT uq_shippers_portal_account UNIQUE (portal_account_id);


--
-- Name: shippers uq_shippers_source_request; Type: CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.shippers
    ADD CONSTRAINT uq_shippers_source_request UNIQUE (source_request_id);


--
-- Name: departments pk_admin_departments; Type: CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.departments
    ADD CONSTRAINT pk_admin_departments PRIMARY KEY (code);


--
-- Name: permissions pk_admin_permissions; Type: CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.permissions
    ADD CONSTRAINT pk_admin_permissions PRIMARY KEY (code);


--
-- Name: role_permissions pk_admin_role_permissions; Type: CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.role_permissions
    ADD CONSTRAINT pk_admin_role_permissions PRIMARY KEY (role_code, permission_code);


--
-- Name: roles pk_admin_roles; Type: CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.roles
    ADD CONSTRAINT pk_admin_roles PRIMARY KEY (code);


--
-- Name: departments uq_admin_departments_name_ar; Type: CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.departments
    ADD CONSTRAINT uq_admin_departments_name_ar UNIQUE (name_ar);


--
-- Name: departments uq_admin_departments_name_en; Type: CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.departments
    ADD CONSTRAINT uq_admin_departments_name_en UNIQUE (name_en);


--
-- Name: permissions uq_admin_permissions_name_ar; Type: CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.permissions
    ADD CONSTRAINT uq_admin_permissions_name_ar UNIQUE (name_ar);


--
-- Name: permissions uq_admin_permissions_name_en; Type: CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.permissions
    ADD CONSTRAINT uq_admin_permissions_name_en UNIQUE (name_en);


--
-- Name: roles uq_admin_roles_name_ar; Type: CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.roles
    ADD CONSTRAINT uq_admin_roles_name_ar UNIQUE (name_ar);


--
-- Name: roles uq_admin_roles_name_en; Type: CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.roles
    ADD CONSTRAINT uq_admin_roles_name_en UNIQUE (name_en);


--
-- Name: entries pk_entries; Type: CONSTRAINT; Schema: settings; Owner: -
--

ALTER TABLE ONLY settings.entries
    ADD CONSTRAINT pk_entries PRIMARY KEY (key);


--
-- Name: __EFMigrationsHistory pk___ef_migrations_history; Type: CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff."__EFMigrationsHistory"
    ADD CONSTRAINT pk___ef_migrations_history PRIMARY KEY (migration_id);


--
-- Name: employees pk_admin_staff; Type: CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employees
    ADD CONSTRAINT pk_admin_staff PRIMARY KEY (id);


--
-- Name: employee_permissions pk_admin_staff_permissions; Type: CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employee_permissions
    ADD CONSTRAINT pk_admin_staff_permissions PRIMARY KEY (id);


--
-- Name: employee_roles pk_admin_staff_roles; Type: CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employee_roles
    ADD CONSTRAINT pk_admin_staff_roles PRIMARY KEY (id);


--
-- Name: refresh_tokens pk_staff_refresh_tokens; Type: CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.refresh_tokens
    ADD CONSTRAINT pk_staff_refresh_tokens PRIMARY KEY (id);


--
-- Name: employees uq_admin_staff_email; Type: CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employees
    ADD CONSTRAINT uq_admin_staff_email UNIQUE (email);


--
-- Name: employees uq_admin_staff_employee_code; Type: CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employees
    ADD CONSTRAINT uq_admin_staff_employee_code UNIQUE (employee_code);


--
-- Name: company_drafts pk_company_drafts; Type: CONSTRAINT; Schema: verification; Owner: -
--

ALTER TABLE ONLY verification.company_drafts
    ADD CONSTRAINT pk_company_drafts PRIMARY KEY (request_id);


--
-- Name: driver_drafts pk_driver_drafts; Type: CONSTRAINT; Schema: verification; Owner: -
--

ALTER TABLE ONLY verification.driver_drafts
    ADD CONSTRAINT pk_driver_drafts PRIMARY KEY (request_id);


--
-- Name: id_drafts pk_id_drafts; Type: CONSTRAINT; Schema: verification; Owner: -
--

ALTER TABLE ONLY verification.id_drafts
    ADD CONSTRAINT pk_id_drafts PRIMARY KEY (request_id);


--
-- Name: requests pk_requests; Type: CONSTRAINT; Schema: verification; Owner: -
--

ALTER TABLE ONLY verification.requests
    ADD CONSTRAINT pk_requests PRIMARY KEY (id);


--
-- Name: staff_queue_restrictions pk_staff_queue_restrictions; Type: CONSTRAINT; Schema: verification; Owner: -
--

ALTER TABLE ONLY verification.staff_queue_restrictions
    ADD CONSTRAINT pk_staff_queue_restrictions PRIMARY KEY (request_id, staff_id);


--
-- Name: idx_audit_logs_action_created; Type: INDEX; Schema: audit; Owner: -
--

CREATE INDEX idx_audit_logs_action_created ON audit.logs USING btree (action_code, created_at DESC);


--
-- Name: idx_audit_logs_actor_created; Type: INDEX; Schema: audit; Owner: -
--

CREATE INDEX idx_audit_logs_actor_created ON audit.logs USING btree (actor_type, actor_id, created_at DESC);


--
-- Name: idx_audit_logs_target_created; Type: INDEX; Schema: audit; Owner: -
--

CREATE INDEX idx_audit_logs_target_created ON audit.logs USING btree (target_schema, target_table, target_id, created_at DESC);


--
-- Name: idx_approved_attachments_source_request; Type: INDEX; Schema: documents; Owner: -
--

CREATE INDEX idx_approved_attachments_source_request ON documents.approved_attachments USING btree (source_request_id);


--
-- Name: idx_approved_attachments_user; Type: INDEX; Schema: documents; Owner: -
--

CREATE INDEX idx_approved_attachments_user ON documents.approved_attachments USING btree (user_id);


--
-- Name: idx_account_deletion_requests_status_requested; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX idx_account_deletion_requests_status_requested ON identity.account_deletion_requests USING btree (status, requested_at_utc);


--
-- Name: idx_identity_refresh_tokens_active_user; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX idx_identity_refresh_tokens_active_user ON identity.refresh_tokens USING btree (user_id, expires_at) WHERE (revoked_at IS NULL);


--
-- Name: idx_identity_refresh_tokens_family; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX idx_identity_refresh_tokens_family ON identity.refresh_tokens USING btree (token_family_id);


--
-- Name: idx_otp_verifications_expires_at; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX idx_otp_verifications_expires_at ON identity.otp_verifications USING btree (expires_at) WHERE (verified_at IS NULL);


--
-- Name: idx_otp_verifications_lookup; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX idx_otp_verifications_lookup ON identity.otp_verifications USING btree (country_code, phone_number, portal_code, created_at DESC);


--
-- Name: idx_terms_versions_created_by_staff; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX idx_terms_versions_created_by_staff ON identity.terms_versions USING btree (created_by_staff_id);


--
-- Name: uq_account_deletion_requests_one_pending_per_user; Type: INDEX; Schema: identity; Owner: -
--

CREATE UNIQUE INDEX uq_account_deletion_requests_one_pending_per_user ON identity.account_deletion_requests USING btree (user_id) WHERE ((status)::text = 'PENDING'::text);


--
-- Name: uq_arab_nationalities_dial_code; Type: INDEX; Schema: identity; Owner: -
--

CREATE UNIQUE INDEX uq_arab_nationalities_dial_code ON identity.nationalities USING btree (dial_code) WHERE (dial_code IS NOT NULL);


--
-- Name: uq_identity_refresh_tokens_hash; Type: INDEX; Schema: identity; Owner: -
--

CREATE UNIQUE INDEX uq_identity_refresh_tokens_hash ON identity.refresh_tokens USING btree (token_hash);


--
-- Name: uq_terms_versions_one_active_per_role; Type: INDEX; Schema: identity; Owner: -
--

CREATE UNIQUE INDEX uq_terms_versions_one_active_per_role ON identity.terms_versions USING btree (target_role) WHERE (is_active = true);


--
-- Name: uq_users_country_phone; Type: INDEX; Schema: identity; Owner: -
--

CREATE UNIQUE INDEX uq_users_country_phone ON identity.users USING btree (country_code, phone_number) WHERE ((global_status)::text <> 'DELETED'::text);


--
-- Name: uq_users_email_lower; Type: INDEX; Schema: identity; Owner: -
--

CREATE UNIQUE INDEX uq_users_email_lower ON identity.users USING btree (lower((email)::text)) WHERE (email IS NOT NULL);


--
-- Name: ux_users_customer_code; Type: INDEX; Schema: identity; Owner: -
--

CREATE UNIQUE INDEX ux_users_customer_code ON identity.users USING btree (customer_code);


--
-- Name: idx_companies_approved_by_staff; Type: INDEX; Schema: profiles; Owner: -
--

CREATE INDEX idx_companies_approved_by_staff ON profiles.companies USING btree (approved_by_staff_id);


--
-- Name: idx_drivers_approved_by_staff; Type: INDEX; Schema: profiles; Owner: -
--

CREATE INDEX idx_drivers_approved_by_staff ON profiles.drivers USING btree (approved_by_staff_id);


--
-- Name: idx_identities_approved_by_staff; Type: INDEX; Schema: profiles; Owner: -
--

CREATE INDEX idx_identities_approved_by_staff ON profiles.identities USING btree (approved_by_staff_id);


--
-- Name: idx_partners_approved_by_staff; Type: INDEX; Schema: profiles; Owner: -
--

CREATE INDEX idx_partners_approved_by_staff ON profiles.partners USING btree (approved_by_staff_id);


--
-- Name: idx_shippers_approved_by_staff; Type: INDEX; Schema: profiles; Owner: -
--

CREATE INDEX idx_shippers_approved_by_staff ON profiles.shippers USING btree (approved_by_staff_id);


--
-- Name: idx_admin_permissions_department_owner; Type: INDEX; Schema: rbac; Owner: -
--

CREATE INDEX idx_admin_permissions_department_owner ON rbac.permissions USING btree (department_code, is_active);


--
-- Name: idx_admin_permissions_domain; Type: INDEX; Schema: rbac; Owner: -
--

CREATE INDEX idx_admin_permissions_domain ON rbac.permissions USING btree (domain_code, is_active);


--
-- Name: idx_arp_permission_code; Type: INDEX; Schema: rbac; Owner: -
--

CREATE INDEX idx_arp_permission_code ON rbac.role_permissions USING btree (permission_code, role_code);


--
-- Name: ix_admin_departments_default_role_code; Type: INDEX; Schema: rbac; Owner: -
--

CREATE INDEX ix_admin_departments_default_role_code ON rbac.departments USING btree (default_role_code);


--
-- Name: ix_rbac_roles_department_level; Type: INDEX; Schema: rbac; Owner: -
--

CREATE INDEX ix_rbac_roles_department_level ON rbac.roles USING btree (department_code, hierarchy_level DESC, code);


--
-- Name: idx_entries_category; Type: INDEX; Schema: settings; Owner: -
--

CREATE INDEX idx_entries_category ON settings.entries USING btree (category, key);


--
-- Name: idx_entries_updated_by_staff; Type: INDEX; Schema: settings; Owner: -
--

CREATE INDEX idx_entries_updated_by_staff ON settings.entries USING btree (updated_by_staff_id) WHERE (updated_by_staff_id IS NOT NULL);


--
-- Name: idx_admin_staff_dept_status; Type: INDEX; Schema: staff; Owner: -
--

CREATE INDEX idx_admin_staff_dept_status ON staff.employees USING btree (department_code, employment_status, created_at DESC);


--
-- Name: idx_admin_staff_status; Type: INDEX; Schema: staff; Owner: -
--

CREATE INDEX idx_admin_staff_status ON staff.employees USING btree (employment_status, hired_at DESC);


--
-- Name: idx_asp_staff_status; Type: INDEX; Schema: staff; Owner: -
--

CREATE INDEX idx_asp_staff_status ON staff.employee_permissions USING btree (staff_id, assignment_status, granted_at DESC);


--
-- Name: idx_asr_role_status; Type: INDEX; Schema: staff; Owner: -
--

CREATE INDEX idx_asr_role_status ON staff.employee_roles USING btree (role_code, assignment_status, assigned_at DESC);


--
-- Name: idx_asr_staff_status; Type: INDEX; Schema: staff; Owner: -
--

CREATE INDEX idx_asr_staff_status ON staff.employee_roles USING btree (staff_id, assignment_status, assigned_at DESC);


--
-- Name: idx_staff_refresh_tokens_active_staff; Type: INDEX; Schema: staff; Owner: -
--

CREATE INDEX idx_staff_refresh_tokens_active_staff ON staff.refresh_tokens USING btree (staff_id, expires_at) WHERE (revoked_at IS NULL);


--
-- Name: idx_staff_refresh_tokens_family; Type: INDEX; Schema: staff; Owner: -
--

CREATE INDEX idx_staff_refresh_tokens_family ON staff.refresh_tokens USING btree (token_family_id);


--
-- Name: uq_admin_staff_single_root_protected; Type: INDEX; Schema: staff; Owner: -
--

CREATE UNIQUE INDEX uq_admin_staff_single_root_protected ON staff.employees USING btree (is_system_protected) WHERE (is_system_protected = true);


--
-- Name: uq_asr_one_active_staff_role; Type: INDEX; Schema: staff; Owner: -
--

CREATE UNIQUE INDEX uq_asr_one_active_staff_role ON staff.employee_roles USING btree (staff_id, role_code) WHERE ((assignment_status)::text = 'ACTIVE'::text);


--
-- Name: uq_employee_permissions_active_grant; Type: INDEX; Schema: staff; Owner: -
--

CREATE UNIQUE INDEX uq_employee_permissions_active_grant ON staff.employee_permissions USING btree (staff_id, permission_code) WHERE ((assignment_status)::text = 'ACTIVE'::text);


--
-- Name: uq_employee_roles_single_active_super_admin; Type: INDEX; Schema: staff; Owner: -
--

CREATE UNIQUE INDEX uq_employee_roles_single_active_super_admin ON staff.employee_roles USING btree (role_code) WHERE (((role_code)::text = 'SUPER_ADMIN'::text) AND ((assignment_status)::text = 'ACTIVE'::text));


--
-- Name: uq_staff_refresh_tokens_hash; Type: INDEX; Schema: staff; Owner: -
--

CREATE UNIQUE INDEX uq_staff_refresh_tokens_hash ON staff.refresh_tokens USING btree (token_hash);


--
-- Name: idx_id_drafts_nationality_code; Type: INDEX; Schema: verification; Owner: -
--

CREATE INDEX idx_id_drafts_nationality_code ON verification.id_drafts USING btree (nationality_code) WHERE (nationality_code IS NOT NULL);


--
-- Name: idx_requests_assigned_active; Type: INDEX; Schema: verification; Owner: -
--

CREATE INDEX idx_requests_assigned_active ON verification.requests USING btree (assigned_staff_id, assignment_expires_at) WHERE ((assigned_staff_id IS NOT NULL) AND ((status)::text = 'SUBMITTED'::text));


--
-- Name: idx_requests_portal_account; Type: INDEX; Schema: verification; Owner: -
--

CREATE INDEX idx_requests_portal_account ON verification.requests USING btree (portal_account_id, request_type);


--
-- Name: idx_requests_review_queue; Type: INDEX; Schema: verification; Owner: -
--

CREATE INDEX idx_requests_review_queue ON verification.requests USING btree (request_type, submitted_at) WHERE ((status)::text = 'SUBMITTED'::text);


--
-- Name: idx_requests_reviewed_by_staff; Type: INDEX; Schema: verification; Owner: -
--

CREATE INDEX idx_requests_reviewed_by_staff ON verification.requests USING btree (reviewed_by_staff_id) WHERE (reviewed_by_staff_id IS NOT NULL);


--
-- Name: idx_requests_submission_group; Type: INDEX; Schema: verification; Owner: -
--

CREATE INDEX idx_requests_submission_group ON verification.requests USING btree (submission_group_id) WHERE (submission_group_id IS NOT NULL);


--
-- Name: idx_requests_user_type_created; Type: INDEX; Schema: verification; Owner: -
--

CREATE INDEX idx_requests_user_type_created ON verification.requests USING btree (user_id, request_type, created_at DESC);


--
-- Name: idx_staff_queue_restrictions_staff_block; Type: INDEX; Schema: verification; Owner: -
--

CREATE INDEX idx_staff_queue_restrictions_staff_block ON verification.staff_queue_restrictions USING btree (staff_id, blocked_until) WHERE (blocked_until IS NOT NULL);


--
-- Name: idx_staff_queue_restrictions_staff_notice; Type: INDEX; Schema: verification; Owner: -
--

CREATE INDEX idx_staff_queue_restrictions_staff_notice ON verification.staff_queue_restrictions USING btree (staff_id, notice_created_at) WHERE (pending_notice_type IS NOT NULL);


--
-- Name: uq_requests_one_company_per_account; Type: INDEX; Schema: verification; Owner: -
--

CREATE UNIQUE INDEX uq_requests_one_company_per_account ON verification.requests USING btree (portal_account_id) WHERE ((request_type)::text = 'COMPANY'::text);


--
-- Name: uq_requests_one_driver_per_account; Type: INDEX; Schema: verification; Owner: -
--

CREATE UNIQUE INDEX uq_requests_one_driver_per_account ON verification.requests USING btree (portal_account_id) WHERE ((request_type)::text = 'DRIVER'::text);


--
-- Name: uq_requests_one_personal_id_per_user; Type: INDEX; Schema: verification; Owner: -
--

CREATE UNIQUE INDEX uq_requests_one_personal_id_per_user ON verification.requests USING btree (user_id) WHERE ((request_type)::text = 'PERSONAL_ID'::text);


--
-- Name: logs trg_audit_logs_immutable; Type: TRIGGER; Schema: audit; Owner: -
--

CREATE TRIGGER trg_audit_logs_immutable BEFORE DELETE OR UPDATE ON audit.logs FOR EACH ROW EXECUTE FUNCTION audit.guard_logs_immutable();


--
-- Name: approved_attachments trg_approved_attachments_set_updated_at; Type: TRIGGER; Schema: documents; Owner: -
--

CREATE TRIGGER trg_approved_attachments_set_updated_at BEFORE UPDATE ON documents.approved_attachments FOR EACH ROW EXECUTE FUNCTION documents.set_updated_at();


--
-- Name: attachments trg_attachments_guard_delete; Type: TRIGGER; Schema: documents; Owner: -
--

CREATE TRIGGER trg_attachments_guard_delete BEFORE DELETE ON documents.attachments FOR EACH ROW EXECUTE FUNCTION documents.guard_attachment_delete();


--
-- Name: attachments trg_attachments_set_updated_at; Type: TRIGGER; Schema: documents; Owner: -
--

CREATE TRIGGER trg_attachments_set_updated_at BEFORE UPDATE ON documents.attachments FOR EACH ROW EXECUTE FUNCTION documents.set_updated_at();


--
-- Name: attachments trg_attachments_validate; Type: TRIGGER; Schema: documents; Owner: -
--

CREATE TRIGGER trg_attachments_validate BEFORE INSERT OR UPDATE ON documents.attachments FOR EACH ROW EXECUTE FUNCTION documents.validate_attachment();


--
-- Name: otp_verifications trg_otp_verifications_validate; Type: TRIGGER; Schema: identity; Owner: -
--

CREATE TRIGGER trg_otp_verifications_validate BEFORE INSERT ON identity.otp_verifications FOR EACH ROW EXECUTE FUNCTION identity.validate_otp_verification();


--
-- Name: portals trg_portals_set_updated_at; Type: TRIGGER; Schema: identity; Owner: -
--

CREATE TRIGGER trg_portals_set_updated_at BEFORE UPDATE ON identity.portals FOR EACH ROW EXECUTE FUNCTION identity.set_updated_at();


--
-- Name: terms_versions trg_terms_versions_set_updated_at; Type: TRIGGER; Schema: identity; Owner: -
--

CREATE TRIGGER trg_terms_versions_set_updated_at BEFORE UPDATE ON identity.terms_versions FOR EACH ROW EXECUTE FUNCTION identity.set_updated_at();


--
-- Name: user_portal_accounts trg_user_portal_accounts_revoke_refresh_tokens; Type: TRIGGER; Schema: identity; Owner: -
--

CREATE TRIGGER trg_user_portal_accounts_revoke_refresh_tokens AFTER UPDATE OF account_status ON identity.user_portal_accounts FOR EACH ROW EXECUTE FUNCTION identity.revoke_refresh_tokens_on_account_freeze();


--
-- Name: user_portal_accounts trg_user_portal_accounts_set_updated_at; Type: TRIGGER; Schema: identity; Owner: -
--

CREATE TRIGGER trg_user_portal_accounts_set_updated_at BEFORE UPDATE ON identity.user_portal_accounts FOR EACH ROW EXECUTE FUNCTION identity.set_updated_at();


--
-- Name: user_portal_accounts trg_user_portal_accounts_validate; Type: TRIGGER; Schema: identity; Owner: -
--

CREATE TRIGGER trg_user_portal_accounts_validate BEFORE INSERT OR UPDATE ON identity.user_portal_accounts FOR EACH ROW EXECUTE FUNCTION identity.validate_user_portal_account();


--
-- Name: user_terms_acceptances trg_user_terms_acceptances_immutable; Type: TRIGGER; Schema: identity; Owner: -
--

CREATE TRIGGER trg_user_terms_acceptances_immutable BEFORE DELETE OR UPDATE ON identity.user_terms_acceptances FOR EACH ROW EXECUTE FUNCTION identity.guard_user_terms_acceptance_immutability();


--
-- Name: user_terms_acceptances trg_user_terms_acceptances_validate; Type: TRIGGER; Schema: identity; Owner: -
--

CREATE TRIGGER trg_user_terms_acceptances_validate BEFORE INSERT ON identity.user_terms_acceptances FOR EACH ROW EXECUTE FUNCTION identity.validate_user_terms_acceptance();


--
-- Name: users trg_users_01_normalize_and_guard_names; Type: TRIGGER; Schema: identity; Owner: -
--

CREATE TRIGGER trg_users_01_normalize_and_guard_names BEFORE INSERT OR UPDATE ON identity.users FOR EACH ROW EXECUTE FUNCTION identity.normalize_and_guard_user();


--
-- Name: users trg_users_normalize_email; Type: TRIGGER; Schema: identity; Owner: -
--

CREATE TRIGGER trg_users_normalize_email BEFORE INSERT OR UPDATE ON identity.users FOR EACH ROW EXECUTE FUNCTION identity.normalize_user_email();


--
-- Name: users trg_users_propagate_status_to_accounts; Type: TRIGGER; Schema: identity; Owner: -
--

CREATE TRIGGER trg_users_propagate_status_to_accounts AFTER UPDATE OF global_status ON identity.users FOR EACH ROW EXECUTE FUNCTION identity.propagate_user_status_to_accounts();


--
-- Name: users trg_users_revoke_refresh_tokens; Type: TRIGGER; Schema: identity; Owner: -
--

CREATE TRIGGER trg_users_revoke_refresh_tokens AFTER UPDATE OF global_status ON identity.users FOR EACH ROW EXECUTE FUNCTION identity.revoke_refresh_tokens_on_user_freeze();


--
-- Name: users trg_users_set_updated_at; Type: TRIGGER; Schema: identity; Owner: -
--

CREATE TRIGGER trg_users_set_updated_at BEFORE UPDATE ON identity.users FOR EACH ROW EXECUTE FUNCTION identity.set_updated_at();


--
-- Name: companies trg_companies_set_updated_at; Type: TRIGGER; Schema: profiles; Owner: -
--

CREATE TRIGGER trg_companies_set_updated_at BEFORE UPDATE ON profiles.companies FOR EACH ROW EXECUTE FUNCTION profiles.set_updated_at();


--
-- Name: drivers trg_drivers_set_updated_at; Type: TRIGGER; Schema: profiles; Owner: -
--

CREATE TRIGGER trg_drivers_set_updated_at BEFORE UPDATE ON profiles.drivers FOR EACH ROW EXECUTE FUNCTION profiles.set_updated_at();


--
-- Name: drivers trg_drivers_validate; Type: TRIGGER; Schema: profiles; Owner: -
--

CREATE TRIGGER trg_drivers_validate BEFORE INSERT OR UPDATE ON profiles.drivers FOR EACH ROW EXECUTE FUNCTION profiles.validate_driver_profile();


--
-- Name: identities trg_identities_set_updated_at; Type: TRIGGER; Schema: profiles; Owner: -
--

CREATE TRIGGER trg_identities_set_updated_at BEFORE UPDATE ON profiles.identities FOR EACH ROW EXECUTE FUNCTION profiles.set_updated_at();


--
-- Name: partners trg_partners_set_updated_at; Type: TRIGGER; Schema: profiles; Owner: -
--

CREATE TRIGGER trg_partners_set_updated_at BEFORE UPDATE ON profiles.partners FOR EACH ROW EXECUTE FUNCTION profiles.set_updated_at();


--
-- Name: partners trg_partners_validate; Type: TRIGGER; Schema: profiles; Owner: -
--

CREATE TRIGGER trg_partners_validate BEFORE INSERT OR UPDATE ON profiles.partners FOR EACH ROW EXECUTE FUNCTION profiles.validate_partner_profile();


--
-- Name: shippers trg_shippers_set_updated_at; Type: TRIGGER; Schema: profiles; Owner: -
--

CREATE TRIGGER trg_shippers_set_updated_at BEFORE UPDATE ON profiles.shippers FOR EACH ROW EXECUTE FUNCTION profiles.set_updated_at();


--
-- Name: shippers trg_shippers_validate; Type: TRIGGER; Schema: profiles; Owner: -
--

CREATE TRIGGER trg_shippers_validate BEFORE INSERT OR UPDATE ON profiles.shippers FOR EACH ROW EXECUTE FUNCTION profiles.validate_shipper_profile();


--
-- Name: departments trg_departments_set_updated_at; Type: TRIGGER; Schema: rbac; Owner: -
--

CREATE TRIGGER trg_departments_set_updated_at BEFORE UPDATE ON rbac.departments FOR EACH ROW EXECUTE FUNCTION rbac.set_updated_at();


--
-- Name: permissions trg_permissions_set_updated_at; Type: TRIGGER; Schema: rbac; Owner: -
--

CREATE TRIGGER trg_permissions_set_updated_at BEFORE UPDATE ON rbac.permissions FOR EACH ROW EXECUTE FUNCTION rbac.set_updated_at();


--
-- Name: permissions trg_permissions_validate; Type: TRIGGER; Schema: rbac; Owner: -
--

CREATE TRIGGER trg_permissions_validate BEFORE INSERT OR UPDATE ON rbac.permissions FOR EACH ROW EXECUTE FUNCTION rbac.validate_permission();


--
-- Name: role_permissions trg_role_permissions_validate; Type: TRIGGER; Schema: rbac; Owner: -
--

CREATE TRIGGER trg_role_permissions_validate BEFORE INSERT OR DELETE ON rbac.role_permissions FOR EACH ROW EXECUTE FUNCTION rbac.validate_role_permission();


--
-- Name: roles trg_roles_protect_system; Type: TRIGGER; Schema: rbac; Owner: -
--

CREATE TRIGGER trg_roles_protect_system BEFORE INSERT OR DELETE OR UPDATE ON rbac.roles FOR EACH ROW EXECUTE FUNCTION rbac.protect_system_role();


--
-- Name: roles trg_roles_set_updated_at; Type: TRIGGER; Schema: rbac; Owner: -
--

CREATE TRIGGER trg_roles_set_updated_at BEFORE UPDATE ON rbac.roles FOR EACH ROW EXECUTE FUNCTION rbac.set_updated_at();


--
-- Name: entries trg_entries_set_updated_at; Type: TRIGGER; Schema: settings; Owner: -
--

CREATE TRIGGER trg_entries_set_updated_at BEFORE UPDATE ON settings.entries FOR EACH ROW EXECUTE FUNCTION settings.set_updated_at();


--
-- Name: employee_permissions trg_employee_permissions_set_updated_at; Type: TRIGGER; Schema: staff; Owner: -
--

CREATE TRIGGER trg_employee_permissions_set_updated_at BEFORE UPDATE ON staff.employee_permissions FOR EACH ROW EXECUTE FUNCTION staff.set_updated_at();


--
-- Name: employee_permissions trg_employee_permissions_validate; Type: TRIGGER; Schema: staff; Owner: -
--

CREATE TRIGGER trg_employee_permissions_validate BEFORE INSERT OR UPDATE ON staff.employee_permissions FOR EACH ROW EXECUTE FUNCTION staff.validate_employee_permission();


--
-- Name: employee_roles trg_employee_roles_set_updated_at; Type: TRIGGER; Schema: staff; Owner: -
--

CREATE TRIGGER trg_employee_roles_set_updated_at BEFORE UPDATE ON staff.employee_roles FOR EACH ROW EXECUTE FUNCTION staff.set_updated_at();


--
-- Name: employee_roles trg_employee_roles_validate; Type: TRIGGER; Schema: staff; Owner: -
--

CREATE TRIGGER trg_employee_roles_validate BEFORE INSERT OR DELETE OR UPDATE ON staff.employee_roles FOR EACH ROW EXECUTE FUNCTION staff.validate_employee_role();


--
-- Name: employees trg_employees_propagate_status; Type: TRIGGER; Schema: staff; Owner: -
--

CREATE TRIGGER trg_employees_propagate_status AFTER UPDATE OF employment_status, department_code ON staff.employees FOR EACH ROW EXECUTE FUNCTION staff.propagate_employee_status();


--
-- Name: employees trg_employees_set_updated_at; Type: TRIGGER; Schema: staff; Owner: -
--

CREATE TRIGGER trg_employees_set_updated_at BEFORE UPDATE ON staff.employees FOR EACH ROW EXECUTE FUNCTION staff.set_updated_at();


--
-- Name: employees trg_employees_validate; Type: TRIGGER; Schema: staff; Owner: -
--

CREATE TRIGGER trg_employees_validate BEFORE INSERT OR DELETE OR UPDATE ON staff.employees FOR EACH ROW EXECUTE FUNCTION staff.validate_employee();


--
-- Name: company_drafts trg_company_drafts_guard_delete; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_company_drafts_guard_delete BEFORE DELETE ON verification.company_drafts FOR EACH ROW EXECUTE FUNCTION verification.guard_draft_child_delete();


--
-- Name: company_drafts trg_company_drafts_set_updated_at; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_company_drafts_set_updated_at BEFORE UPDATE ON verification.company_drafts FOR EACH ROW EXECUTE FUNCTION verification.set_updated_at();


--
-- Name: company_drafts trg_company_drafts_validate; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_company_drafts_validate BEFORE INSERT OR UPDATE ON verification.company_drafts FOR EACH ROW EXECUTE FUNCTION verification.validate_subtype_draft();


--
-- Name: driver_drafts trg_driver_drafts_guard_delete; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_driver_drafts_guard_delete BEFORE DELETE ON verification.driver_drafts FOR EACH ROW EXECUTE FUNCTION verification.guard_draft_child_delete();


--
-- Name: driver_drafts trg_driver_drafts_set_updated_at; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_driver_drafts_set_updated_at BEFORE UPDATE ON verification.driver_drafts FOR EACH ROW EXECUTE FUNCTION verification.set_updated_at();


--
-- Name: driver_drafts trg_driver_drafts_validate; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_driver_drafts_validate BEFORE INSERT OR UPDATE ON verification.driver_drafts FOR EACH ROW EXECUTE FUNCTION verification.validate_subtype_draft();


--
-- Name: id_drafts trg_id_drafts_guard_delete; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_id_drafts_guard_delete BEFORE DELETE ON verification.id_drafts FOR EACH ROW EXECUTE FUNCTION verification.guard_draft_child_delete();


--
-- Name: id_drafts trg_id_drafts_set_updated_at; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_id_drafts_set_updated_at BEFORE UPDATE ON verification.id_drafts FOR EACH ROW EXECUTE FUNCTION verification.set_updated_at();


--
-- Name: id_drafts trg_id_drafts_validate; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_id_drafts_validate BEFORE INSERT OR UPDATE ON verification.id_drafts FOR EACH ROW EXECUTE FUNCTION verification.validate_subtype_draft();


--
-- Name: requests trg_requests_clear_cooldown_on_finalize; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_requests_clear_cooldown_on_finalize AFTER UPDATE OF status ON verification.requests FOR EACH ROW EXECUTE FUNCTION verification.clear_cooldown_on_request_finalized();


--
-- Name: requests trg_requests_guard_delete; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_requests_guard_delete BEFORE DELETE ON verification.requests FOR EACH ROW EXECUTE FUNCTION verification.guard_requests_delete();


--
-- Name: requests trg_requests_set_updated_at; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_requests_set_updated_at BEFORE UPDATE ON verification.requests FOR EACH ROW EXECUTE FUNCTION verification.set_updated_at();


--
-- Name: requests trg_requests_validate; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_requests_validate BEFORE INSERT OR UPDATE ON verification.requests FOR EACH ROW EXECUTE FUNCTION verification.validate_request();


--
-- Name: staff_queue_restrictions trg_staff_queue_restrictions_set_updated_at; Type: TRIGGER; Schema: verification; Owner: -
--

CREATE TRIGGER trg_staff_queue_restrictions_set_updated_at BEFORE UPDATE ON verification.staff_queue_restrictions FOR EACH ROW EXECUTE FUNCTION verification.set_updated_at();


--
-- Name: approved_attachments approved_attachments_source_request_id_fkey; Type: FK CONSTRAINT; Schema: documents; Owner: -
--

ALTER TABLE ONLY documents.approved_attachments
    ADD CONSTRAINT approved_attachments_source_request_id_fkey FOREIGN KEY (source_request_id) REFERENCES verification.requests(id);


--
-- Name: attachments fk_request_documents_request; Type: FK CONSTRAINT; Schema: documents; Owner: -
--

ALTER TABLE ONLY documents.attachments
    ADD CONSTRAINT fk_request_documents_request FOREIGN KEY (request_id) REFERENCES verification.requests(id) ON DELETE CASCADE;


--
-- Name: account_deletion_requests fk_account_deletion_requests_user; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.account_deletion_requests
    ADD CONSTRAINT fk_account_deletion_requests_user FOREIGN KEY (user_id) REFERENCES identity.users(id) ON DELETE CASCADE;


--
-- Name: refresh_tokens fk_identity_refresh_tokens_account; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.refresh_tokens
    ADD CONSTRAINT fk_identity_refresh_tokens_account FOREIGN KEY (portal_account_id) REFERENCES identity.user_portal_accounts(id) ON DELETE CASCADE;


--
-- Name: refresh_tokens fk_identity_refresh_tokens_user; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.refresh_tokens
    ADD CONSTRAINT fk_identity_refresh_tokens_user FOREIGN KEY (user_id) REFERENCES identity.users(id) ON DELETE CASCADE;


--
-- Name: otp_verifications fk_otp_verifications_portal; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.otp_verifications
    ADD CONSTRAINT fk_otp_verifications_portal FOREIGN KEY (portal_code) REFERENCES identity.portals(code) ON DELETE RESTRICT;


--
-- Name: otp_verifications fk_otp_verifications_user; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.otp_verifications
    ADD CONSTRAINT fk_otp_verifications_user FOREIGN KEY (user_id) REFERENCES identity.users(id) ON DELETE CASCADE;


--
-- Name: user_portal_accounts fk_user_portal_accounts_portal; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.user_portal_accounts
    ADD CONSTRAINT fk_user_portal_accounts_portal FOREIGN KEY (portal_code) REFERENCES identity.portals(code) ON DELETE RESTRICT;


--
-- Name: user_portal_accounts fk_user_portal_accounts_user; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.user_portal_accounts
    ADD CONSTRAINT fk_user_portal_accounts_user FOREIGN KEY (user_id) REFERENCES identity.users(id) ON DELETE CASCADE;


--
-- Name: user_terms_acceptances fk_user_terms_acceptances_user; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.user_terms_acceptances
    ADD CONSTRAINT fk_user_terms_acceptances_user FOREIGN KEY (user_id) REFERENCES identity.users(id) ON DELETE CASCADE;


--
-- Name: user_terms_acceptances fk_user_terms_acceptances_version; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.user_terms_acceptances
    ADD CONSTRAINT fk_user_terms_acceptances_version FOREIGN KEY (terms_version_id) REFERENCES identity.terms_versions(id) ON DELETE RESTRICT;


--
-- Name: companies fk_companies_personal_identity; Type: FK CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.companies
    ADD CONSTRAINT fk_companies_personal_identity FOREIGN KEY (personal_identity_id) REFERENCES profiles.identities(id) ON DELETE RESTRICT;


--
-- Name: drivers fk_drivers_personal_identity; Type: FK CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.drivers
    ADD CONSTRAINT fk_drivers_personal_identity FOREIGN KEY (personal_identity_id) REFERENCES profiles.identities(id) ON DELETE RESTRICT;


--
-- Name: partners fk_partners_commercial_entity; Type: FK CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.partners
    ADD CONSTRAINT fk_partners_commercial_entity FOREIGN KEY (commercial_entity_id) REFERENCES profiles.companies(id) ON DELETE RESTRICT;


--
-- Name: shippers fk_shippers_commercial_entity; Type: FK CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.shippers
    ADD CONSTRAINT fk_shippers_commercial_entity FOREIGN KEY (commercial_entity_id) REFERENCES profiles.companies(id) ON DELETE RESTRICT;


--
-- Name: shippers fk_shippers_personal_identity; Type: FK CONSTRAINT; Schema: profiles; Owner: -
--

ALTER TABLE ONLY profiles.shippers
    ADD CONSTRAINT fk_shippers_personal_identity FOREIGN KEY (personal_identity_id) REFERENCES profiles.identities(id) ON DELETE RESTRICT;


--
-- Name: departments fk_admin_departments_default_role; Type: FK CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.departments
    ADD CONSTRAINT fk_admin_departments_default_role FOREIGN KEY (default_role_code) REFERENCES rbac.roles(code) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: permissions fk_admin_permissions_department; Type: FK CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.permissions
    ADD CONSTRAINT fk_admin_permissions_department FOREIGN KEY (department_code) REFERENCES rbac.departments(code) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: role_permissions fk_arp_granted_by_staff; Type: FK CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.role_permissions
    ADD CONSTRAINT fk_arp_granted_by_staff FOREIGN KEY (granted_by_staff_id) REFERENCES staff.employees(id) ON DELETE RESTRICT;


--
-- Name: role_permissions fk_arp_role; Type: FK CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.role_permissions
    ADD CONSTRAINT fk_arp_role FOREIGN KEY (role_code) REFERENCES rbac.roles(code) ON UPDATE RESTRICT ON DELETE CASCADE;


--
-- Name: roles fk_rbac_roles_department; Type: FK CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.roles
    ADD CONSTRAINT fk_rbac_roles_department FOREIGN KEY (department_code) REFERENCES rbac.departments(code) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: role_permissions fk_role_permissions_permission; Type: FK CONSTRAINT; Schema: rbac; Owner: -
--

ALTER TABLE ONLY rbac.role_permissions
    ADD CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_code) REFERENCES rbac.permissions(code) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: employees fk_admin_staff_created_by_staff; Type: FK CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employees
    ADD CONSTRAINT fk_admin_staff_created_by_staff FOREIGN KEY (created_by_staff_id) REFERENCES staff.employees(id) ON DELETE RESTRICT;


--
-- Name: employees fk_admin_staff_department; Type: FK CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employees
    ADD CONSTRAINT fk_admin_staff_department FOREIGN KEY (department_code) REFERENCES rbac.departments(code) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: employees fk_admin_staff_password_updated_by_staff; Type: FK CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employees
    ADD CONSTRAINT fk_admin_staff_password_updated_by_staff FOREIGN KEY (password_updated_by_staff_id) REFERENCES staff.employees(id) ON DELETE RESTRICT;


--
-- Name: employees fk_admin_staff_terminated_by_staff; Type: FK CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employees
    ADD CONSTRAINT fk_admin_staff_terminated_by_staff FOREIGN KEY (terminated_by_staff_id) REFERENCES staff.employees(id) ON DELETE RESTRICT;


--
-- Name: employee_permissions fk_asp_granted_by_staff; Type: FK CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employee_permissions
    ADD CONSTRAINT fk_asp_granted_by_staff FOREIGN KEY (granted_by_staff_id) REFERENCES staff.employees(id) ON DELETE RESTRICT;


--
-- Name: employee_permissions fk_asp_revoked_by_staff; Type: FK CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employee_permissions
    ADD CONSTRAINT fk_asp_revoked_by_staff FOREIGN KEY (revoked_by_staff_id) REFERENCES staff.employees(id) ON DELETE RESTRICT;


--
-- Name: employee_permissions fk_asp_staff; Type: FK CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employee_permissions
    ADD CONSTRAINT fk_asp_staff FOREIGN KEY (staff_id) REFERENCES staff.employees(id) ON DELETE RESTRICT;


--
-- Name: employee_roles fk_asr_assigned_by_staff; Type: FK CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employee_roles
    ADD CONSTRAINT fk_asr_assigned_by_staff FOREIGN KEY (assigned_by_staff_id) REFERENCES staff.employees(id) ON DELETE RESTRICT;


--
-- Name: employee_roles fk_asr_revoked_by_staff; Type: FK CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employee_roles
    ADD CONSTRAINT fk_asr_revoked_by_staff FOREIGN KEY (revoked_by_staff_id) REFERENCES staff.employees(id) ON DELETE RESTRICT;


--
-- Name: employee_roles fk_asr_role; Type: FK CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employee_roles
    ADD CONSTRAINT fk_asr_role FOREIGN KEY (role_code) REFERENCES rbac.roles(code) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: employee_roles fk_asr_staff; Type: FK CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employee_roles
    ADD CONSTRAINT fk_asr_staff FOREIGN KEY (staff_id) REFERENCES staff.employees(id) ON DELETE RESTRICT;


--
-- Name: employee_permissions fk_employee_permissions_permission; Type: FK CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.employee_permissions
    ADD CONSTRAINT fk_employee_permissions_permission FOREIGN KEY (permission_code) REFERENCES rbac.permissions(code) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: refresh_tokens fk_staff_refresh_tokens_staff; Type: FK CONSTRAINT; Schema: staff; Owner: -
--

ALTER TABLE ONLY staff.refresh_tokens
    ADD CONSTRAINT fk_staff_refresh_tokens_staff FOREIGN KEY (staff_id) REFERENCES staff.employees(id) ON DELETE CASCADE;


--
-- Name: company_drafts fk_company_drafts_request; Type: FK CONSTRAINT; Schema: verification; Owner: -
--

ALTER TABLE ONLY verification.company_drafts
    ADD CONSTRAINT fk_company_drafts_request FOREIGN KEY (request_id) REFERENCES verification.requests(id) ON DELETE CASCADE;


--
-- Name: driver_drafts fk_driver_drafts_request; Type: FK CONSTRAINT; Schema: verification; Owner: -
--

ALTER TABLE ONLY verification.driver_drafts
    ADD CONSTRAINT fk_driver_drafts_request FOREIGN KEY (request_id) REFERENCES verification.requests(id) ON DELETE CASCADE;


--
-- Name: id_drafts fk_id_drafts_request; Type: FK CONSTRAINT; Schema: verification; Owner: -
--

ALTER TABLE ONLY verification.id_drafts
    ADD CONSTRAINT fk_id_drafts_request FOREIGN KEY (request_id) REFERENCES verification.requests(id) ON DELETE CASCADE;


--
-- Name: staff_queue_restrictions staff_queue_restrictions_request_id_fkey; Type: FK CONSTRAINT; Schema: verification; Owner: -
--

ALTER TABLE ONLY verification.staff_queue_restrictions
    ADD CONSTRAINT staff_queue_restrictions_request_id_fkey FOREIGN KEY (request_id) REFERENCES verification.requests(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict kj6KWBdj9kMlLOB5czndHtFtDvIKN7Fj4rhrXVPeLv5vn4ARND3rMEkjboQeI5H


-- ============================================================================
-- REFERENCE DATA & EF MIGRATIONS HISTORY
-- ============================================================================
--
-- PostgreSQL database dump
--

\restrict gCP3Spr2tFWcMtgHIAUfx6kWLoe35IfRB7ApIZP8QrTBqa5DscsbJXbuEwpcnjf

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: nationalities; Type: TABLE DATA; Schema: identity; Owner: -
--

SET SESSION AUTHORIZATION DEFAULT;

ALTER TABLE identity.nationalities DISABLE TRIGGER ALL;

INSERT INTO identity.nationalities VALUES ('YE', 'يمني', 'Yemeni', true, 'اليمن', 'Yemen', '+967', 1, 9, 9);
INSERT INTO identity.nationalities VALUES ('SA', 'سعودي', 'Saudi', true, 'السعودية', 'Saudi Arabia', '+966', 2, 9, 9);
INSERT INTO identity.nationalities VALUES ('KW', 'كويتي', 'Kuwaiti', true, 'الكويت', 'Kuwait', '+965', 5, 8, 8);
INSERT INTO identity.nationalities VALUES ('QA', 'قطري', 'Qatari', true, 'قطر', 'Qatar', '+974', 6, 8, 8);
INSERT INTO identity.nationalities VALUES ('BH', 'بحريني', 'Bahraini', true, 'البحرين', 'Bahrain', '+973', 7, 8, 8);
INSERT INTO identity.nationalities VALUES ('OM', 'عماني', 'Omani', true, 'عُمان', 'Oman', '+968', 4, 8, 8);
INSERT INTO identity.nationalities VALUES ('IQ', 'عراقي', 'Iraqi', true, 'العراق', 'Iraq', '+964', 10, 10, 10);
INSERT INTO identity.nationalities VALUES ('SY', 'سوري', 'Syrian', true, 'سوريا', 'Syria', '+963', 11, 9, 9);
INSERT INTO identity.nationalities VALUES ('LB', 'لبناني', 'Lebanese', true, 'لبنان', 'Lebanon', '+961', 12, 8, 7);
INSERT INTO identity.nationalities VALUES ('JO', 'أردني', 'Jordanian', true, 'الأردن', 'Jordan', '+962', 9, 9, 9);
INSERT INTO identity.nationalities VALUES ('PS', 'فلسطيني', 'Palestinian', true, 'فلسطين', 'Palestine', '+970', 13, 9, 9);
INSERT INTO identity.nationalities VALUES ('EG', 'مصري', 'Egyptian', true, 'مصر', 'Egypt', '+20', 8, 10, 10);
INSERT INTO identity.nationalities VALUES ('SD', 'سوداني', 'Sudanese', true, 'السودان', 'Sudan', '+249', 14, 9, 9);
INSERT INTO identity.nationalities VALUES ('LY', 'ليبي', 'Libyan', true, 'ليبيا', 'Libya', '+218', 15, 9, 9);
INSERT INTO identity.nationalities VALUES ('TN', 'تونسي', 'Tunisian', true, 'تونس', 'Tunisia', '+216', 16, 8, 8);
INSERT INTO identity.nationalities VALUES ('DZ', 'جزائري', 'Algerian', true, 'الجزائر', 'Algeria', '+213', 17, 9, 9);
INSERT INTO identity.nationalities VALUES ('MA', 'مغربي', 'Moroccan', true, 'المغرب', 'Morocco', '+212', 18, 9, 9);
INSERT INTO identity.nationalities VALUES ('MR', 'موريتاني', 'Mauritanian', true, 'موريتانيا', 'Mauritania', '+222', 19, 8, 8);
INSERT INTO identity.nationalities VALUES ('SO', 'صومالي', 'Somali', true, 'الصومال', 'Somalia', '+252', 20, 9, 8);
INSERT INTO identity.nationalities VALUES ('DJ', 'جيبوتي', 'Djiboutian', true, 'جيبوتي', 'Djibouti', '+253', 21, 8, 8);
INSERT INTO identity.nationalities VALUES ('KM', 'قمري', 'Comorian', true, 'جزر القمر', 'Comoros', '+269', 22, 7, 7);
INSERT INTO identity.nationalities VALUES ('AE', 'إماراتي', 'Emirati', true, 'الإمارات', 'United Arab Emirates', '+971', 3, 9, 9);


ALTER TABLE identity.nationalities ENABLE TRIGGER ALL;

--
-- Data for Name: portals; Type: TABLE DATA; Schema: identity; Owner: -
--

ALTER TABLE identity.portals DISABLE TRIGGER ALL;

INSERT INTO identity.portals VALUES ('SHIPPER_APP', 'تطبيق الشاحن', 'Shipper Mobile App', 'TRANSACTIONAL', 'PHONE', true, '2026-12-12 21:32:07.118195+03', '2026-12-12 21:32:07.118195+03');
INSERT INTO identity.portals VALUES ('SHIPPER_WEB', 'بوابة الشاحن', 'Shipper Web Portal', 'TRANSACTIONAL', 'PHONE', true, '2026-12-12 21:32:07.118195+03', '2026-12-12 21:32:07.118195+03');
INSERT INTO identity.portals VALUES ('PARTNER_WEB', 'بوابة شركات النقل', 'Partner Web Portal', 'TRANSACTIONAL', 'PHONE', true, '2026-12-12 21:32:07.118195+03', '2026-12-12 21:32:07.118195+03');
INSERT INTO identity.portals VALUES ('ADMIN_WEB', 'بوابة الإدارة والرقابة', 'Admin Web Portal', 'ADMIN', 'EMAIL_PASSWORD', true, '2026-12-14 01:59:59.926691+03', '2026-12-14 01:59:59.926691+03');
INSERT INTO identity.portals VALUES ('DRIVER_APP', 'تطبيق السائق', 'Driver Mobile App', 'TRANSACTIONAL', 'PHONE', true, '2026-12-12 21:32:07.118195+03', '2026-12-22 04:26:20.93305+03');
INSERT INTO identity.portals VALUES ('MAIN_WEB', 'الموقع التعريفي العام', 'Main Public Website', 'PUBLIC_INFO', 'NONE', true, '2026-12-12 21:32:07.118195+03', '2026-12-22 04:53:07.487919+03');


ALTER TABLE identity.portals ENABLE TRIGGER ALL;

--
-- Data for Name: terms_versions; Type: TABLE DATA; Schema: identity; Owner: -
--

ALTER TABLE identity.terms_versions DISABLE TRIGGER ALL;

INSERT INTO identity.terms_versions VALUES ('6006f2d6-2879-46bb-b11b-19c3781257b1', 'SHIPPER', 'v1.0', 'الشروط والأحكام - حساب الشاحن', 'Terms and Conditions - Shipper Account', 'بإنشائك حساب شاحن في منصة حمولة، فإنك تقرّ بصحة بيانات الهوية ورقم الموبايل المُدخل وتبعيتها لك. تخضع الشحنات وحجوزات الناقلين وبوالص الشحن الإلكترونية لإجراءات التحقق ومعايير السلامة وأنظمة النقل المعتمدة في منصة حمولة.', 'By creating a Hamoula Shipper account, you confirm that your identity details and mobile number are accurate and belong to you. Shipments, carrier bookings, and electronic waybills are subject to Hamoula platform verification, safety standards, and applicable transport regulations.', true, '2026-12-14 21:21:28.301061+03', NULL, '2026-12-14 21:21:28.301061+03', '2026-12-14 21:21:28.301061+03');
INSERT INTO identity.terms_versions VALUES ('57b3279e-eb0a-4421-98a8-04bd9d2de603', 'DRIVER', 'v1.0', 'الشروط والأحكام - حساب الكابتن', 'Terms and Conditions - Driver Account', 'بإنشائك حساب كابتن في منصة حمولة، فإنك تقرّ بصحة بيانات الهوية وبيانات القيادة ورقم الموبايل المُدخل وتبعيتها لك. تخضع طلبات النقل وتنفيذ الرحلات والتسويات المالية لإجراءات التحقق ومعايير السلامة المرورية وسياسات منصة حمولة.', 'By creating a Hamoula Driver account, you confirm that your personal identity details, driving credentials, and mobile number are accurate and belong to you. Transport assignments, trip execution, and carrier settlements are subject to Hamoula verification, road safety standards, and platform policies.', true, '2026-12-14 21:21:28.301061+03', NULL, '2026-12-14 21:21:28.301061+03', '2026-12-14 21:21:28.301061+03');
INSERT INTO identity.terms_versions VALUES ('cfeda664-314f-4f5a-8e85-203071955141', 'PARTNER', 'v1.0', 'الشروط والأحكام - حساب شركة النقل', 'Terms and Conditions - Transport Partner Account', 'بإنشائك حساب شركة نقل في منصة حمولة، فإنك تقرّ بصحة بيانات المنشأة والسجل التجاري وتراخيص النقل والمفوّض ورقم الموبايل المُدخل وتبعيتها لك. تخضع عمليات إدارة الأسطول والسائقين وعقود النقل والتسويات المالية لإجراءات التحقق وأنظمة النقل المعتمدة في منصة حمولة.', 'By creating a Hamoula Transport Partner account, you confirm that your enterprise details, commercial registration, transport licenses, authorized representative information, and mobile number are accurate and belong to you. Fleet and driver operations, transport contracts, and settlements are subject to Hamoula verification and applicable transport regulations.', true, '2026-12-14 21:21:28.301061+03', NULL, '2026-12-14 21:21:28.301061+03', '2026-12-14 21:21:28.301061+03');


ALTER TABLE identity.terms_versions ENABLE TRIGGER ALL;

--
-- Data for Name: departments; Type: TABLE DATA; Schema: rbac; Owner: -
--

ALTER TABLE rbac.departments DISABLE TRIGGER ALL;

INSERT INTO rbac.departments VALUES ('VERIFICATION', 'قسم التوثيق والاعتماد', 'Verification & Onboarding', 'مراجعة طلبات تسجيل الشاحنين والسائقين وشركات النقل والمركبات واعتمادها.', 'Reviewing and approving registration drafts for shippers, drivers, transport partners, and vehicles.', true, '2026-12-13 22:24:03.954943+03', '2026-12-16 17:20:44.082812+03', 'VERIFICATION_OFFICER');
INSERT INTO rbac.departments VALUES ('COMPLIANCE', 'قسم الامتثال والرقابة', 'Compliance & Risk', 'مراقبة صلاحية الوثائق والالتزام بالأنظمة وإدارة حالات التعليق وإلغاء الاعتماد.', 'Monitoring document validity, regulatory compliance, and managing entity suspensions or revocations.', true, '2026-12-13 22:24:03.954943+03', '2026-12-16 17:20:44.082812+03', 'COMPLIANCE_SUPERVISOR');
INSERT INTO rbac.departments VALUES ('OPERATIONS', 'قسم العمليات والتشغيل', 'Operations & Dispatch', 'متابعة حركة الشحنات والرحلات النشطة ومعالجة التعثرات التشغيلية الميدانية.', 'Monitoring active shipments and trips and resolving live operational bottlenecks.', true, '2026-12-13 22:24:03.954943+03', '2026-12-16 17:20:44.082812+03', 'OPERATIONS_DISPATCHER');
INSERT INTO rbac.departments VALUES ('FINANCE', 'قسم المالية والمحاسبة', 'Finance & Accounting', 'مراجعة التسويات المالية والمدفوعات والعمولات والفواتير والتقارير المحاسبية.', 'Auditing financial settlements, payouts, commissions, invoices, and accounting reports.', true, '2026-12-13 22:24:03.954943+03', '2026-12-16 17:20:44.082812+03', 'FINANCE_AUDITOR');
INSERT INTO rbac.departments VALUES ('CUSTOMER_SUPPORT', 'قسم خدمة العملاء', 'Customer Support', 'استقبال استفسارات مستخدمي المنصة وحل تذاكر الدعم الفني والتشغيلي.', 'Handling platform user inquiries and resolving technical and operational support tickets.', true, '2026-12-13 22:24:03.954943+03', '2026-12-16 17:20:44.082812+03', 'SUPPORT_AGENT');
INSERT INTO rbac.departments VALUES ('EXECUTIVE', 'الإدارة العليا', 'Executive Management', 'الإشراف التنفيذي العام وإدارة السياسات والصلاحيات العليا للمنصة.', 'Executive oversight, platform governance, and top-level administrative policies.', true, '2026-12-13 22:24:03.954943+03', '2026-12-18 17:26:03.839827+03', 'ADMIN');


ALTER TABLE rbac.departments ENABLE TRIGGER ALL;

--
-- Data for Name: permissions; Type: TABLE DATA; Schema: rbac; Owner: -
--

ALTER TABLE rbac.permissions DISABLE TRIGGER ALL;

INSERT INTO rbac.permissions VALUES ('staff.view', 'STAFF', 'عرض الموظفين', 'View Staff', 'الاطلاع على دليل الموظفين وحالاتهم الوظيفية.', 'View the employee directory and employment statuses.', true, '2026-12-17 19:55:46.946725+03', '2026-12-17 19:55:46.946725+03', 'EXECUTIVE');
INSERT INTO rbac.permissions VALUES ('staff.manage', 'STAFF', 'إدارة الموظفين', 'Manage Staff', 'إضافة الموظفين وتعديل حالاتهم الوظيفية وإعادة تعيين كلمات المرور.', 'Create employees, update employment statuses, and reset passwords.', true, '2026-12-17 19:55:46.946725+03', '2026-12-17 19:55:46.946725+03', 'EXECUTIVE');
INSERT INTO rbac.permissions VALUES ('rbac.view', 'RBAC', 'عرض الأقسام والأدوار', 'View Departments & Roles', 'الاطلاع على الأقسام الإدارية والأدوار ومصفوفة الصلاحيات.', 'View administrative departments, roles, and permission assignments.', true, '2026-12-17 19:55:46.946725+03', '2026-12-17 19:55:46.946725+03', 'EXECUTIVE');
INSERT INTO rbac.permissions VALUES ('rbac.manage', 'RBAC', 'إدارة الأدوار والصلاحيات', 'Manage Roles & Permissions', 'تعيين وسحب الأدوار والصلاحيات الإضافية للموظفين.', 'Assign and revoke employee roles and additional permissions.', true, '2026-12-17 19:55:46.946725+03', '2026-12-17 19:55:46.946725+03', 'EXECUTIVE');
INSERT INTO rbac.permissions VALUES ('settings.manage', 'SETTINGS', 'إدارة إعدادات النظام', 'Manage Settings', 'تعديل إعدادات النظام أو استعادتها للقيم الافتراضية.', 'Update platform settings and restore default values.', true, '2026-12-17 19:55:46.946725+03', '2026-12-17 19:55:46.946725+03', 'EXECUTIVE');
INSERT INTO rbac.permissions VALUES ('verification.manage', 'VERIFICATION', 'مراجعة واعتماد التوثيق', 'Review & Approve Verification', 'حجز الطلبات ومراجعتها واعتماد أو رفض حسابات الشاحنين والسائقين والشركات.', 'Claim, review, approve, or reject shipper, driver, and partner verification requests.', true, '2026-12-17 19:55:46.946725+03', '2026-12-17 19:55:46.946725+03', 'VERIFICATION');
INSERT INTO rbac.permissions VALUES ('profiles.view', 'PROFILES', 'عرض الملفات المعتمدة', 'View Verified Profiles', 'الاطلاع على ملفات الشاحنين والسائقين والشركات المعتمدة.', 'View verified shipper, driver, and company profiles.', true, '2026-12-17 19:55:46.946725+03', '2026-12-17 19:55:46.946725+03', 'COMPLIANCE');
INSERT INTO rbac.permissions VALUES ('profiles.manage', 'PROFILES', 'إدارة حالات الملفات المعتمدة', 'Manage Verified Profiles', 'تعليق أو تفعيل أو إلغاء اعتماد الكيانات المعتمدة.', 'Suspend, reactivate, or revoke verified operational profiles.', true, '2026-12-17 19:55:46.946725+03', '2026-12-17 19:55:46.946725+03', 'COMPLIANCE');
INSERT INTO rbac.permissions VALUES ('audit.view', 'AUDIT', 'عرض سجل التدقيق', 'View Audit Logs', 'الاطلاع على السجل العام للعمليات والاعتمادات والرفض.', 'View the platform audit log for actions, approvals, and rejections.', true, '2026-12-17 19:55:46.946725+03', '2026-12-18 17:26:03.839827+03', 'EXECUTIVE');
INSERT INTO rbac.permissions VALUES ('settings.view', 'SETTINGS', 'عرض إعدادات النظام', 'View System Settings', 'الاطلاع على إعدادات المصادقة والرسائل وطابور المراجعة.', 'View authentication, SMS gateway, and verification queue settings.', true, '2026-12-17 19:55:46.946725+03', '2026-12-18 21:42:55.504132+03', 'EXECUTIVE');
INSERT INTO rbac.permissions VALUES ('verification.view', 'VERIFICATION', 'عرض طلبات التوثيق', 'View Verification Requests', 'الاطلاع على طلبات التوثيق المتاحة والخاصة بالموظف.', 'View available verification requests and assigned reviews.', true, '2026-12-17 19:55:46.946725+03', '2026-12-18 21:42:56.190538+03', 'VERIFICATION');
INSERT INTO rbac.permissions VALUES ('identity.users.view', 'IDENTITY', 'عرض حسابات الهوية', 'View Identity Users', 'الاطلاع على دليل حسابات الهوية وملف المستخدم وموافقات الشروط.', 'View identity users directory, user profile, and terms acceptances.', true, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03', 'CUSTOMER_SUPPORT');
INSERT INTO rbac.permissions VALUES ('identity.otp.support', 'IDENTITY', 'دعم وتشخيص رموز التحقق', 'Support & Diagnose OTP', 'عرض تشخيص رموز التحقق دون كشف الرمز السري وفك حد الإرسال الساعي.', 'Inspect OTP diagnostics without secrets and reset hourly rate limit.', true, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03', 'CUSTOMER_SUPPORT');
INSERT INTO rbac.permissions VALUES ('identity.sessions.manage', 'IDENTITY', 'إدارة جلسات المستخدمين', 'Manage User Sessions', 'عرض الجلسات النشطة وإنهاء جلسة محددة أو جميع جلسات المستخدم.', 'View active sessions and revoke a specific or all user sessions.', true, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03', 'CUSTOMER_SUPPORT');
INSERT INTO rbac.permissions VALUES ('identity.users.lock', 'IDENTITY', 'قفل وفك قفل حسابات الهوية', 'Lock & Unlock Identity Users', 'تطبيق القفل الأمني المؤقت أو فك القفل أو تصفير قفل المحاولات الفوري.', 'Apply temporary security lock, unlock, or reset failed login lockout.', true, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03', 'COMPLIANCE');
INSERT INTO rbac.permissions VALUES ('identity.users.ban', 'IDENTITY', 'حظر حسابات الهوية نهائياً', 'Ban Identity Users', 'حظر حساب المستخدم نهائياً على مستوى المنصة (وفك الحظر محصور بالمدير الأعلى).', 'Permanently ban identity user across platform (unban restricted to SuperAdmin).', true, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03', 'COMPLIANCE');
INSERT INTO rbac.permissions VALUES ('identity.accounts.suspend', 'IDENTITY', 'تعليق دخول بوابات المستخدم', 'Suspend Portal Access', 'تعليق ورفع تعليق دخول حساب المستخدم في بوابة معاملاتية محددة.', 'Suspend and unsuspend user access for a specific transactional portal.', true, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03', 'COMPLIANCE');
INSERT INTO rbac.permissions VALUES ('identity.accounts.revoke', 'IDENTITY', 'سحب صلاحية بوابة المستخدم', 'Revoke Portal Access', 'سحب صلاحية بوابة المستخدم نهائياً (والاستعادة محصورة بالمدير الأعلى).', 'Revoke user portal access (restore restricted to SuperAdmin).', true, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03', 'COMPLIANCE');
INSERT INTO rbac.permissions VALUES ('identity.deletion.manage', 'IDENTITY', 'إدارة طلبات حذف الحسابات', 'Manage Account Deletion Requests', 'مراجعة طلبات حذف الحسابات واعتماد الحذف النهائي أو رفض الطلب.', 'Review account deletion requests and approve permanent deletion or reject.', true, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03', 'EXECUTIVE');
INSERT INTO rbac.permissions VALUES ('identity.terms.manage', 'IDENTITY', 'إدارة الشروط والأحكام', 'Manage Terms & Conditions', 'إصدار وتفعيل نسخ الشروط والأحكام الجديدة لكل دور.', 'Publish and activate new terms and conditions versions per role.', true, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03', 'EXECUTIVE');
INSERT INTO rbac.permissions VALUES ('identity.portals.manage', 'IDENTITY', 'إدارة البوابات المعاملاتية', 'Manage Transactional Portals', 'تفعيل وتعطيل البوابات المعاملاتية على مستوى المنصة.', 'Enable and disable transactional portals across the platform.', true, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03', 'EXECUTIVE');
INSERT INTO rbac.permissions VALUES ('identity.catalogs.manage', 'IDENTITY', 'إدارة كتالوج الجنسيات العربية', 'Manage Supported Nationalities', 'إضافة وتعديل وتفعيل وتعطيل الجنسيات العربية المدعومة.', 'Create, update, enable, and disable supported Arab nationalities.', true, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03', 'EXECUTIVE');
INSERT INTO rbac.permissions VALUES ('identity.users.change_phone', 'IDENTITY', 'تعديل رقم هاتف المستخدم', 'Change User Phone Number', 'تحديث رقم هاتف المستخدم من الدعم الفني مع إبطال الجلسات.', 'Update user phone number via support and revoke active sessions.', true, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03', 'EXECUTIVE');


ALTER TABLE rbac.permissions ENABLE TRIGGER ALL;

--
-- Data for Name: roles; Type: TABLE DATA; Schema: rbac; Owner: -
--

ALTER TABLE rbac.roles DISABLE TRIGGER ALL;

INSERT INTO rbac.roles VALUES ('SUPER_ADMIN', 'مدير النظام العام', 'Super Administrator', 'كامل الصلاحيات الإدارية والتشغيلية وإدارة الموظفين والأدوار ومصفوفات النظام.', 'Full administrative and operational authority including staff, roles, and system matrices.', true, true, '2026-12-13 22:35:20.474868+03', '2026-12-18 17:26:03.839827+03', 'EXECUTIVE', 100);
INSERT INTO rbac.roles VALUES ('VERIFICATION_OFFICER', 'مسؤول التدقيق والاعتماد', 'Verification Officer', 'مراجعة مسودات التسجيل للشاحنين والسائقين وشركات النقل والمركبات وطلب التعديل أو الرفض أو الاعتماد.', 'Reviewing registration drafts for shippers, drivers, partners, and vehicles and issuing revisions, rejections, or approvals.', true, true, '2026-12-13 22:35:20.474868+03', '2026-12-18 17:26:03.839827+03', 'VERIFICATION', 10);
INSERT INTO rbac.roles VALUES ('COMPLIANCE_SUPERVISOR', 'مشرف الامتثال والرقابة', 'Compliance Supervisor', 'إدارة حالات الكيانات المعتمدة (تعليق، إعادة تفعيل، إلغاء اعتماد) ومراقبة الأساطيل ومصفوفة التوافق.', 'Managing verified entity statuses (suspend, activate, revoke) and overseeing fleets and compatibility rules.', true, true, '2026-12-13 22:35:20.474868+03', '2026-12-18 17:26:03.839827+03', 'COMPLIANCE', 10);
INSERT INTO rbac.roles VALUES ('OPERATIONS_DISPATCHER', 'مشرف العمليات والرحلات', 'Operations Dispatcher', 'متابعة طلبات التوثيق والعضويات وتخصيصات المركبات لدعم العمليات الميدانية والرحلات.', 'Monitoring verification requests, driver affiliations, and vehicle assignments for field operations.', true, true, '2026-12-13 22:35:20.474868+03', '2026-12-18 17:26:03.839827+03', 'OPERATIONS', 10);
INSERT INTO rbac.roles VALUES ('FINANCE_AUDITOR', 'المراقب المالي', 'Finance Auditor', 'الاطلاع على ملفات التحقق وسجلات التدقيق الإداري لأغراض المراجعة والرقابة المالية.', 'Viewing verification records and administrative audit logs for financial auditing and oversight.', true, true, '2026-12-13 22:35:20.474868+03', '2026-12-18 17:26:03.839827+03', 'FINANCE', 10);
INSERT INTO rbac.roles VALUES ('SUPPORT_AGENT', 'موظف خدمة العملاء', 'Support Agent', 'صلاحيات الاطلاع على حالة طلبات التوثيق وعضويات وتخصيصات الأساطيل للرد على استفسارات المستخدمين.', 'Read-only visibility into verification requests, fleet affiliations, and vehicle assignments for customer support.', true, true, '2026-12-13 22:35:20.474868+03', '2026-12-18 17:26:03.839827+03', 'CUSTOMER_SUPPORT', 10);
INSERT INTO rbac.roles VALUES ('ADMIN', 'مدير النظام الإداري', 'System Administrator', 'دور إداري لإدارة الموظفين الأدنى مستوى وصلاحياتهم ضمن أقسامهم التشغيلية دون صلاحيات الحوكمة العليا.', 'Administrative role for managing lower-tier operational staff and department-scoped permissions without top-level governance privileges.', true, true, '2026-12-18 17:26:03.839827+03', '2026-12-18 21:47:50.543453+03', 'EXECUTIVE', 50);


ALTER TABLE rbac.roles ENABLE TRIGGER ALL;

--
-- Data for Name: role_permissions; Type: TABLE DATA; Schema: rbac; Owner: -
--

ALTER TABLE rbac.role_permissions DISABLE TRIGGER ALL;

INSERT INTO rbac.role_permissions VALUES ('SUPER_ADMIN', 'staff.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('SUPER_ADMIN', 'staff.manage', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('SUPER_ADMIN', 'rbac.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('SUPER_ADMIN', 'rbac.manage', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('SUPER_ADMIN', 'settings.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('SUPER_ADMIN', 'settings.manage', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('SUPER_ADMIN', 'audit.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('SUPER_ADMIN', 'verification.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('SUPER_ADMIN', 'verification.manage', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('SUPER_ADMIN', 'profiles.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('SUPER_ADMIN', 'profiles.manage', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('VERIFICATION_OFFICER', 'verification.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('VERIFICATION_OFFICER', 'verification.manage', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('COMPLIANCE_SUPERVISOR', 'verification.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('COMPLIANCE_SUPERVISOR', 'profiles.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('COMPLIANCE_SUPERVISOR', 'profiles.manage', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('FINANCE_AUDITOR', 'verification.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('FINANCE_AUDITOR', 'profiles.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('OPERATIONS_DISPATCHER', 'verification.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('OPERATIONS_DISPATCHER', 'profiles.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('SUPPORT_AGENT', 'verification.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('SUPPORT_AGENT', 'profiles.view', NULL, '2026-12-17 19:55:46.946725+03');
INSERT INTO rbac.role_permissions VALUES ('ADMIN', 'staff.view', NULL, '2026-12-18 17:26:03.839827+03');
INSERT INTO rbac.role_permissions VALUES ('ADMIN', 'staff.manage', 'd7afeed3-116c-4b27-81fb-ab887b6cf645', '2026-12-18 17:59:01.855001+03');


ALTER TABLE rbac.role_permissions ENABLE TRIGGER ALL;

--
-- Data for Name: entries; Type: TABLE DATA; Schema: settings; Owner: -
--

ALTER TABLE settings.entries DISABLE TRIGGER ALL;

INSERT INTO settings.entries VALUES ('identity.otp.expiry_seconds', 'IDENTITY_OTP', 'INTEGER', '300', '300', 60.0000, 1800.0000, 'مدة صلاحية رمز التحقق', 'OTP Expiry Duration', 'المدة الزمنية التي يبقى فيها رمز التحقق صالحاً قبل انتهائه بالثواني.', 'Duration in seconds before an OTP code expires.', 'ثانية', 'seconds', true, false, 1, NULL, '2026-12-16 01:27:24.471136+03', '2026-12-16 01:27:24.471136+03');
INSERT INTO settings.entries VALUES ('identity.otp.max_attempts', 'IDENTITY_OTP', 'INTEGER', '5', '5', 3.0000, 10.0000, 'الحد الأقصى لمحاولات إدخال الرمز', 'OTP Max Verification Attempts', 'أقصى عدد من المحاولات الخاطئة المسموحة لرمز التحقق الواحد قبل إغلاقه.', 'Maximum failed attempts allowed per OTP challenge before locking it.', 'محاولات', 'attempts', true, false, 1, NULL, '2026-12-16 01:27:24.471136+03', '2026-12-16 01:27:24.471136+03');
INSERT INTO settings.entries VALUES ('identity.otp.dev_preview_enabled', 'IDENTITY_OTP', 'BOOLEAN', 'true', 'true', NULL, NULL, 'إظهار رمز التحقق في التطوير', 'Expose OTP Preview Code in Development', 'عرض رمز التحقق أثناء التطوير المحلي فقط مع تعطيله تلقائياً في الإنتاج.', 'Allows returning devPreviewCode in non-production environments (always blocked in Production).', NULL, NULL, true, false, 1, NULL, '2026-12-16 02:12:52.423414+03', '2026-12-16 04:29:24.656919+03');
INSERT INTO settings.entries VALUES ('identity.auth.access_token_minutes', 'IDENTITY_AUTH', 'INTEGER', '60', '60', 1.0000, 1440.0000, 'مدة صلاحية رمز الدخول للعملاء', 'JWT Access Token Lifetime', 'المدة الزمنية التي يظل خلالها رمز الدخول صالحاً قبل انتهائه.', 'Lifetime in minutes for issued JWT access tokens before expiration.', 'دقيقة', 'minutes', true, false, 1, NULL, '2026-12-16 02:28:55.5492+03', '2026-12-16 04:11:44.932408+03');
INSERT INTO settings.entries VALUES ('identity.otp.code_length', 'IDENTITY_OTP', 'INTEGER', '6', '6', 4.0000, 8.0000, 'طول رمز التحقق', 'OTP Code Length', 'عدد الأرقام المولّدة داخل رسالة التحقق النصية.', 'Number of digits generated for SMS verification codes.', 'أرقام', 'digits', true, false, 3, 'd7afeed3-116c-4b27-81fb-ab887b6cf645', '2026-12-16 01:27:24.471136+03', '2026-12-16 04:29:24.65479+03');
INSERT INTO settings.entries VALUES ('identity.otp.max_requests_per_hour', 'IDENTITY_OTP', 'INTEGER', '5', '5', 2.0000, 20.0000, 'الحد الأقصى لرسائل التحقق في الساعة', 'Max OTP Requests Per Hour', 'الحد الأقصى لرسائل التحقق المرسلة لنفس الرقم خلال ساعة واحدة.', 'Maximum OTP SMS requests permitted per phone number per hour to protect the SIM gateway.', 'رسائل/ساعة', 'requests/hour', true, false, 1, NULL, '2026-12-16 01:27:24.471136+03', '2026-12-16 04:29:24.658045+03');
INSERT INTO settings.entries VALUES ('identity.otp.resend_cooldown_seconds', 'IDENTITY_OTP', 'INTEGER', '60', '60', 30.0000, 300.0000, 'مهلة الانتظار لإعادة إرسال الرمز', 'OTP Resend Cooldown', 'الفاصل الزمني الأدنى بالثواني قبل السماح بإعادة إرسال الرمز.', 'Minimum interval in seconds between OTP send requests for the same phone number.', 'ثانية', 'seconds', true, false, 1, NULL, '2026-12-16 01:27:24.471136+03', '2026-12-16 04:29:24.658828+03');
INSERT INTO settings.entries VALUES ('identity.otp.setup_token_minutes', 'IDENTITY_OTP', 'INTEGER', '15', '15', 5.0000, 60.0000, 'مهلة إكمال تعيين كلمة المرور', 'Password Setup Token Lifetime', 'المدة المتاحة بالدقائق لإكمال تعيين كلمة المرور بعد تأكيد الرمز.', 'Lifetime in minutes for the temporary post-OTP token used to set or reset a password.', 'دقيقة', 'minutes', true, false, 1, NULL, '2026-12-16 01:27:24.471136+03', '2026-12-16 04:29:24.65953+03');
INSERT INTO settings.entries VALUES ('identity.otp.sms_brand_ar', 'IDENTITY_OTP', 'STRING', 'حمولة', 'حمولة', NULL, NULL, 'اسم المنصة في الرسالة العربية', 'Arabic SMS Brand Title', 'اسم المنصة الذي يظهر داخل رسالة التحقق العربية.', 'Brand title substituted for {brand} inside Arabic OTP SMS messages.', NULL, NULL, true, false, 1, NULL, '2026-12-16 02:12:52.423414+03', '2026-12-16 04:29:24.660239+03');
INSERT INTO settings.entries VALUES ('identity.otp.sms_brand_en', 'IDENTITY_OTP', 'STRING', 'Hamoola', 'Hamoola', NULL, NULL, 'اسم المنصة في الرسالة الإنجليزية', 'English SMS Brand Title', 'اسم المنصة الذي يظهر داخل رسالة التحقق الإنجليزية.', 'Brand title substituted for {brand} inside English OTP SMS messages.', NULL, NULL, true, false, 1, NULL, '2026-12-16 02:12:52.423414+03', '2026-12-16 04:29:24.660931+03');
INSERT INTO settings.entries VALUES ('identity.otp.sms_template_ar', 'IDENTITY_OTP', 'STRING', 'رمز التحقق في {brand}: {code} صالح لـ {minutes} دقائق', 'رمز التحقق في {brand}: {code} صالح لـ {minutes} دقائق', NULL, NULL, 'قالب رسالة التحقق النصية (عربي)', 'Arabic OTP SMS Template', 'نص رسالة التحقق المرسلة للمستخدم باللغة العربية.', 'Arabic SMS body template supporting {brand}, {code}, {minutes}, {seconds}; must contain {code}.', NULL, NULL, true, false, 1, NULL, '2026-12-16 02:12:52.423414+03', '2026-12-16 04:29:24.661557+03');
INSERT INTO settings.entries VALUES ('identity.otp.sms_template_en', 'IDENTITY_OTP', 'STRING', '{brand} verification code: {code} (valid {minutes}m)', '{brand} verification code: {code} (valid {minutes}m)', NULL, NULL, 'قالب رسالة التحقق النصية (إنجليزي)', 'English OTP SMS Template', 'نص رسالة التحقق المرسلة للمستخدم باللغة الإنجليزية.', 'English SMS body template supporting {brand}, {code}, {minutes}, {seconds}; must contain {code}.', NULL, NULL, true, false, 1, NULL, '2026-12-16 02:12:52.423414+03', '2026-12-16 04:29:24.662359+03');
INSERT INTO settings.entries VALUES ('identity.sms_gateway.base_url', 'SMS_GATEWAY', 'STRING', 'http://192.168.8.2:8080', 'http://192.168.8.2:8080', NULL, NULL, 'رابط بوابة الرسائل على الأندرويد', 'Android SMS Gateway Base URL', 'عنوان الاتصال بخدمة إرسال الرسائل على هاتف الأندرويد.', 'Base HTTP(S) URL of the SMS Gateway for Android server (e.g., http://192.168.8.2:8080).', NULL, NULL, true, false, 1, NULL, '2026-12-16 02:12:52.423414+03', '2026-12-16 04:29:24.663648+03');
INSERT INTO settings.entries VALUES ('identity.sms_gateway.timeout_seconds', 'SMS_GATEWAY', 'INTEGER', '10', '10', 2.0000, 60.0000, 'مهلة انتظار بوابة الرسائل', 'SMS Gateway Request Timeout', 'الحد الأقصى بالثواني لانتظار استجابة بوابة الإرسال.', 'Maximum HTTP wait timeout in seconds when dispatching SMS via the Android gateway.', 'ثانية', 'seconds', true, false, 1, NULL, '2026-12-16 02:12:52.423414+03', '2026-12-16 04:29:24.66466+03');
INSERT INTO settings.entries VALUES ('identity.sms_gateway.username', 'SMS_GATEWAY', 'STRING', '', '', NULL, NULL, 'اسم مستخدم بوابة الرسائل', 'SMS Gateway Username', 'اسم المستخدم للمصادقة الأساسية (Basic Auth) مع خادم بوابة الرسائل السحابي أو المحلي.', 'Username for Basic authentication with the Cloud or local Android SMS Gateway server.', NULL, NULL, true, false, 1, NULL, '2026-12-30 00:00:00+03', '2026-12-30 00:00:00+03');
INSERT INTO settings.entries VALUES ('identity.sms_gateway.password', 'SMS_GATEWAY', 'STRING', '', '', NULL, NULL, 'كلمة مرور بوابة الرسائل', 'SMS Gateway Password', 'كلمة المرور المشفرة للمصادقة مع خادم بوابة الرسائل السحابي أو المحلي.', 'Encrypted password for authenticating with the Cloud or local Android SMS Gateway server.', NULL, NULL, true, true, 1, NULL, '2026-12-30 00:00:00+03', '2026-12-30 00:00:00+03');
INSERT INTO settings.entries VALUES ('identity.sms_gateway.device_id', 'SMS_GATEWAY', 'STRING', '', '', NULL, NULL, 'معرف الجهاز في بوابة الرسائل', 'SMS Gateway Device ID', 'معرف جهاز الأندرويد الاختياري لتوجيه الرسائل عبر بوابة sms-gate.app السحابية.', 'Optional Android device ID used when routing messages through the Cloud sms-gate.app gateway.', NULL, NULL, true, false, 1, NULL, '2026-12-30 00:00:00+03', '2026-12-30 00:00:00+03');
INSERT INTO settings.entries VALUES ('verification.queue.rejected_color', 'VERIFICATION_QUEUE', 'STRING', '#EF4444', '#EF4444', NULL, NULL, 'لون تمييز الطلبات المرفوضة', 'Rejected Requests Color', 'اللون المعتمد لتمييز حالة «المرفوضة» (الافتراضي: الأحمر #EF4444).', 'Hex color used to highlight Rejected Verification Requests (default Red #EF4444).', NULL, NULL, true, false, 1, NULL, '2026-12-18 04:33:10.619278+03', '2026-12-18 04:33:10.619278+03');
INSERT INTO settings.entries VALUES ('staff.auth.password_min_length', 'STAFF_AUTH', 'INTEGER', '10', '10', 8.0000, 64.0000, 'الحد الأدنى لطول كلمة مرور الموظفين', 'Admin Staff Minimum Password Length', 'أقل عدد مسموح به من الأحرف لكلمات مرور موظفي لوحة الإدارة.', 'Minimum character count required for internal admin staff passwords.', 'أحرف', 'characters', true, false, 1, NULL, '2026-12-16 03:09:45.353538+03', '2026-12-16 04:11:44.931804+03');
INSERT INTO settings.entries VALUES ('identity.otp.delivery_provider', 'IDENTITY_OTP', 'STRING', 'DEV_PREVIEW', 'DEV_PREVIEW', NULL, NULL, 'مزود إرسال رموز التحقق', 'OTP Delivery Provider', 'تحديد وسيلة الإرسال المعتمدة عبر هاتف الأندرويد أو المعاينة المحلية.', 'Selects OTP delivery mechanism: local preview mode (DEV_PREVIEW) or Android phone gateway (ANDROID_SMS_GATEWAY).', NULL, NULL, true, false, 5, 'd7afeed3-116c-4b27-81fb-ab887b6cf645', '2026-12-16 02:02:42.842274+03', '2026-12-18 00:44:25.622688+03');
INSERT INTO settings.entries VALUES ('verification.queue.review_timeout_minutes', 'VERIFICATION_QUEUE', 'INTEGER', '5', '20', 5.0000, 180.0000, 'مدة مراجعة الطلب الواحد', 'Single Request Review Timeout', 'المدة الزمنية المتاحة للموظف لإنهاء مراجعة الطلب قبل حفظ المسودة وإرجاع الطلب إلى القائمة المتاحة تلقائياً.', 'Duration in minutes an officer holds an active verification request before draft edits are saved and the request returns to the available queue.', 'دقيقة', 'minutes', true, false, 2, 'd7afeed3-116c-4b27-81fb-ab887b6cf645', '2026-12-17 04:06:48.67289+03', '2026-12-18 02:43:06.198253+03');
INSERT INTO settings.entries VALUES ('verification.queue.cooldown_minutes', 'VERIFICATION_QUEUE', 'INTEGER', '5', '5', 0.0000, 120.0000, 'مهلة إعادة الظهور للموظف بعد السحب أو الانتهاء', 'Officer Cooldown After Unassign', 'المدة بالدقائق التي يُمنع فيها الموظف مؤقتاً من رؤية أو استلام طلب توثيق بعد فك قفله أو سحبه إدارياً أو انتهاء مهلة مراجعته.', 'Cooldown duration in minutes before an officer can see or pick the same verification request again after admin unlock, takeover, or timer expiration.', 'دقيقة', 'minutes', true, false, 1, NULL, '2026-12-18 03:53:13.79703+03', '2026-12-18 03:53:13.79703+03');
INSERT INTO settings.entries VALUES ('verification.queue.indicators_enabled', 'VERIFICATION_QUEUE', 'BOOLEAN', 'true', 'true', NULL, NULL, 'تفعيل التمييز اللوني ووميض حالات الطابور', 'Enable Queue Status Colors & Pulse', 'تشغيل أو إيقاف التمييز اللوني ووميض المؤشرات على تبويبات طابور التوثيق والقائمة الجانبية بالكامل.', 'Master switch to enable or disable status highlight colors and pulsing indicators across the verification queue and navigation sidebar.', NULL, NULL, true, false, 1, NULL, '2026-12-18 04:33:10.619278+03', '2026-12-18 04:33:10.619278+03');
INSERT INTO settings.entries VALUES ('verification.queue.available_enabled', 'VERIFICATION_QUEUE', 'BOOLEAN', 'true', 'true', NULL, NULL, 'تفعيل تمييز الطلبات المتاحة', 'Enable Available Queue Highlight', 'إظهار اللون والوميض المخصص لتبويب ومؤشرات الطلبات المتاحة عند توفر طلبات بانتظار المراجعة.', 'Show configured highlight color and pulsing indicator when unassigned requests are available.', NULL, NULL, true, false, 1, NULL, '2026-12-18 04:33:10.619278+03', '2026-12-18 04:33:10.619278+03');
INSERT INTO settings.entries VALUES ('identity.auth.lockout_minutes', 'IDENTITY_AUTH', 'INTEGER', '15', '15', 1.0000, 1440.0000, 'مدة القفل المؤقت بعد المحاولات الخاطئة', 'Temporary Login Lockout Duration', 'عدد الدقائق التي يُقفل فيها تسجيل الدخول مؤقتاً عند تجاوز حد المحاولات الفاشلة.', 'Duration in minutes for temporary account lockout after exceeding failed login attempts.', 'دقيقة', 'minutes', true, false, 1, NULL, '2026-12-16 02:28:55.5492+03', '2026-12-16 04:11:44.933024+03');
INSERT INTO settings.entries VALUES ('identity.auth.max_failed_login_attempts', 'IDENTITY_AUTH', 'INTEGER', '5', '5', 1.0000, 20.0000, 'الحد الأقصى لمحاولات الدخول الفاشلة', 'Max Failed Login Attempts', 'عدد محاولات كلمة المرور الخاطئة المتتالية قبل قفل الحساب مؤقتاً.', 'Maximum consecutive failed password login attempts before temporary lockout.', 'محاولات', 'attempts', true, false, 1, NULL, '2026-12-16 02:28:55.5492+03', '2026-12-16 04:11:44.933604+03');
INSERT INTO settings.entries VALUES ('identity.auth.password_min_length', 'IDENTITY_AUTH', 'INTEGER', '8', '8', 6.0000, 64.0000, 'الحد الأدنى لطول كلمة المرور', 'Minimum Password Length', 'أقل عدد مسموح به من الأحرف عند تعيين كلمة مرور الحساب.', 'Minimum number of characters required when setting an account password.', 'أحرف', 'characters', true, false, 1, NULL, '2026-12-16 02:28:55.5492+03', '2026-12-16 04:11:44.934181+03');
INSERT INTO settings.entries VALUES ('verification.queue.available_color', 'VERIFICATION_QUEUE', 'STRING', '#10B981', '#10B981', NULL, NULL, 'لون تمييز الطلبات المتاحة', 'Available Requests Color', 'اللون المعتمد لتمييز وميض «الطلبات المتاحة للمراجعة» (الافتراضي: الأخضر #10B981).', 'Hex color used to highlight Available Verification Requests (default Emerald #10B981).', NULL, NULL, true, false, 1, NULL, '2026-12-18 04:33:10.619278+03', '2026-12-18 04:33:10.619278+03');
INSERT INTO settings.entries VALUES ('verification.queue.max_active_assignments_per_staff', 'VERIFICATION_QUEUE', 'INTEGER', '1', '1', 1.0000, 10.0000, 'الحد الأقصى للطلبات النشطة لكل موظف', 'Max Active Requests Per Officer', 'أقصى عدد من طلبات التوثيق التي يمكن للموظف مراجعتها في الوقت نفسه قبل إنهاء أو إرجاع مراجعته الحالية.', 'Maximum number of verification requests an officer can actively review concurrently.', 'طلب', 'requests', true, false, 1, NULL, '2026-12-17 04:06:48.67289+03', '2026-12-17 04:06:48.67289+03');
INSERT INTO settings.entries VALUES ('staff.auth.lockout_minutes', 'STAFF_AUTH', 'INTEGER', '15', '15', 5.0000, 1440.0000, 'مدة القفل المؤقت لحساب الموظف', 'Admin Temporary Lockout Duration', 'عدد الدقائق التي يُقفل فيها تسجيل دخول الموظف مؤقتاً بعد استنفاد المحاولات الخاطئة.', 'Duration in minutes for temporary lockout after repeated failed admin logins.', 'دقيقة', 'minutes', true, false, 1, NULL, '2026-12-16 03:09:45.353538+03', '2026-12-16 04:11:44.930488+03');
INSERT INTO settings.entries VALUES ('staff.auth.max_failed_login_attempts', 'STAFF_AUTH', 'INTEGER', '5', '5', 3.0000, 10.0000, 'الحد الأقصى لمحاولات دخول الموظفين الفاشلة', 'Admin Max Failed Login Attempts', 'عدد المحاولات الخاطئة المتتالية قبل قفل حساب الموظف مؤقتاً في لوحة الإدارة.', 'Maximum consecutive failed login attempts before temporary lockout for admin staff.', 'محاولات', 'attempts', true, false, 1, NULL, '2026-12-16 03:09:45.353538+03', '2026-12-16 04:11:44.931193+03');
INSERT INTO settings.entries VALUES ('verification.queue.in_review_color', 'VERIFICATION_QUEUE', 'STRING', '#F59E0B', '#F59E0B', NULL, NULL, 'لون تمييز قيد الفحص لدى الموظفين', 'In-Review Team Color', 'اللون المعتمد لتمييز حالة «قيد الفحص لدى الموظفين» (الافتراضي: الأصفر #F59E0B).', 'Hex color used to highlight In-Review Team assignments (default Yellow/Amber #F59E0B).', NULL, NULL, true, false, 1, NULL, '2026-12-18 04:33:10.619278+03', '2026-12-18 04:33:10.619278+03');
INSERT INTO settings.entries VALUES ('verification.queue.rejected_enabled', 'VERIFICATION_QUEUE', 'BOOLEAN', 'true', 'true', NULL, NULL, 'تفعيل تمييز الطلبات المرفوضة', 'Enable Rejected Queue Highlight', 'إظهار اللون المخصص لتمييز تبويب وشارات «الطلبات المرفوضة» عند وجود طلبات مرفوضة.', 'Show configured highlight color on the Rejected Requests tab and badges when rejected requests exist.', NULL, NULL, true, false, 1, NULL, '2026-12-18 04:33:10.619278+03', '2026-12-18 04:33:10.619278+03');
INSERT INTO settings.entries VALUES ('verification.queue.in_review_enabled', 'VERIFICATION_QUEUE', 'BOOLEAN', 'true', 'true', NULL, NULL, 'تفعيل تمييز قيد الفحص لدى الموظفين', 'Enable In-Review Team Highlight', 'إظهار اللون والوميض المخصص لحالة «قيد الفحص لدى الموظفين» ومؤشر المراجعة النشطة.', 'Show configured highlight color and pulsing indicator for active in-review assignments.', NULL, NULL, true, false, 3, 'd7afeed3-116c-4b27-81fb-ab887b6cf645', '2026-12-18 04:33:10.619278+03', '2026-12-18 04:45:14.325961+03');
INSERT INTO settings.entries VALUES ('staff.auth.access_token_minutes', 'STAFF_AUTH', 'INTEGER', '30', '30', 5.0000, 480.0000, 'مدة صلاحية جلسة الموظفين', 'Admin Staff JWT Session Lifetime', 'المدة الزمنية لصلاحية جلسة دخول موظفي الإدارة قبل انتهائها.', 'Lifetime in minutes for internal admin staff JWT access tokens.', 'دقيقة', 'minutes', true, false, 3, 'd7afeed3-116c-4b27-81fb-ab887b6cf645', '2026-12-16 03:09:45.353538+03', '2026-12-18 07:54:32.725304+03');
INSERT INTO settings.entries VALUES ('identity.auth.refresh_token_days', 'IDENTITY_AUTH', 'INTEGER', '14', '14', 1.0000, 90.0000, 'مدة صلاحية رمز تجديد جلسة المستخدم', 'Customer Refresh Token Lifetime', 'المدة الزمنية بالأيام التي يظل خلالها رمز التجديد الصامت للعملاء (الويب والموبايل) صالحاً قبل طلب إعادة تسجيل الدخول.', 'Duration in days a shipper, driver, or partner refresh token remains valid across Web and Mobile before requiring re-authentication.', 'يوم', 'days', true, false, 1, NULL, '2026-12-18 06:37:07.524547+03', '2026-12-18 06:37:07.524547+03');
INSERT INTO settings.entries VALUES ('staff.auth.refresh_token_hours', 'STAFF_AUTH', 'INTEGER', '1', '12', 1.0000, 720.0000, 'مدة صلاحية رمز تجديد جلسة الموظف', 'Staff Refresh Token Lifetime', 'المدة الزمنية بالساعات التي يظل خلالها رمز التجديد الصامت للموظف صالحاً قبل طلب إعادة إدخال كلمة المرور.', 'Duration in hours a staff member refresh token remains valid for silent session renewal before requiring re-authentication.', 'ساعة', 'hours', true, false, 2, 'd7afeed3-116c-4b27-81fb-ab887b6cf645', '2026-12-18 06:37:07.524547+03', '2026-12-18 07:35:59.900182+03');
INSERT INTO settings.entries VALUES ('identity.auth.max_active_sessions_shipper', 'IDENTITY_AUTH', 'INTEGER', '3', '3', 1.0000, 20.0000, 'الحد الأقصى للجلسات النشطة (الشاحن)', 'Max Active Sessions (Shipper)', 'الحد الأقصى لعدد الجلسات النشطة المتزامنة لحساب الشاحن قبل إنهاء أقدم جلسة.', 'Maximum concurrent active sessions allowed for a shipper account before revoking oldest.', 'جلسة', 'sessions', true, false, 1, NULL, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03');
INSERT INTO settings.entries VALUES ('identity.auth.max_active_sessions_driver', 'IDENTITY_AUTH', 'INTEGER', '2', '2', 1.0000, 10.0000, 'الحد الأقصى للجلسات النشطة (السائق)', 'Max Active Sessions (Driver)', 'الحد الأقصى لعدد الجلسات النشطة المتزامنة لحساب السائق قبل إنهاء أقدم جلسة.', 'Maximum concurrent active sessions allowed for a driver account before revoking oldest.', 'جلسة', 'sessions', true, false, 1, NULL, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03');
INSERT INTO settings.entries VALUES ('identity.auth.max_active_sessions_partner', 'IDENTITY_AUTH', 'INTEGER', '5', '5', 1.0000, 25.0000, 'الحد الأقصى للجلسات النشطة (شريك النقل)', 'Max Active Sessions (Partner)', 'الحد الأقصى لعدد الجلسات النشطة المتزامنة لحساب شريك النقل قبل إنهاء أقدم جلسة.', 'Maximum concurrent active sessions allowed for a transport partner account before revoking oldest.', 'جلسة', 'sessions', true, false, 1, NULL, '2026-12-22 02:56:18.820755+03', '2026-12-22 02:56:18.820755+03');


ALTER TABLE settings.entries ENABLE TRIGGER ALL;

--
-- EF Core Migrations History Baseline (8 Identity + 14 Staff)
-- Ensures `dotnet ef database update` recognizes baseline DDL as already applied.
--
INSERT INTO identity."__EFMigrationsHistory" (migration_id, product_version) VALUES
    ('20261215220418_InitialIdentitySchema', '10.0.0'),
    ('20261215232957_AddOtpConsumedAt', '10.0.0'),
    ('20261218033250_AddIdentityRefreshTokens', '10.0.0'),
    ('20261219011153_AddCustomerCodeAndRefreshAbsoluteDeadline', '10.0.0'),
    ('20261221234922_AddIdentityAccountDeletionAndSecurityControls', '10.0.0'),
    ('20261222002742_AddPrimaryDeviceAndDeviceVerificationOtp', '10.0.0'),
    ('20261222004240_RenameDeletionRequestTimestampsToUtc', '10.0.0'),
    ('20261222213953_AddNationalityDialCodesAndPhoneBounds', '10.0.0')
ON CONFLICT (migration_id) DO NOTHING;

INSERT INTO staff."__EFMigrationsHistory" (migration_id, product_version) VALUES
    ('20261215222918_InitialAdministrationSettings', '10.0.0'),
    ('20261215230631_AddOtpDeliveryProviderCheck', '10.0.0'),
    ('20261215231437_AddSmsTemplateAndGatewayChecks', '10.0.0'),
    ('20261216001356_AddAdminStaffModel', '10.0.0'),
    ('20261216025311_AddAdminEmployeeCodeSequence', '10.0.0'),
    ('20261216032518_FreezeSuspendedStaffAccessInTrigger', '10.0.0'),
    ('20261216141954_AddDepartmentDefaultRoleAndExecutiveSupervisor', '10.0.0'),
    ('20261217040000_AddVerificationQueuePermissionAndSettings', '10.0.0'),
    ('20261218033254_AddStaffRefreshTokensAndSettings', '10.0.0'),
    ('20261218150000_AddDepartmentRoleHierarchyAndAdminIsolation', '10.0.0'),
    ('20261218160000_UnlockAdminRoleAndFreezeSuperAdmin', '10.0.0'),
    ('20261218160321_DropEmployeeJobTitles', '10.0.0'),
    ('20261221235527_AddIdentityPermissionsAndMaxSessionsSettings', '10.0.0'),
    ('20261222231241_HardenSuperAdminAndEffectivePermissions', '10.0.0')
ON CONFLICT (migration_id) DO NOTHING;

--
-- PostgreSQL database dump complete
--

\unrestrict gCP3Spr2tFWcMtgHIAUfx6kWLoe35IfRB7ApIZP8QrTBqa5DscsbJXbuEwpcnjf

