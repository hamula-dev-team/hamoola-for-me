using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddAdminStaffModel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "admin_staff",
                schema: "administration",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    employee_code = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    full_name_ar = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    full_name_en = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    job_title_ar = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    job_title_en = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    department_code = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    employment_status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "ACTIVE"),
                    hired_at = table.Column<DateOnly>(type: "date", nullable: false, defaultValueSql: "(now() AT TIME ZONE 'UTC')::date"),
                    created_by_staff_id = table.Column<Guid>(type: "uuid", nullable: true),
                    status_reason = table.Column<string>(type: "text", nullable: true),
                    terminated_by_staff_id = table.Column<Guid>(type: "uuid", nullable: true),
                    terminated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    email = table.Column<string>(type: "character varying(254)", maxLength: 254, nullable: false),
                    password_hash = table.Column<string>(type: "text", nullable: false),
                    is_system_protected = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    last_login_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    failed_login_attempts = table.Column<short>(type: "smallint", nullable: false, defaultValue: (short)0),
                    locked_until = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    password_updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    password_updated_by_staff_id = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_admin_staff", x => x.id);
                    table.CheckConstraint("chk_admin_staff_email_format", "email = btrim(lower(email)) AND length(email) >= 5 AND length(email) <= 254 AND email ~ '^[^@\\s]+@[^@\\s.]+\\.[^@\\s]+$'");
                    table.CheckConstraint("chk_admin_staff_employee_code_format", "employee_code = btrim(upper(employee_code)) AND employee_code ~ '^[A-Z0-9-]{4,20}$'");
                    table.CheckConstraint("chk_admin_staff_employment_status", "employment_status IN ('ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED')");
                    table.CheckConstraint("chk_admin_staff_failed_login_attempts_non_negative", "failed_login_attempts >= 0");
                    table.CheckConstraint("chk_admin_staff_job_titles_non_empty", "length(btrim(job_title_ar)) > 0 AND length(btrim(job_title_en)) > 0");
                    table.CheckConstraint("chk_admin_staff_last_login_after_created", "last_login_at IS NULL OR last_login_at >= created_at");
                    table.CheckConstraint("chk_admin_staff_locked_until_after_created", "locked_until IS NULL OR locked_until >= created_at");
                    table.CheckConstraint("chk_admin_staff_names_non_empty", "length(btrim(full_name_ar)) > 0 AND length(btrim(full_name_en)) > 0");
                    table.CheckConstraint("chk_admin_staff_no_self_termination", "terminated_by_staff_id IS NULL OR terminated_by_staff_id <> id");
                    table.CheckConstraint("chk_admin_staff_password_audit_consistency", "(password_updated_at IS NULL AND password_updated_by_staff_id IS NULL) OR (password_updated_at IS NOT NULL AND password_updated_by_staff_id IS NOT NULL AND password_updated_at >= created_at)");
                    table.CheckConstraint("chk_admin_staff_password_hash_non_empty", "length(btrim(password_hash)) >= 20");
                    table.CheckConstraint("chk_admin_staff_status_reason", "(employment_status IN ('SUSPENDED', 'TERMINATED') AND status_reason IS NOT NULL AND length(btrim(status_reason)) > 0) OR (employment_status = 'ACTIVE' AND status_reason IS NULL) OR (employment_status = 'ON_LEAVE' AND (status_reason IS NULL OR length(btrim(status_reason)) > 0))");
                    table.CheckConstraint("chk_admin_staff_termination_lifecycle", "(employment_status = 'TERMINATED' AND terminated_by_staff_id IS NOT NULL AND terminated_at IS NOT NULL AND terminated_at >= created_at) OR (employment_status IN ('ACTIVE', 'ON_LEAVE', 'SUSPENDED') AND terminated_by_staff_id IS NULL AND terminated_at IS NULL)");
                    table.CheckConstraint("chk_admin_staff_updated_after_created", "updated_at >= created_at");
                });

            migrationBuilder.CreateIndex(
                name: "uq_admin_staff_email",
                schema: "administration",
                table: "admin_staff",
                column: "email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_admin_staff_employee_code",
                schema: "administration",
                table: "admin_staff",
                column: "employee_code",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "admin_staff",
                schema: "administration");
        }
    }
}
