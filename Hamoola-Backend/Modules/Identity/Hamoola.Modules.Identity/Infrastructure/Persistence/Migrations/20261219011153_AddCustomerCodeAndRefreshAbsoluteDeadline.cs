using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCustomerCodeAndRefreshAbsoluteDeadline : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateSequence(
                name: "seq_customer_code",
                schema: "identity");

            migrationBuilder.AddColumn<string>(
                name: "customer_code",
                schema: "identity",
                table: "users",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                defaultValueSql: "'HML-CUS-' || lpad(nextval('identity.seq_customer_code')::text, 5, '0')");

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "absolute_expires_at",
                schema: "identity",
                table: "refresh_tokens",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.Sql("""
                UPDATE identity.refresh_tokens
                SET absolute_expires_at = expires_at
                WHERE absolute_expires_at IS NULL;
                """);

            migrationBuilder.AlterColumn<DateTimeOffset>(
                name: "absolute_expires_at",
                schema: "identity",
                table: "refresh_tokens",
                type: "timestamp with time zone",
                nullable: false,
                oldClrType: typeof(DateTimeOffset),
                oldType: "timestamp with time zone",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "ux_users_customer_code",
                schema: "identity",
                table: "users",
                column: "customer_code",
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "chk_users_customer_code_format",
                schema: "identity",
                table: "users",
                sql: "customer_code ~ '^HML-CUS-[0-9]{5,}$'");

            migrationBuilder.AddCheckConstraint(
                name: "chk_identity_refresh_tokens_absolute_deadline",
                schema: "identity",
                table: "refresh_tokens",
                sql: "absolute_expires_at > created_at AND expires_at <= absolute_expires_at");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ux_users_customer_code",
                schema: "identity",
                table: "users");

            migrationBuilder.DropCheckConstraint(
                name: "chk_users_customer_code_format",
                schema: "identity",
                table: "users");

            migrationBuilder.DropCheckConstraint(
                name: "chk_identity_refresh_tokens_absolute_deadline",
                schema: "identity",
                table: "refresh_tokens");

            migrationBuilder.DropColumn(
                name: "customer_code",
                schema: "identity",
                table: "users");

            migrationBuilder.DropColumn(
                name: "absolute_expires_at",
                schema: "identity",
                table: "refresh_tokens");

            migrationBuilder.DropSequence(
                name: "seq_customer_code",
                schema: "identity");
        }
    }
}
