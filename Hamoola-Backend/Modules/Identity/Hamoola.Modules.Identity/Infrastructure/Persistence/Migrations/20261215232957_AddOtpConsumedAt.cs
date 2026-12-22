using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddOtpConsumedAt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "consumed_at",
                schema: "identity",
                table: "otp_verifications",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "chk_otp_consumed_after_verified",
                schema: "identity",
                table: "otp_verifications",
                sql: "consumed_at IS NULL OR (verified_at IS NOT NULL AND consumed_at >= verified_at)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "chk_otp_consumed_after_verified",
                schema: "identity",
                table: "otp_verifications");

            migrationBuilder.DropColumn(
                name: "consumed_at",
                schema: "identity",
                table: "otp_verifications");
        }
    }
}
