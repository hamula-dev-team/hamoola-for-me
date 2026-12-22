-- ============================================================================
-- 09: Extract Staff, RBAC, Audit Logs & Auth/KYC System Settings to schema staff
-- Keeps schema administration 100% clean for PH01-PH09 operational catalogs & policies.
-- Safe, idempotent, transactional migration.
-- ============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS staff;

DO $do$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'administration'
          AND c.relname = 'seq_admin_staff_employee_code'
          AND c.relkind = 'S'
    ) THEN
        ALTER SEQUENCE administration.seq_admin_staff_employee_code SET SCHEMA staff;
    END IF;
END
$do$;

DO $do$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'admin_departments',
        'admin_roles',
        'admin_permissions',
        'admin_role_permissions',
        'admin_permission_dependencies',
        'admin_staff',
        'admin_staff_roles',
        'admin_staff_permissions',
        'admin_audit_logs',
        'system_settings',
        '__EFMigrationsHistory'
    ]
    LOOP
        IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'administration' AND table_name = tbl
        ) THEN
            EXECUTE format('ALTER TABLE administration.%I SET SCHEMA staff', tbl);
        END IF;
    END LOOP;
END
$do$;

-- 1. Create schema-qualified functions under staff.*
CREATE OR REPLACE FUNCTION staff.get_staff_effective_permissions(p_staff_id uuid)
 RETURNS TABLE(permission_code character varying, grant_source character varying)
 LANGUAGE plpgsql
 STABLE
AS $function$
DECLARE
    v_status VARCHAR(20);
BEGIN
    SELECT employment_status INTO v_status
    FROM staff.admin_staff
    WHERE id = p_staff_id;

    IF NOT FOUND OR v_status <> 'ACTIVE' THEN
        RETURN;
    END IF;

    RETURN QUERY
    WITH RECURSIVE direct_and_role_perms AS (
        SELECT arp.permission_code::VARCHAR(60) AS perm_code, 'ROLE'::VARCHAR(20) AS src
        FROM staff.admin_staff_roles asr
        JOIN staff.admin_roles ar ON ar.code = asr.role_code
        JOIN staff.admin_role_permissions arp ON arp.role_code = ar.code
        JOIN staff.admin_permissions ap ON ap.code = arp.permission_code
        WHERE asr.staff_id = p_staff_id
          AND asr.assignment_status = 'ACTIVE'
          AND ar.is_active = TRUE
          AND ap.is_active = TRUE

        UNION

        SELECT asp.permission_code::VARCHAR(60) AS perm_code, asp.grant_source::VARCHAR(20) AS src
        FROM staff.admin_staff_permissions asp
        JOIN staff.admin_permissions ap ON ap.code = asp.permission_code
        WHERE asp.staff_id = p_staff_id
          AND asp.assignment_status = 'ACTIVE'
          AND ap.is_active = TRUE
    ),
    closure AS (
        SELECT perm_code, src
        FROM direct_and_role_perms

        UNION

        SELECT apd.required_permission_code::VARCHAR(60) AS perm_code, 'DEPENDENCY'::VARCHAR(20) AS src
        FROM staff.admin_permission_dependencies apd
        JOIN closure c ON apd.permission_code = c.perm_code
        JOIN staff.admin_permissions ap ON ap.code = apd.required_permission_code
        WHERE apd.dependency_type = 'AUTO_IMPLIED'
          AND apd.is_active = TRUE
          AND ap.is_active = TRUE
    )
    SELECT c.perm_code, MIN(c.src)::VARCHAR(20) AS grant_source
    FROM closure c
    GROUP BY c.perm_code
    ORDER BY c.perm_code;
END;
$function$
;
CREATE OR REPLACE FUNCTION staff.guard_admin_audit_logs_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'staff.admin_audit_logs is append-only and cannot be updated or deleted.';
END;
$function$
;
CREATE OR REPLACE FUNCTION staff.propagate_admin_staff_status()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_auto_reason TEXT;
    v_dept_reason TEXT;
