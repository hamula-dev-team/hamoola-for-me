using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Staff.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class HardenSuperAdminAndEffectivePermissions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                """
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
                $function$;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                """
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
                """);
        }
    }
}
