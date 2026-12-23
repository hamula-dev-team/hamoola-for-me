using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Staff.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class DropEmployeeJobTitles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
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
                """);

            migrationBuilder.DropCheckConstraint(
                name: "chk_admin_staff_job_titles_non_empty",
                schema: "staff",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "job_title_ar",
                schema: "staff",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "job_title_en",
                schema: "staff",
                table: "employees");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "job_title_ar",
                schema: "staff",
                table: "employees",
                type: "character varying(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "job_title_en",
                schema: "staff",
                table: "employees",
                type: "character varying(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddCheckConstraint(
                name: "chk_admin_staff_job_titles_non_empty",
                schema: "staff",
                table: "employees",
                sql: "length(btrim(job_title_ar)) > 0 AND length(btrim(job_title_en)) > 0");
        }
    }
}
