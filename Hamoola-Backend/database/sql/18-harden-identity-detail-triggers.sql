-- ============================================================================
-- 18-harden-identity-detail-triggers.sql
-- Idempotent hardening for identity.validate_user_portal_account():
--   - Keep all existing validation logic intact (portal existence, category,
--     allowed_auth_method, user existence, primary_role <-> portal_code match,
--     and immutability of user_id / portal_code on UPDATE).
--   - Only enforce portal is_active check on INSERT or when portal_code changes,
--     so admins can still suspend, unsuspend, revoke, or restore an existing
--     user_portal_accounts row even if the portal has since been deactivated
--     (is_active = false) in identity.portals.
-- ============================================================================

CREATE OR REPLACE FUNCTION identity.validate_user_portal_account()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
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

    IF NOT FOUND OR v_portal_category <> 'TRANSACTIONAL' OR v_allowed_auth_method <> 'PHONE' THEN
        RAISE EXCEPTION 'Portal % is not a TRANSACTIONAL PHONE portal', NEW.portal_code;
    END IF;

    IF (TG_OP = 'INSERT' OR NEW.portal_code IS DISTINCT FROM OLD.portal_code) AND NOT v_portal_active THEN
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
$function$;