BEGIN
    -- Only TERMINATED permanently revokes active roles and direct permissions;
    -- SUSPENDED and ON_LEAVE freeze authentication/authorization cleanly so reactivation keeps grants intact.
    IF NEW.employment_status = 'TERMINATED'
       AND OLD.employment_status IS DISTINCT FROM NEW.employment_status THEN
        v_auto_reason := 'AUTO_STAFF_STATUS: Employment status changed to ' || NEW.employment_status || '.';

        UPDATE staff.admin_staff_roles
        SET assignment_status = 'REVOKED',
            revoked_by_staff_id = NEW.terminated_by_staff_id,
            revoked_at = GREATEST(NOW(), assigned_at),
            revoke_reason = v_auto_reason
        WHERE staff_id = NEW.id
          AND assignment_status = 'ACTIVE';

        UPDATE staff.admin_staff_permissions
        SET assignment_status = 'REVOKED',
            revoked_by_staff_id = NEW.terminated_by_staff_id,
            revoked_at = GREATEST(NOW(), granted_at),
            revoke_reason = v_auto_reason
        WHERE staff_id = NEW.id
          AND grant_source = 'DIRECT'
          AND assignment_status = 'ACTIVE';
    END IF;

    -- Revoke out-of-department DIRECT permissions automatically on department transfer
    -- (sync_admin_staff_permission_dependencies trigger cascades to DEPENDENCY grants)
    IF NEW.department_code IS DISTINCT FROM OLD.department_code
       AND NEW.employment_status IN ('ACTIVE', 'ON_LEAVE') THEN
        v_dept_reason := 'AUTO_DEPARTMENT_TRANSFER: Staff moved from ' || OLD.department_code || ' to ' || NEW.department_code || '.';

        UPDATE staff.admin_staff_permissions asp
        SET assignment_status = 'REVOKED',
            revoked_by_staff_id = NULL,
            revoked_at = GREATEST(NOW(), asp.granted_at),
            revoke_reason = v_dept_reason
        FROM staff.admin_permissions ap
        WHERE asp.permission_code = ap.code
          AND asp.staff_id = NEW.id
          AND asp.grant_source = 'DIRECT'
          AND asp.assignment_status = 'ACTIVE'
          AND ap.department_code <> NEW.department_code;
    END IF;

    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION staff.protect_system_admin_role()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.is_system IS TRUE THEN
            RAISE EXCEPTION 'System admin role (%) cannot be deleted.', OLD.code;
        END IF;
        RETURN OLD;
    END IF;

    NEW.code := btrim(upper(NEW.code));
    NEW.name_ar := btrim(NEW.name_ar);
    NEW.name_en := btrim(NEW.name_en);

    IF TG_OP = 'UPDATE' AND OLD.is_system IS TRUE THEN
        IF NEW.code IS DISTINCT FROM OLD.code
           OR NEW.is_system IS DISTINCT FROM OLD.is_system
           OR NEW.is_active IS NOT TRUE THEN
            RAISE EXCEPTION 'System admin role (%) cannot have its code, system flag, or active status disabled.', OLD.code;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION staff.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION staff.staff_has_permission(p_staff_id uuid, p_permission_code character varying)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM staff.get_staff_effective_permissions(p_staff_id) ep
        WHERE ep.permission_code = btrim(lower(p_permission_code))
    );
$function$
;
CREATE OR REPLACE FUNCTION staff.sync_admin_staff_permission_dependencies()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF TG_OP = 'INSERT'
       AND NEW.grant_source = 'DIRECT'
       AND NEW.assignment_status = 'ACTIVE' THEN
        WITH RECURSIVE implied_perms AS (
            SELECT apd.required_permission_code AS perm_code
            FROM staff.admin_permission_dependencies apd
            JOIN staff.admin_permissions ap ON ap.code = apd.required_permission_code
            WHERE apd.permission_code = NEW.permission_code
              AND apd.dependency_type = 'AUTO_IMPLIED'
              AND apd.is_active = TRUE
              AND ap.is_active = TRUE
            UNION
            SELECT apd.required_permission_code
            FROM staff.admin_permission_dependencies apd
            JOIN implied_perms ip ON apd.permission_code = ip.perm_code
            JOIN staff.admin_permissions ap ON ap.code = apd.required_permission_code
            WHERE apd.dependency_type = 'AUTO_IMPLIED'
              AND apd.is_active = TRUE
              AND ap.is_active = TRUE
        )
        INSERT INTO staff.admin_staff_permissions (
            staff_id, permission_code, grant_source, source_permission_code,
            assignment_status, granted_by_staff_id, granted_at
        )
        SELECT
            NEW.staff_id, ip.perm_code, 'DEPENDENCY', NEW.permission_code,
            'ACTIVE', NEW.granted_by_staff_id, NEW.granted_at
        FROM implied_perms ip
        WHERE ip.perm_code <> NEW.permission_code
        ON CONFLICT (staff_id, permission_code, grant_source, COALESCE(source_permission_code, ''))
        WHERE assignment_status = 'ACTIVE'
        DO NOTHING;

    ELSIF TG_OP = 'UPDATE'
          AND NEW.grant_source = 'DIRECT'
          AND OLD.assignment_status = 'ACTIVE'
          AND NEW.assignment_status = 'REVOKED' THEN
        UPDATE staff.admin_staff_permissions
        SET assignment_status = 'REVOKED',
            revoked_by_staff_id = NEW.revoked_by_staff_id,
            revoked_at = GREATEST(NEW.revoked_at, granted_at),
            revoke_reason = CASE
                WHEN NEW.revoke_reason LIKE 'AUTO_STAFF_STATUS:%'
                  OR NEW.revoke_reason LIKE 'AUTO_DEPARTMENT_TRANSFER:%' THEN NEW.revoke_reason
                ELSE 'Auto-revoked because parent permission (' || NEW.permission_code || ') was revoked.'
            END
        WHERE staff_id = NEW.staff_id
          AND grant_source = 'DEPENDENCY'
          AND source_permission_code = NEW.permission_code
          AND assignment_status = 'ACTIVE';
    END IF;

    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION staff.validate_admin_permission()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_dept_active BOOLEAN;
