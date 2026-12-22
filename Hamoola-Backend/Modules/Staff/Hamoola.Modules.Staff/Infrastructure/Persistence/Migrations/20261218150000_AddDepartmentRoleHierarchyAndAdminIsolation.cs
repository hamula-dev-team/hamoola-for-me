using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Staff.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddDepartmentRoleHierarchyAndAdminIsolation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                -- 1) Clean up any existing DENY rows on protected SUPER_ADMIN root account (e.g. rogue test DENY on audit.view).
                DELETE FROM staff.employee_permissions ep
                USING staff.employees e
                WHERE ep.staff_id = e.id
                  AND e.is_system_protected = TRUE
                  AND ep.effect = 'DENY';

                -- 2) Isolate audit.view inside EXECUTIVE department alongside staff.*, rbac.*, and settings.*
                UPDATE rbac.permissions
                SET department_code = 'EXECUTIVE'
                WHERE code = 'audit.view';

                -- Remove EXECUTIVE permissions (including audit.view) from any non-EXECUTIVE roles.
                DELETE FROM rbac.role_permissions rp
                USING rbac.permissions p
                WHERE rp.permission_code = p.code
                  AND p.department_code = 'EXECUTIVE'
                  AND rp.role_code NOT IN ('SUPER_ADMIN', 'ADMIN', 'EXECUTIVE_SUPERVISOR');

                -- Revoke any active EXECUTIVE permission grants on employees outside EXECUTIVE department.
                UPDATE staff.employee_permissions ep
                SET assignment_status = 'REVOKED',
                    revoked_at = GREATEST(NOW(), ep.granted_at)
                FROM staff.employees e, rbac.permissions p
                WHERE ep.staff_id = e.id
                  AND ep.permission_code = p.code
                  AND ep.assignment_status = 'ACTIVE'
                  AND ep.effect = 'ALLOW'
                  AND p.department_code = 'EXECUTIVE'
                  AND e.department_code <> 'EXECUTIVE';

                -- 3) Add department_code and hierarchy_level to rbac.roles (supports multiple approved roles per department).
                ALTER TABLE rbac.roles
                    ADD COLUMN IF NOT EXISTS department_code VARCHAR(30),
                    ADD COLUMN IF NOT EXISTS hierarchy_level SMALLINT NOT NULL DEFAULT 10;

                UPDATE rbac.roles
                SET department_code = CASE code
                        WHEN 'SUPER_ADMIN' THEN 'EXECUTIVE'
                        WHEN 'ADMIN' THEN 'EXECUTIVE'
                        WHEN 'EXECUTIVE_SUPERVISOR' THEN 'EXECUTIVE'
                        WHEN 'VERIFICATION_OFFICER' THEN 'VERIFICATION'
                        WHEN 'COMPLIANCE_SUPERVISOR' THEN 'COMPLIANCE'
                        WHEN 'OPERATIONS_DISPATCHER' THEN 'OPERATIONS'
                        WHEN 'SUPPORT_AGENT' THEN 'CUSTOMER_SUPPORT'
                        WHEN 'FINANCE_AUDITOR' THEN 'FINANCE'
                        ELSE department_code
                    END,
                    hierarchy_level = CASE code
                        WHEN 'SUPER_ADMIN' THEN 100
                        WHEN 'ADMIN' THEN 50
                        ELSE 10
                    END;

                UPDATE rbac.roles r
                SET department_code = d.code
                FROM rbac.departments d
                WHERE d.default_role_code = r.code
                  AND r.department_code IS NULL;

                UPDATE rbac.roles
                SET department_code = 'OPERATIONS'
                WHERE department_code IS NULL;

                -- 4) Seed ADMIN role under EXECUTIVE, point EXECUTIVE default_role_code to ADMIN, and remove EXECUTIVE_SUPERVISOR.
                ALTER TABLE rbac.roles DISABLE TRIGGER trg_roles_protect_system;

                INSERT INTO rbac.roles (
                    code, department_code, hierarchy_level,
                    name_ar, name_en, description_ar, description_en,
                    is_system, is_active
                ) VALUES (
                    'ADMIN',
                    'EXECUTIVE',
                    50,
                    'مدير النظام الإداري',
                    'System Administrator',
                    'دور إداري لإدارة الموظفين الأدنى مستوى وصلاحياتهم ضمن أقسامهم التشغيلية دون صلاحيات الحوكمة العليا.',
                    'Administrative role for managing lower-tier operational staff and department-scoped permissions without top-level governance privileges.',
                    TRUE,
                    TRUE
                )
                ON CONFLICT (code) DO UPDATE SET
                    department_code = 'EXECUTIVE',
                    hierarchy_level = 50,
                    name_ar = EXCLUDED.name_ar,
                    name_en = EXCLUDED.name_en,
                    description_ar = EXCLUDED.description_ar,
                    description_en = EXCLUDED.description_en,
                    is_system = TRUE,
                    is_active = TRUE;

                UPDATE rbac.departments
                SET default_role_code = 'ADMIN'
                WHERE code = 'EXECUTIVE';

                DELETE FROM rbac.role_permissions WHERE role_code = 'EXECUTIVE_SUPERVISOR';
                ALTER TABLE staff.employee_roles DISABLE TRIGGER trg_employee_roles_validate;
                DELETE FROM staff.employee_roles WHERE role_code = 'EXECUTIVE_SUPERVISOR';
                ALTER TABLE staff.employee_roles ENABLE TRIGGER trg_employee_roles_validate;
                DELETE FROM rbac.roles WHERE code = 'EXECUTIVE_SUPERVISOR';

                ALTER TABLE rbac.roles ENABLE TRIGGER trg_roles_protect_system;

                DELETE FROM rbac.role_permissions
                WHERE role_code = 'ADMIN'
                  AND permission_code NOT IN ('staff.view', 'staff.manage');

                INSERT INTO rbac.role_permissions (role_code, permission_code)
                VALUES
                    ('ADMIN', 'staff.view'),
                    ('ADMIN', 'staff.manage')
                ON CONFLICT (role_code, permission_code) DO NOTHING;

                -- 5) Finalize constraints and singleton SUPER_ADMIN enforcement on rbac.roles & staff.employee_roles.
                ALTER TABLE rbac.roles
                    ALTER COLUMN department_code SET NOT NULL;

                DO $$
                BEGIN
                    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_rbac_roles_department') THEN
                        ALTER TABLE rbac.roles
                            ADD CONSTRAINT fk_rbac_roles_department
                                FOREIGN KEY (department_code)
                                REFERENCES rbac.departments(code)
                                ON UPDATE RESTRICT
                                ON DELETE RESTRICT;
                    END IF;

                    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_rbac_roles_hierarchy_bounds') THEN
                        ALTER TABLE rbac.roles
                            ADD CONSTRAINT chk_rbac_roles_hierarchy_bounds
                                CHECK (
                                    (code = 'SUPER_ADMIN' AND department_code = 'EXECUTIVE' AND hierarchy_level = 100)
                                    OR (code = 'ADMIN' AND department_code = 'EXECUTIVE' AND hierarchy_level = 50)
                                    OR (code NOT IN ('SUPER_ADMIN', 'ADMIN') AND department_code <> 'EXECUTIVE' AND hierarchy_level BETWEEN 10 AND 40)
                                );
                    END IF;
                END $$;

                CREATE INDEX IF NOT EXISTS ix_rbac_roles_department_level
                    ON rbac.roles (department_code, hierarchy_level DESC, code);

                CREATE UNIQUE INDEX IF NOT EXISTS uq_employee_roles_single_active_super_admin
                    ON staff.employee_roles (role_code)
                    WHERE role_code = 'SUPER_ADMIN' AND assignment_status = 'ACTIVE';

                -- 6) Hierarchy helper + updated governance triggers.
                CREATE OR REPLACE FUNCTION staff.get_staff_hierarchy_level(p_staff_id uuid)
                RETURNS smallint
                LANGUAGE sql
                STABLE
                AS $function$
                    SELECT COALESCE(MAX(r.hierarchy_level), 0)::smallint
                    FROM staff.employee_roles er
                    JOIN staff.employees e ON e.id = er.staff_id
                    JOIN rbac.roles r ON r.code = er.role_code
                    WHERE er.staff_id = p_staff_id
                      AND er.assignment_status = 'ACTIVE'
                      AND e.employment_status = 'ACTIVE'
                      AND r.is_active = TRUE;
                $function$;

                CREATE OR REPLACE FUNCTION rbac.protect_system_role()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $function$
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
                $function$;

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
                $function$;

                CREATE OR REPLACE FUNCTION rbac.validate_role_permission()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $function$
                DECLARE
                    v_role RECORD;
                    v_perm RECORD;
                    v_actor_status VARCHAR(20);
                BEGIN
                    IF TG_OP = 'DELETE' THEN
                        IF OLD.role_code = 'SUPER_ADMIN'
                           AND OLD.permission_code IN (
                               'staff.view', 'staff.manage',
                               'rbac.view', 'rbac.manage',
                               'settings.view', 'settings.manage',
                               'audit.view'
                           ) THEN
                            RAISE EXCEPTION 'Core permission (%) cannot be revoked from SUPER_ADMIN.', OLD.permission_code;
                        END IF;

                        IF OLD.role_code = 'ADMIN'
                           AND OLD.permission_code IN ('staff.view', 'staff.manage') THEN
                            RAISE EXCEPTION 'Core permission (%) cannot be revoked from ADMIN.', OLD.permission_code;
                        END IF;

                        RETURN OLD;
                    END IF;

                    NEW.role_code := btrim(upper(NEW.role_code));
                    NEW.permission_code := btrim(lower(NEW.permission_code));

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
                $function$;

                CREATE OR REPLACE FUNCTION staff.validate_employee()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $function$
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
                    NEW.job_title_ar    := btrim(NEW.job_title_ar);
                    NEW.job_title_en    := btrim(NEW.job_title_en);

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
                $function$;

                CREATE OR REPLACE FUNCTION staff.validate_employee_role()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $function$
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
                $function$;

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
                        IF v_staff.employment_status IN ('SUSPENDED', 'TERMINATED') THEN
                            RAISE EXCEPTION 'Cannot modify permissions for employee (%) with status (%).', NEW.staff_id, v_staff.employment_status;
                        END IF;

                        IF NEW.effect = 'ALLOW' AND NEW.granted_by_staff_id = NEW.staff_id THEN
                            RAISE EXCEPTION 'Employee (%) cannot grant permissions to themselves.', NEW.staff_id;
                        END IF;

                        IF v_staff.is_system_protected IS TRUE AND NEW.effect = 'DENY' THEN
                            RAISE EXCEPTION 'Permissions cannot be denied on protected root SUPER_ADMIN account (%).', NEW.permission_code;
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
                $function$;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP INDEX IF EXISTS staff.uq_employee_roles_single_active_super_admin;
                DROP INDEX IF EXISTS rbac.ix_rbac_roles_department_level;
                DROP FUNCTION IF EXISTS staff.get_staff_hierarchy_level(uuid);
                """);
        }
    }
}
