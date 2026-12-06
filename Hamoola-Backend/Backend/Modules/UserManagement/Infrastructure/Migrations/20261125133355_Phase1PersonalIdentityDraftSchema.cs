using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Phase1PersonalIdentityDraftSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "draft_subject_type",
                schema: "user_management",
                table: "verification_snapshots",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "draft_subject_type",
                schema: "user_management",
                table: "verification_requests",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "approved_identity_snapshot_id",
                schema: "user_management",
                table: "user_profiles",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "is_identity_approved",
                schema: "user_management",
                table: "user_profiles",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "official_identity_payload",
                schema: "user_management",
                table: "user_profiles",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "official_identity_version",
                schema: "user_management",
                table: "user_profiles",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "replaced_document_previous_status",
                schema: "user_management",
                table: "document_upload_operations",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_snapshots_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_snapshots",
                sql: "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_requests_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_requests",
                sql: "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_snapshots_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_snapshots");

            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_requests_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropColumn(
                name: "draft_subject_type",
                schema: "user_management",
                table: "verification_snapshots");

            migrationBuilder.DropColumn(
                name: "draft_subject_type",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropColumn(
                name: "approved_identity_snapshot_id",
                schema: "user_management",
                table: "user_profiles");

            migrationBuilder.DropColumn(
                name: "is_identity_approved",
                schema: "user_management",
                table: "user_profiles");

            migrationBuilder.DropColumn(
                name: "official_identity_payload",
                schema: "user_management",
                table: "user_profiles");

            migrationBuilder.DropColumn(
                name: "official_identity_version",
                schema: "user_management",
                table: "user_profiles");

            migrationBuilder.DropColumn(
                name: "replaced_document_previous_status",
                schema: "user_management",
                table: "document_upload_operations");
        }
    }
}