BEGIN
    NEW.code := btrim(lower(NEW.code));
    NEW.department_code := btrim(upper(NEW.department_code));
    NEW.name_ar := btrim(NEW.name_ar);
    NEW.name_en := btrim(NEW.name_en);

    IF TG_OP = 'INSERT' OR NEW.department_code IS DISTINCT FROM OLD.department_code THEN
        SELECT is_active INTO v_dept_active
        FROM staff.admin_departments
        WHERE code = NEW.department_code;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Owning admin department (%) not found.', NEW.department_code;
        END IF;

        IF v_dept_active IS NOT TRUE THEN
            RAISE EXCEPTION 'Owning admin department (%) is inactive.', NEW.department_code;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION staff.validate_admin_permission_dependency()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_perm_active BOOLEAN;
    v_req_active BOOLEAN;
    v_has_cycle BOOLEAN;
BEGIN
    NEW.permission_code := btrim(lower(NEW.permission_code));
    NEW.required_permission_code := btrim(lower(NEW.required_permission_code));
    NEW.rationale_ar := btrim(NEW.rationale_ar);
    NEW.rationale_en := btrim(NEW.rationale_en);

    SELECT is_active INTO v_perm_active
    FROM staff.admin_permissions
    WHERE code = NEW.permission_code;

    IF NOT FOUND OR v_perm_active IS NOT TRUE THEN
        RAISE EXCEPTION 'Primary permission (%) does not exist or is inactive.', NEW.permission_code;
    END IF;

    SELECT is_active INTO v_req_active
    FROM staff.admin_permissions
    WHERE code = NEW.required_permission_code;

    IF NOT FOUND OR v_req_active IS NOT TRUE THEN
        RAISE EXCEPTION 'Required permission (%) does not exist or is inactive.', NEW.required_permission_code;
    END IF;

    WITH RECURSIVE dep_chain AS (
        SELECT apd.required_permission_code AS node_code
        FROM staff.admin_permission_dependencies apd
        WHERE apd.permission_code = NEW.required_permission_code
          AND NOT (apd.permission_code = NEW.permission_code AND apd.required_permission_code = NEW.required_permission_code)
        UNION
        SELECT apd.required_permission_code
        FROM staff.admin_permission_dependencies apd
        JOIN dep_chain dc ON apd.permission_code = dc.node_code
        WHERE NOT (apd.permission_code = NEW.permission_code AND apd.required_permission_code = NEW.required_permission_code)
    )
    SELECT EXISTS (
        SELECT 1
        FROM dep_chain
        WHERE node_code = NEW.permission_code
    ) INTO v_has_cycle;

    IF v_has_cycle THEN
        RAISE EXCEPTION 'Circular permission dependency detected between (%) and (%).', NEW.permission_code, NEW.required_permission_code;
    END IF;

    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION staff.validate_admin_role_permission()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_role_active BOOLEAN;
    v_perm_active BOOLEAN;
    v_actor_status VARCHAR(20);
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.role_code = 'SUPER_ADMIN'
           AND OLD.permission_code IN (
               'administration.roles.manage',
               'administration.staff.manage',
               'administration.staff.view',
               'administration.audit_logs.view'
           ) THEN
            RAISE EXCEPTION 'Core administrative permission (%) cannot be revoked from SUPER_ADMIN.', OLD.permission_code;
        END IF;
        RETURN OLD;
    END IF;

    NEW.role_code := btrim(upper(NEW.role_code));
    NEW.permission_code := btrim(lower(NEW.permission_code));

    SELECT is_active INTO v_role_active
    FROM staff.admin_roles
    WHERE code = NEW.role_code;

    IF NOT FOUND OR v_role_active IS NOT TRUE THEN
        RAISE EXCEPTION 'Admin role (%) does not exist or is inactive.', NEW.role_code;
    END IF;

    SELECT is_active INTO v_perm_active
    FROM staff.admin_permissions
    WHERE code = NEW.permission_code;

    IF NOT FOUND OR v_perm_active IS NOT TRUE THEN
        RAISE EXCEPTION 'Admin permission (%) does not exist or is inactive.', NEW.permission_code;
    END IF;

    IF NEW.granted_by_staff_id IS NOT NULL THEN
        SELECT employment_status INTO v_actor_status
        FROM staff.admin_staff
        WHERE id = NEW.granted_by_staff_id;

        IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
            RAISE EXCEPTION 'Granting staff (%) must be an ACTIVE admin staff member.', NEW.granted_by_staff_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION staff.validate_admin_staff()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_dept_active BOOLEAN;
    v_actor_status VARCHAR(20);
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.is_system_protected IS TRUE THEN
            RAISE EXCEPTION 'System-protected root admin staff (%) cannot be deleted.', OLD.employee_code;
        END IF;
        RETURN OLD;
    END IF;

    NEW.employee_code   := btrim(upper(NEW.employee_code));
    NEW.department_code := btrim(upper(NEW.department_code));
    NEW.email           := btrim(lower(NEW.email));
    NEW.full_name_ar    := btrim(NEW.full_name_ar);
    NEW.full_name_en    := btrim(NEW.full_name_en);
    NEW.job_title_ar    := btrim(NEW.job_title_ar);
    NEW.job_title_en    := btrim(NEW.job_title_en);

    IF TG_OP = 'INSERT' THEN
        IF NEW.is_system_protected IS TRUE
           AND COALESCE(current_setting('hamoola.allow_root_bootstrap', true), '') <> 'on' THEN
            RAISE EXCEPTION 'Creating a system-protected root admin staff requires bootstrap privilege.';
        END IF;

        IF NEW.created_by_staff_id IS NULL AND NEW.is_system_protected IS NOT TRUE THEN
            RAISE EXCEPTION 'created_by_staff_id is required for non-root admin staff members.';
        END IF;

        IF NEW.created_by_staff_id IS NOT NULL THEN
            SELECT employment_status INTO v_actor_status
            FROM staff.admin_staff
            WHERE id = NEW.created_by_staff_id;

            IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                RAISE EXCEPTION 'Creator staff (%) must be an ACTIVE admin staff member.', NEW.created_by_staff_id;
            END IF;

            IF NOT staff.staff_has_permission(NEW.created_by_staff_id, 'administration.staff.manage') THEN
                RAISE EXCEPTION 'Creator staff (%) lacks administration.staff.manage permission.', NEW.created_by_staff_id;
            END IF;
        END IF;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.is_system_protected IS DISTINCT FROM OLD.is_system_protected
           AND COALESCE(current_setting('hamoola.allow_root_bootstrap', true), '') <> 'on' THEN
            RAISE EXCEPTION 'The is_system_protected flag cannot be modified.';
        END IF;

        IF OLD.is_system_protected IS TRUE AND NEW.employment_status <> 'ACTIVE' THEN
            RAISE EXCEPTION 'System-protected root admin staff (%) must remain ACTIVE.', OLD.employee_code;
        END IF;

        IF OLD.employment_status = 'TERMINATED' AND NEW.employment_status <> 'TERMINATED' THEN
            RAISE EXCEPTION 'Cannot reopen a TERMINATED admin staff record; create a new staff record instead.';
        END IF;

        IF NEW.employee_code IS DISTINCT FROM OLD.employee_code
           OR NEW.hired_at IS DISTINCT FROM OLD.hired_at
           OR NEW.created_by_staff_id IS DISTINCT FROM OLD.created_by_staff_id THEN
            RAISE EXCEPTION 'Immutable admin staff identity fields (employee_code, hired_at, created_by_staff_id) cannot be modified after creation.';
        END IF;

        IF NEW.password_hash IS DISTINCT FROM OLD.password_hash THEN
            IF NEW.password_updated_by_staff_id IS NULL OR NEW.password_updated_at IS NULL THEN
                RAISE EXCEPTION 'Changing an employee password requires password_updated_by_staff_id and password_updated_at.';
            END IF;

            IF NOT staff.staff_has_permission(NEW.password_updated_by_staff_id, 'administration.staff.manage') THEN
                RAISE EXCEPTION 'Only ACTIVE upper-authority staff with administration.staff.manage can update employee passwords (actor: %).',
                    NEW.password_updated_by_staff_id;
            END IF;
        ELSE
            IF NEW.password_updated_by_staff_id IS DISTINCT FROM OLD.password_updated_by_staff_id
               OR NEW.password_updated_at IS DISTINCT FROM OLD.password_updated_at THEN
                RAISE EXCEPTION 'Password audit metadata cannot be changed without changing password_hash.';
            END IF;
        END IF;
    END IF;

    IF TG_OP = 'INSERT' OR NEW.department_code IS DISTINCT FROM OLD.department_code THEN
        SELECT is_active INTO v_dept_active
        FROM staff.admin_departments
        WHERE code = NEW.department_code;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Admin department (%) not found.', NEW.department_code;
        END IF;

        IF v_dept_active IS NOT TRUE THEN
            RAISE EXCEPTION 'Admin department (%) is inactive and cannot accept new staff assignments.', NEW.department_code;
        END IF;
    END IF;

    IF NEW.employment_status = 'TERMINATED'
       AND (TG_OP = 'INSERT' OR OLD.employment_status IS DISTINCT FROM 'TERMINATED') THEN
        SELECT employment_status INTO v_actor_status
        FROM staff.admin_staff
        WHERE id = NEW.terminated_by_staff_id;

        IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
            RAISE EXCEPTION 'Terminating actor staff (%) must be an ACTIVE admin staff member.', NEW.terminated_by_staff_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION staff.validate_admin_staff_permission()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_staff RECORD;
    v_perm RECORD;
    v_actor_status VARCHAR(20);
    v_missing_prereq VARCHAR(60);
    v_has_active_source BOOLEAN;
