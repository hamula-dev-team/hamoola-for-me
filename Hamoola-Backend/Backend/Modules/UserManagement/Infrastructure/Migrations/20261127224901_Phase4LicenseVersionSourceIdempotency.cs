using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Phase4LicenseVersionSourceIdempotency : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "source_draft_id",
                schema: "user_management",
                table: "transport_company_license_versions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "source_verification_request_id",
                schema: "user_management",
                table: "transport_company_license_versions",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "uq_company_license_version_source_draft",
                schema: "user_management",
                table: "transport_company_license_versions",
                column: "source_draft_id",
                unique: true,
                filter: "source_draft_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "uq_company_license_version_source_request",
                schema: "user_management",
                table: "transport_company_license_versions",
                column: "source_verification_request_id",
                unique: true,
                filter: "source_verification_request_id IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "uq_company_license_version_source_draft",
                schema: "user_management",
                table: "transport_company_license_versions");

            migrationBuilder.DropIndex(
                name: "uq_company_license_version_source_request",
                schema: "user_management",
                table: "transport_company_license_versions");

            migrationBuilder.DropColumn(
                name: "source_draft_id",
                schema: "user_management",
                table: "transport_company_license_versions");

            migrationBuilder.DropColumn(
                name: "source_verification_request_id",
                schema: "user_management",
                table: "transport_company_license_versions");
        }
    }
}
