using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class FreezeSuspendedStaffAccessInTrigger : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                CREATE OR REPLACE FUNCTION administration.propagate_admin_staff_status()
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

                        UPDATE administration.admin_staff_roles
                        SET assignment_status = 'REVOKED',
                            revoked_by_staff_id = NEW.terminated_by_staff_id,
                            revoked_at = GREATEST(NOW(), assigned_at),
                            revoke_reason = v_auto_reason
                        WHERE staff_id = NEW.id
                          AND assignment_status = 'ACTIVE';

                        UPDATE administration.admin_staff_permissions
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

                        UPDATE administration.admin_staff_permissions asp
                        SET assignment_status = 'REVOKED',
                            revoked_by_staff_id = NULL,
                            revoked_at = GREATEST(NOW(), asp.granted_at),
                            revoke_reason = v_dept_reason
                        FROM administration.admin_permissions ap
                        WHERE asp.permission_code = ap.code
                          AND asp.staff_id = NEW.id
                          AND asp.grant_source = 'DIRECT'
                          AND asp.assignment_status = 'ACTIVE'
                          AND ap.department_code <> NEW.department_code;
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
                CREATE OR REPLACE FUNCTION administration.propagate_admin_staff_status()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $function$
                DECLARE
                    v_auto_reason TEXT;
                    v_dept_reason TEXT;
                BEGIN
                    IF NEW.employment_status IN ('SUSPENDED', 'TERMINATED')
                       AND OLD.employment_status IS DISTINCT FROM NEW.employment_status THEN
                        v_auto_reason := 'AUTO_STAFF_STATUS: Employment status changed to ' || NEW.employment_status || '.';

                        UPDATE administration.admin_staff_roles
                        SET assignment_status = 'REVOKED',
                            revoked_by_staff_id = NEW.terminated_by_staff_id,
                            revoked_at = GREATEST(NOW(), assigned_at),
                            revoke_reason = v_auto_reason
                        WHERE staff_id = NEW.id
                          AND assignment_status = 'ACTIVE';

                        UPDATE administration.admin_staff_permissions
                        SET assignment_status = 'REVOKED',
                            revoked_by_staff_id = NEW.terminated_by_staff_id,
                            revoked_at = GREATEST(NOW(), granted_at),
                            revoke_reason = v_auto_reason
                        WHERE staff_id = NEW.id
                          AND grant_source = 'DIRECT'
                          AND assignment_status = 'ACTIVE';
                    END IF;

                    IF NEW.department_code IS DISTINCT FROM OLD.department_code
                       AND NEW.employment_status IN ('ACTIVE', 'ON_LEAVE') THEN
                        v_dept_reason := 'AUTO_DEPARTMENT_TRANSFER: Staff moved from ' || OLD.department_code || ' to ' || NEW.department_code || '.';

                        UPDATE administration.admin_staff_permissions asp
                        SET assignment_status = 'REVOKED',
                            revoked_by_staff_id = NULL,
                            revoked_at = GREATEST(NOW(), asp.granted_at),
                            revoke_reason = v_dept_reason
                        FROM administration.admin_permissions ap
                        WHERE asp.permission_code = ap.code
                          AND asp.staff_id = NEW.id
                          AND asp.grant_source = 'DIRECT'
                          AND asp.assignment_status = 'ACTIVE'
                          AND ap.department_code <> NEW.department_code;
                    END IF;

                    RETURN NEW;
                END;
                $function$;
                """);
        }
    }
}
