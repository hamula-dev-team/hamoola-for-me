using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddDepartmentDefaultRoleAndExecutiveSupervisor : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                INSERT INTO administration.admin_roles (
                    code, name_ar, name_en, description_ar, description_en, is_system, is_active
                ) VALUES (
                    'EXECUTIVE_SUPERVISOR',
                    'مشرف الإدارة العليا',
                    'Executive Supervisor',
                    'الدور التنفيذي الافتراضي لموظفي الإدارة العليا لمتابعة الدليل والإعدادات والتدقيق دون صلاحيات المدير الأعلى.',
                    'Default supervisory role for executive management staff with view and audit access without Super Admin privileges.',
                    TRUE,
                    TRUE
                )
                ON CONFLICT (code) DO NOTHING;

                INSERT INTO administration.admin_role_permissions (role_code, permission_code)
                VALUES
                    ('EXECUTIVE_SUPERVISOR', 'administration.staff.view'),
                    ('EXECUTIVE_SUPERVISOR', 'administration.settings.view'),
                    ('EXECUTIVE_SUPERVISOR', 'administration.audit_logs.view'),
                    ('EXECUTIVE_SUPERVISOR', 'verification.requests.view')
                ON CONFLICT (role_code, permission_code) DO NOTHING;

                ALTER TABLE administration.admin_departments
                    ADD COLUMN IF NOT EXISTS default_role_code VARCHAR(40);

                UPDATE administration.admin_departments
                SET default_role_code = CASE code
                    WHEN 'EXECUTIVE' THEN 'EXECUTIVE_SUPERVISOR'
                    WHEN 'VERIFICATION' THEN 'VERIFICATION_OFFICER'
                    WHEN 'COMPLIANCE' THEN 'COMPLIANCE_SUPERVISOR'
                    WHEN 'OPERATIONS' THEN 'OPERATIONS_DISPATCHER'
                    WHEN 'FINANCE' THEN 'FINANCE_AUDITOR'
                    WHEN 'CUSTOMER_SUPPORT' THEN 'SUPPORT_AGENT'
                END
                WHERE default_role_code IS NULL;

                ALTER TABLE administration.admin_departments
                    ALTER COLUMN default_role_code SET NOT NULL;

                ALTER TABLE administration.admin_departments
                    ADD CONSTRAINT fk_admin_departments_default_role
                        FOREIGN KEY (default_role_code)
                        REFERENCES administration.admin_roles(code)
                        ON UPDATE RESTRICT
                        ON DELETE RESTRICT,
                    ADD CONSTRAINT chk_admin_departments_default_role_non_super_admin
                        CHECK (default_role_code <> 'SUPER_ADMIN');

                CREATE INDEX IF NOT EXISTS ix_admin_departments_default_role_code
                    ON administration.admin_departments (default_role_code);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP INDEX IF EXISTS administration.ix_admin_departments_default_role_code;

                ALTER TABLE administration.admin_departments
                    DROP CONSTRAINT IF EXISTS chk_admin_departments_default_role_non_super_admin,
                    DROP CONSTRAINT IF EXISTS fk_admin_departments_default_role,
                    DROP COLUMN IF EXISTS default_role_code;

                DELETE FROM administration.admin_role_permissions
                WHERE role_code = 'EXECUTIVE_SUPERVISOR';

                ALTER TABLE administration.admin_roles DISABLE TRIGGER trg_admin_roles_protect_system;
                DELETE FROM administration.admin_roles WHERE code = 'EXECUTIVE_SUPERVISOR';
                ALTER TABLE administration.admin_roles ENABLE TRIGGER trg_admin_roles_protect_system;
                """);
        }
    }
}