BEGIN
    NEW.permission_code := btrim(lower(NEW.permission_code));
    IF NEW.source_permission_code IS NOT NULL THEN
        NEW.source_permission_code := btrim(lower(NEW.source_permission_code));
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF OLD.assignment_status = 'REVOKED' AND NEW.assignment_status = 'ACTIVE' THEN
            RAISE EXCEPTION 'Cannot reopen a REVOKED staff permission grant; create a new grant record instead.';
        END IF;

        IF NEW.staff_id IS DISTINCT FROM OLD.staff_id
           OR NEW.permission_code IS DISTINCT FROM OLD.permission_code
           OR NEW.grant_source IS DISTINCT FROM OLD.grant_source
           OR NEW.source_permission_code IS DISTINCT FROM OLD.source_permission_code
           OR NEW.granted_by_staff_id IS DISTINCT FROM OLD.granted_by_staff_id
           OR NEW.granted_at IS DISTINCT FROM OLD.granted_at THEN
            RAISE EXCEPTION 'Immutable staff permission grant fields cannot be modified after creation.';
        END IF;
    END IF;

    SELECT id, department_code, employment_status
    INTO v_staff
    FROM staff.admin_staff
    WHERE id = NEW.staff_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Admin staff member (%) not found.', NEW.staff_id;
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF v_staff.employment_status IN ('SUSPENDED', 'TERMINATED') THEN
            RAISE EXCEPTION 'Cannot grant permissions to admin staff member (%) with status (%).', NEW.staff_id, v_staff.employment_status;
        END IF;

        IF NEW.granted_by_staff_id = NEW.staff_id THEN
            RAISE EXCEPTION 'Admin staff member (%) cannot grant permissions to themselves.', NEW.staff_id;
        END IF;

        SELECT employment_status INTO v_actor_status
        FROM staff.admin_staff
        WHERE id = NEW.granted_by_staff_id;

        IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
            RAISE EXCEPTION 'Granting actor staff (%) must be an ACTIVE admin staff member.', NEW.granted_by_staff_id;
        END IF;

        SELECT code, department_code, is_active
        INTO v_perm
        FROM staff.admin_permissions
        WHERE code = NEW.permission_code;

        IF NOT FOUND OR v_perm.is_active IS NOT TRUE THEN
            RAISE EXCEPTION 'Admin permission (%) does not exist or is inactive.', NEW.permission_code;
        END IF;

        IF NEW.grant_source = 'DIRECT' THEN
            IF v_perm.department_code <> v_staff.department_code THEN
                RAISE EXCEPTION 'Direct permission (%) belongs to department (%), which does not match staff department (%).',
                    NEW.permission_code, v_perm.department_code, v_staff.department_code;
            END IF;

            SELECT apd.required_permission_code
            INTO v_missing_prereq
            FROM staff.admin_permission_dependencies apd
            WHERE apd.permission_code = NEW.permission_code
              AND apd.dependency_type = 'PREREQUISITE'
              AND apd.is_active = TRUE
              AND NOT EXISTS (
                  SELECT 1
                  FROM staff.admin_staff_permissions asp
                  WHERE asp.staff_id = NEW.staff_id
                    AND asp.permission_code = apd.required_permission_code
                    AND asp.assignment_status = 'ACTIVE'
                  UNION
                  SELECT 1
                  FROM staff.admin_staff_roles asr
                  JOIN staff.admin_role_permissions arp ON arp.role_code = asr.role_code
                  WHERE asr.staff_id = NEW.staff_id
                    AND asr.assignment_status = 'ACTIVE'
                    AND arp.permission_code = apd.required_permission_code
              )
            LIMIT 1;

            IF v_missing_prereq IS NOT NULL THEN
                RAISE EXCEPTION 'Staff member (%) lacks prerequisite permission (%) required for (%).',
                    NEW.staff_id, v_missing_prereq, NEW.permission_code;
            END IF;

        ELSIF NEW.grant_source = 'DEPENDENCY' THEN
            SELECT EXISTS (
                SELECT 1
                FROM staff.admin_staff_permissions asp
                WHERE asp.staff_id = NEW.staff_id
                  AND asp.permission_code = NEW.source_permission_code
                  AND asp.grant_source = 'DIRECT'
                  AND asp.assignment_status = 'ACTIVE'
            ) INTO v_has_active_source;

            IF NOT v_has_active_source THEN
                RAISE EXCEPTION 'Dependency permission (%) requires an ACTIVE DIRECT grant of (%) for staff (%).',
                    NEW.permission_code, NEW.source_permission_code, NEW.staff_id;
            END IF;
        END IF;
    END IF;

    IF NEW.assignment_status = 'REVOKED'
       AND (TG_OP = 'INSERT' OR OLD.assignment_status IS DISTINCT FROM 'REVOKED') THEN
        IF NEW.revoked_by_staff_id IS NOT NULL THEN
            SELECT employment_status INTO v_actor_status
            FROM staff.admin_staff
            WHERE id = NEW.revoked_by_staff_id;

            IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                RAISE EXCEPTION 'Revoking actor staff (%) must be an ACTIVE admin staff member.', NEW.revoked_by_staff_id;
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION staff.validate_admin_staff_role()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_role_active BOOLEAN;
    v_staff RECORD;
    v_actor_status VARCHAR(20);
    v_remaining_super_admins BIGINT;
