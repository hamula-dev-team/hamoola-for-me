using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddIdentityAccountDeletionAndSecurityControls : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE identity.users DROP CONSTRAINT IF EXISTS uq_users_country_phone;
                DROP INDEX IF EXISTS identity.uq_users_country_phone;
                """);

            migrationBuilder.DropCheckConstraint(
                name: "chk_users_global_status",
                schema: "identity",
                table: "users");

            migrationBuilder.DropCheckConstraint(
                name: "chk_users_names_non_empty",
                schema: "identity",
                table: "users");

            migrationBuilder.DropCheckConstraint(
                name: "chk_users_phone_number_format",
                schema: "identity",
                table: "users");

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "otp_rate_limit_reset_at",
                schema: "identity",
                table: "users",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "account_deletion_requests",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_reason = table.Column<string>(type: "text", nullable: true),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "PENDING"),
                    requested_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    reviewed_by_staff_id = table.Column<Guid>(type: "uuid", nullable: true),
                    admin_reason = table.Column<string>(type: "text", nullable: true),
                    reviewed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_account_deletion_requests", x => x.id);
                    table.CheckConstraint("chk_account_deletion_requests_reviewed_after_requested", "reviewed_at IS NULL OR reviewed_at >= requested_at");
                    table.CheckConstraint("chk_account_deletion_requests_status", "status IN ('PENDING', 'CANCELLED', 'REJECTED', 'APPROVED')");
                    table.ForeignKey(
                        name: "fk_account_deletion_requests_user",
                        column: x => x.user_id,
                        principalSchema: "identity",
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "uq_users_country_phone",
                schema: "identity",
                table: "users",
                columns: new[] { "country_code", "phone_number" },
                unique: true,
                filter: "global_status <> 'DELETED'");

            migrationBuilder.AddCheckConstraint(
                name: "chk_users_global_status",
                schema: "identity",
                table: "users",
                sql: "global_status IN ('ACTIVE', 'LOCKED', 'BANNED', 'PENDING_DELETION', 'DELETED')");

            migrationBuilder.AddCheckConstraint(
                name: "chk_users_names_non_empty",
                schema: "identity",
                table: "users",
                sql: "global_status = 'DELETED' OR (length(btrim(first_name)) >= 2 AND length(btrim(second_name)) >= 2 AND length(btrim(third_name)) >= 2 AND length(btrim(last_name)) >= 2 AND first_name = btrim(first_name) AND second_name = btrim(second_name) AND third_name = btrim(third_name) AND last_name = btrim(last_name))");

            migrationBuilder.AddCheckConstraint(
                name: "chk_users_phone_number_format",
                schema: "identity",
                table: "users",
                sql: "global_status = 'DELETED' OR (country_code = '+967' AND phone_number ~ '^(70|71|73|77|78)[0-9]{7}$') OR (country_code = '+968' AND phone_number ~ '^[0-9]{8}$') OR (country_code IN ('+966', '+971') AND phone_number ~ '^[0-9]{9}$') OR (country_code NOT IN ('+967', '+968', '+966', '+971') AND phone_number ~ '^[0-9]{8,12}$')");

            migrationBuilder.CreateIndex(
                name: "idx_account_deletion_requests_status_requested",
                schema: "identity",
                table: "account_deletion_requests",
                columns: new[] { "status", "requested_at" });

            migrationBuilder.CreateIndex(
                name: "uq_account_deletion_requests_one_pending_per_user",
                schema: "identity",
                table: "account_deletion_requests",
                column: "user_id",
                unique: true,
                filter: "status = 'PENDING'");

            migrationBuilder.Sql("""
                CREATE OR REPLACE FUNCTION identity.propagate_user_status_to_accounts()
                 RETURNS trigger
                 LANGUAGE plpgsql
                AS $function$
                BEGIN
                    IF NEW.global_status = 'DELETED'
                       AND OLD.global_status IS DISTINCT FROM NEW.global_status THEN
                        UPDATE identity.user_portal_accounts
                        SET account_status = 'REVOKED'
                        WHERE user_id = NEW.id
                          AND account_status <> 'REVOKED';
                    END IF;
                    RETURN NEW;
                END;
                $function$;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "account_deletion_requests",
                schema: "identity");

            migrationBuilder.Sql("""
                ALTER TABLE identity.users DROP CONSTRAINT IF EXISTS uq_users_country_phone;
                DROP INDEX IF EXISTS identity.uq_users_country_phone;
                """);

            migrationBuilder.DropCheckConstraint(
                name: "chk_users_global_status",
                schema: "identity",
                table: "users");

            migrationBuilder.DropCheckConstraint(
                name: "chk_users_names_non_empty",
                schema: "identity",
                table: "users");

            migrationBuilder.DropCheckConstraint(
                name: "chk_users_phone_number_format",
                schema: "identity",
                table: "users");

            migrationBuilder.DropColumn(
                name: "otp_rate_limit_reset_at",
                schema: "identity",
                table: "users");

            migrationBuilder.CreateIndex(
                name: "uq_users_country_phone",
                schema: "identity",
                table: "users",
                columns: new[] { "country_code", "phone_number" },
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "chk_users_global_status",
                schema: "identity",
                table: "users",
                sql: "global_status IN ('ACTIVE', 'LOCKED', 'BANNED')");

            migrationBuilder.AddCheckConstraint(
                name: "chk_users_names_non_empty",
                schema: "identity",
                table: "users",
                sql: "length(btrim(first_name)) >= 2 AND length(btrim(second_name)) >= 2 AND length(btrim(third_name)) >= 2 AND length(btrim(last_name)) >= 2 AND first_name = btrim(first_name) AND second_name = btrim(second_name) AND third_name = btrim(third_name) AND last_name = btrim(last_name)");

            migrationBuilder.AddCheckConstraint(
                name: "chk_users_phone_number_format",
                schema: "identity",
                table: "users",
                sql: "(country_code = '+967' AND phone_number ~ '^(70|71|73|77|78)[0-9]{7}$') OR (country_code = '+968' AND phone_number ~ '^[0-9]{8}$') OR (country_code IN ('+966', '+971') AND phone_number ~ '^[0-9]{9}$') OR (country_code NOT IN ('+967', '+968', '+966', '+971') AND phone_number ~ '^[0-9]{8,12}$')");
        }
    }
}
