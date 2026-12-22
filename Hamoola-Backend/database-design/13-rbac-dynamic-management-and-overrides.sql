-- 13-rbac-dynamic-management-and-overrides.sql
-- Enables:
--   1. Per-employee individual permission ALLOW and DENY (explicit revoke even for role-inherited permissions).
--   2. Removal of revoke_reason columns & constraints on staff.employee_permissions and staff.employee_roles.
--   3. Cross-department direct grants/overrides and dynamic Department/Role/Permission governance.

BEGIN;

-- 1. Remove mandatory revoke_reason constraints & columns from employee_permissions and employee_roles
ALTER TABLE staff.employee_permissions
    DROP CONSTRAINT IF EXISTS chk_asp_revoke_reason,
    DROP CONSTRAINT IF EXISTS chk_employee_permissions_revocation_lifecycle;

ALTER TABLE staff.employee_permissions
    DROP COLUMN IF EXISTS revoke_reason;

ALTER TABLE staff.employee_permissions
    ADD CONSTRAINT chk_employee_permissions_revocation_lifecycle
    CHECK (
        (assignment_status = 'ACTIVE' AND revoked_by_staff_id IS NULL AND revoked_at IS NULL)
        OR (assignment_status = 'REVOKED' AND revoked_at IS NOT NULL AND revoked_at >= granted_at)
    );

-- Add effect ('ALLOW' | 'DENY') on staff.employee_permissions
ALTER TABLE staff.employee_permissions
    ADD COLUMN IF NOT EXISTS effect VARCHAR(10) NOT NULL DEFAULT 'ALLOW';

ALTER TABLE staff.employee_permissions
    DROP CONSTRAINT IF EXISTS chk_employee_permissions_effect;

ALTER TABLE staff.employee_permissions
    ADD CONSTRAINT chk_employee_permissions_effect
    CHECK (effect IN ('ALLOW', 'DENY'));

ALTER TABLE staff.employee_roles
    DROP CONSTRAINT IF EXISTS chk_asr_revoke_reason,
    DROP CONSTRAINT IF EXISTS chk_asr_revocation_lifecycle;

ALTER TABLE staff.employee_roles
    DROP COLUMN IF EXISTS revoke_reason;

ALTER TABLE staff.employee_roles
    ADD CONSTRAINT chk_asr_revocation_lifecycle
    CHECK (
        (assignment_status = 'ACTIVE' AND revoked_by_staff_id IS NULL AND revoked_at IS NULL)
        OR (assignment_status = 'REVOKED' AND revoked_at IS NOT NULL AND revoked_at >= assigned_at)
    );

-- 2. Update status propagation trigger without revoke_reason
CREATE OR REPLACE FUNCTION staff.propagate_employee_status()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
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
$function$;

-- 3. Update employee_permissions trigger: allow ALLOW and DENY for any active permission;
--    protect root system account from locking core staff/rbac access.
CREATE OR REPLACE FUNCTION staff.validate_employee_permission()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_staff RECORD;
    v_perm RECORD;
    v_actor_status VARCHAR(20);
BEGIN
    NEW.permission_code := btrim(lower(NEW.permission_code));
    NEW.effect := btrim(upper(COALESCE(NEW.effect, 'ALLOW')));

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

    SELECT id, department_code, employment_status, is_system_protected
    INTO v_staff
    FROM staff.employees
    WHERE id = NEW.staff_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Employee (%) not found.', NEW.staff_id;
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF v_staff.employment_status IN ('SUSPENDED', 'TERMINATED') THEN
            RAISE EXCEPTION 'Cannot modify permissions for employee (%) with status (%).', NEW.staff_id, v_staff.employment_status;
        END IF;

        IF NEW.effect = 'ALLOW' AND NEW.granted_by_staff_id = NEW.staff_id THEN
            RAISE EXCEPTION 'Employee (%) cannot grant permissions to themselves.', NEW.staff_id;
        END IF;

        IF v_staff.is_system_protected IS TRUE
           AND NEW.effect = 'DENY'
           AND NEW.permission_code IN ('staff.view', 'staff.manage', 'rbac.view', 'rbac.manage') THEN
            RAISE EXCEPTION 'Core administrative permission (%) cannot be denied on protected root account.', NEW.permission_code;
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
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

-- 4. Update effective permissions function: (ROLE + DIRECT ALLOW) - DIRECT DENY
CREATE OR REPLACE FUNCTION staff.get_staff_effective_permissions(p_staff_id uuid)
RETURNS TABLE(permission_code character varying, grant_source character varying)
LANGUAGE plpgsql
STABLE
AS $function$
DECLARE
    v_status VARCHAR(20);
BEGIN
    SELECT employment_status INTO v_status
    FROM staff.employees
    WHERE id = p_staff_id;

    IF NOT FOUND OR v_status <> 'ACTIVE' THEN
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
$function$;

-- 5. Protect core governance permissions from accidental system-wide deactivation
CREATE OR REPLACE FUNCTION rbac.validate_permission()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_dept_exists BOOLEAN;
BEGIN
    NEW.code := btrim(lower(NEW.code));
    NEW.department_code := btrim(upper(NEW.department_code));
    NEW.name_ar := btrim(NEW.name_ar);
    NEW.name_en := btrim(NEW.name_en);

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
$function$;

COMMIT;