BEGIN
    IF TG_OP = 'DELETE' THEN
        SELECT id, is_system_protected INTO v_staff
        FROM staff.admin_staff
        WHERE id = OLD.staff_id;

        IF FOUND AND v_staff.is_system_protected IS TRUE AND OLD.role_code = 'SUPER_ADMIN' THEN
            RAISE EXCEPTION 'Cannot delete SUPER_ADMIN role from system-protected root admin staff.';
        END IF;
        RETURN OLD;
    END IF;

    NEW.role_code := btrim(upper(NEW.role_code));

    SELECT id, employment_status, is_system_protected
    INTO v_staff
    FROM staff.admin_staff
    WHERE id = NEW.staff_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Admin staff member (%) not found.', NEW.staff_id;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF OLD.assignment_status = 'REVOKED' AND NEW.assignment_status = 'ACTIVE' THEN
            RAISE EXCEPTION 'Cannot reopen a REVOKED staff role assignment; create a new assignment record instead.';
        END IF;

        IF NEW.staff_id IS DISTINCT FROM OLD.staff_id
           OR NEW.role_code IS DISTINCT FROM OLD.role_code
           OR NEW.assigned_by_staff_id IS DISTINCT FROM OLD.assigned_by_staff_id
           OR NEW.assigned_at IS DISTINCT FROM OLD.assigned_at THEN
            RAISE EXCEPTION 'Immutable staff role assignment fields cannot be modified after creation.';
        END IF;
    END IF;

    IF TG_OP = 'INSERT' THEN
        SELECT is_active INTO v_role_active
        FROM staff.admin_roles
        WHERE code = NEW.role_code;

        IF NOT FOUND OR v_role_active IS NOT TRUE THEN
            RAISE EXCEPTION 'Admin role (%) does not exist or is inactive.', NEW.role_code;
        END IF;

        IF v_staff.employment_status IN ('SUSPENDED', 'TERMINATED') THEN
            RAISE EXCEPTION 'Cannot assign roles to admin staff member (%) with status (%).', NEW.staff_id, v_staff.employment_status;
        END IF;

        IF NEW.assigned_by_staff_id IS NULL AND v_staff.is_system_protected IS NOT TRUE THEN
            RAISE EXCEPTION 'assigned_by_staff_id is required for non-root staff role assignments.';
        END IF;

        IF NEW.assigned_by_staff_id IS NOT NULL THEN
            IF NEW.assigned_by_staff_id = NEW.staff_id THEN
                RAISE EXCEPTION 'Admin staff member (%) cannot assign roles to themselves.', NEW.staff_id;
            END IF;

            SELECT employment_status INTO v_actor_status
            FROM staff.admin_staff
            WHERE id = NEW.assigned_by_staff_id;

            IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                RAISE EXCEPTION 'Assigning actor staff (%) must be an ACTIVE admin staff member.', NEW.assigned_by_staff_id;
            END IF;
        END IF;
    END IF;

    IF NEW.assignment_status = 'REVOKED'
       AND (TG_OP = 'INSERT' OR OLD.assignment_status IS DISTINCT FROM 'REVOKED') THEN
        IF v_staff.is_system_protected IS TRUE AND NEW.role_code = 'SUPER_ADMIN' THEN
            RAISE EXCEPTION 'Cannot revoke SUPER_ADMIN role from system-protected root admin staff.';
        END IF;

        IF NEW.revoked_by_staff_id IS NOT NULL THEN
            SELECT employment_status INTO v_actor_status
            FROM staff.admin_staff
            WHERE id = NEW.revoked_by_staff_id;

            IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                RAISE EXCEPTION 'Revoking actor staff (%) must be an ACTIVE admin staff member.', NEW.revoked_by_staff_id;
            END IF;
        END IF;

        IF NEW.role_code = 'SUPER_ADMIN' THEN
            IF NEW.revoked_by_staff_id = NEW.staff_id THEN
                RAISE EXCEPTION 'Admin staff member (%) cannot revoke SUPER_ADMIN from themselves.', NEW.staff_id;
            END IF;

            SELECT COUNT(*) INTO v_remaining_super_admins
            FROM staff.admin_staff_roles asr
            JOIN staff.admin_staff s ON s.id = asr.staff_id
            WHERE asr.role_code = 'SUPER_ADMIN'
              AND asr.assignment_status = 'ACTIVE'
              AND s.employment_status = 'ACTIVE'
              AND s.id <> NEW.staff_id;

            IF v_remaining_super_admins = 0 THEN
                RAISE EXCEPTION 'Cannot revoke SUPER_ADMIN from the last active Super Administrator.';
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$
;

