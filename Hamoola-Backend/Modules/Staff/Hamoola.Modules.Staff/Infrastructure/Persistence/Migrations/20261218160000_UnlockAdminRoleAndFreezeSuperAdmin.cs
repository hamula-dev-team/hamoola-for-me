using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Staff.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class UnlockAdminRoleAndFreezeSuperAdmin : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                -- Remove any non-EXECUTIVE or rbac.* grants from ADMIN role or EXECUTIVE non-root employees.
                DELETE FROM rbac.role_permissions rp
                USING rbac.permissions p
                WHERE rp.permission_code = p.code
                  AND rp.role_code = 'ADMIN'
                  AND (p.department_code <> 'EXECUTIVE' OR rp.permission_code IN ('rbac.view', 'rbac.manage'));

                UPDATE staff.employee_permissions ep
                SET assignment_status = 'REVOKED',
                    revoked_at = GREATEST(NOW(), ep.granted_at)
                FROM staff.employees e, rbac.permissions p
                WHERE ep.staff_id = e.id
                  AND ep.permission_code = p.code
                  AND ep.assignment_status = 'ACTIVE'
                  AND e.is_system_protected = FALSE
                  AND e.department_code = 'EXECUTIVE'
                  AND (p.department_code <> 'EXECUTIVE' OR ep.permission_code IN ('rbac.view', 'rbac.manage'));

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
                $function$;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
        }
    }
}