-- 2. Rebind all staff.* table triggers to staff.* functions
CREATE OR REPLACE TRIGGER trg_admin_audit_logs_immutable BEFORE DELETE OR UPDATE ON staff.admin_audit_logs FOR EACH ROW EXECUTE FUNCTION staff.guard_admin_audit_logs_immutable();
CREATE OR REPLACE TRIGGER trg_admin_departments_set_updated_at BEFORE UPDATE ON staff.admin_departments FOR EACH ROW EXECUTE FUNCTION staff.set_updated_at();
CREATE OR REPLACE TRIGGER trg_admin_permission_dependencies_validate BEFORE INSERT OR UPDATE ON staff.admin_permission_dependencies FOR EACH ROW EXECUTE FUNCTION staff.validate_admin_permission_dependency();
CREATE OR REPLACE TRIGGER trg_admin_permissions_set_updated_at BEFORE UPDATE ON staff.admin_permissions FOR EACH ROW EXECUTE FUNCTION staff.set_updated_at();
CREATE OR REPLACE TRIGGER trg_admin_permissions_validate BEFORE INSERT OR UPDATE ON staff.admin_permissions FOR EACH ROW EXECUTE FUNCTION staff.validate_admin_permission();
CREATE OR REPLACE TRIGGER trg_admin_role_permissions_validate BEFORE INSERT OR DELETE ON staff.admin_role_permissions FOR EACH ROW EXECUTE FUNCTION staff.validate_admin_role_permission();
CREATE OR REPLACE TRIGGER trg_admin_roles_protect_system BEFORE INSERT OR DELETE OR UPDATE ON staff.admin_roles FOR EACH ROW EXECUTE FUNCTION staff.protect_system_admin_role();
CREATE OR REPLACE TRIGGER trg_admin_roles_set_updated_at BEFORE UPDATE ON staff.admin_roles FOR EACH ROW EXECUTE FUNCTION staff.set_updated_at();
CREATE OR REPLACE TRIGGER trg_admin_staff_permissions_set_updated_at BEFORE UPDATE ON staff.admin_staff_permissions FOR EACH ROW EXECUTE FUNCTION staff.set_updated_at();
CREATE OR REPLACE TRIGGER trg_admin_staff_permissions_sync_dependencies AFTER INSERT OR UPDATE ON staff.admin_staff_permissions FOR EACH ROW EXECUTE FUNCTION staff.sync_admin_staff_permission_dependencies();
CREATE OR REPLACE TRIGGER trg_admin_staff_permissions_validate BEFORE INSERT OR UPDATE ON staff.admin_staff_permissions FOR EACH ROW EXECUTE FUNCTION staff.validate_admin_staff_permission();
CREATE OR REPLACE TRIGGER trg_admin_staff_propagate_status AFTER UPDATE OF employment_status, department_code ON staff.admin_staff FOR EACH ROW EXECUTE FUNCTION staff.propagate_admin_staff_status();
CREATE OR REPLACE TRIGGER trg_admin_staff_roles_set_updated_at BEFORE UPDATE ON staff.admin_staff_roles FOR EACH ROW EXECUTE FUNCTION staff.set_updated_at();
CREATE OR REPLACE TRIGGER trg_admin_staff_roles_validate BEFORE INSERT OR DELETE OR UPDATE ON staff.admin_staff_roles FOR EACH ROW EXECUTE FUNCTION staff.validate_admin_staff_role();
CREATE OR REPLACE TRIGGER trg_admin_staff_set_updated_at BEFORE UPDATE ON staff.admin_staff FOR EACH ROW EXECUTE FUNCTION staff.set_updated_at();
CREATE OR REPLACE TRIGGER trg_admin_staff_validate BEFORE INSERT OR DELETE OR UPDATE ON staff.admin_staff FOR EACH ROW EXECUTE FUNCTION staff.validate_admin_staff();
CREATE OR REPLACE TRIGGER trg_system_settings_set_updated_at BEFORE UPDATE ON staff.system_settings FOR EACH ROW EXECUTE FUNCTION staff.set_updated_at();

-- 3. Drop legacy administration.* functions now rebound to staff.*
DROP FUNCTION IF EXISTS administration.get_staff_effective_permissions(uuid);
DROP FUNCTION IF EXISTS administration.guard_admin_audit_logs_immutable();
DROP FUNCTION IF EXISTS administration.propagate_admin_staff_status();
DROP FUNCTION IF EXISTS administration.protect_system_admin_role();
DROP FUNCTION IF EXISTS administration.set_updated_at();
DROP FUNCTION IF EXISTS administration.staff_has_permission(uuid, character varying);
DROP FUNCTION IF EXISTS administration.sync_admin_staff_permission_dependencies();
DROP FUNCTION IF EXISTS administration.validate_admin_permission();
DROP FUNCTION IF EXISTS administration.validate_admin_permission_dependency();
DROP FUNCTION IF EXISTS administration.validate_admin_role_permission();
DROP FUNCTION IF EXISTS administration.validate_admin_staff();
DROP FUNCTION IF EXISTS administration.validate_admin_staff_permission();
DROP FUNCTION IF EXISTS administration.validate_admin_staff_role();

-- 4. Update verification.* queue functions to reference staff.*
CREATE OR REPLACE FUNCTION verification.approve_request(p_request_id uuid, p_staff_id uuid, p_verified_data jsonb DEFAULT NULL::jsonb, p_expected_assignment_version integer DEFAULT NULL::integer)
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

    IF NOT staff.staff_has_permission(p_staff_id, v_required_perm) THEN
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
    INSERT INTO staff.admin_audit_logs (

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
CREATE OR REPLACE FUNCTION verification.close_request(p_request_id uuid, p_actor_staff_id uuid, p_closure_reason text DEFAULT NULL::text, p_expected_assignment_version integer DEFAULT NULL::integer)
 RETURNS uuid
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc_verif_status VARCHAR(25);
    v_clean_reason TEXT := NULLIF(btrim(p_closure_reason), '');
BEGIN
    IF NOT staff.staff_has_permission(p_actor_staff_id, 'verification.queue.manage') THEN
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

    INSERT INTO staff.admin_audit_logs (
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
$function$
;
CREATE OR REPLACE FUNCTION verification.pick_request(p_request_id uuid, p_staff_id uuid, p_timeout_minutes integer, p_max_active integer, p_ignore_max_limit boolean DEFAULT false)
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

    IF NOT staff.staff_has_permission(p_staff_id, 'verification.requests.view') THEN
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
$function$
;
CREATE OR REPLACE FUNCTION verification.reject_request(p_request_id uuid, p_staff_id uuid, p_rejection_reason text, p_expected_assignment_version integer DEFAULT NULL::integer)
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

    IF staff.staff_has_permission(p_staff_id, 'verification.requests.review') THEN
        v_used_perm := 'verification.requests.review';
    ELSIF staff.staff_has_permission(p_staff_id, v_approve_perm) THEN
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

    INSERT INTO staff.admin_audit_logs (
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
$function$
;
CREATE OR REPLACE FUNCTION verification.return_request_to_queue(p_request_id uuid, p_actor_staff_id uuid, p_expected_assignment_version integer DEFAULT NULL::integer, p_draft_data jsonb DEFAULT NULL::jsonb, p_notes text DEFAULT NULL::text)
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
    v_can_manage := staff.staff_has_permission(p_actor_staff_id, 'verification.queue.manage');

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
$function$
;
CREATE OR REPLACE FUNCTION verification.takeover_request(p_request_id uuid, p_actor_staff_id uuid, p_timeout_minutes integer, p_max_active integer, p_ignore_max_limit boolean DEFAULT false)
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

    IF NOT staff.staff_has_permission(p_actor_staff_id, 'verification.queue.manage') THEN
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
$function$
;

COMMIT;
