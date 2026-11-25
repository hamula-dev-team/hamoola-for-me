using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PhaseBDriverLicenseDraftSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "approved_license_snapshot_id",
                schema: "user_management",
                table: "driver_profiles",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "is_driver_license_approved",
                schema: "user_management",
                table: "driver_profiles",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateOnly>(
                name: "license_issue_date",
                schema: "user_management",
                table: "driver_profiles",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "license_issuing_authority",
                schema: "user_management",
                table: "driver_profiles",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "official_license_version",
                schema: "user_management",
                table: "driver_profiles",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "driver_license_drafts",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    draft_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false, defaultValue: "Draft"),
                    license_number = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    license_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    issue_date = table.Column<DateOnly>(type: "date", nullable: true),
                    expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    issuing_authority = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    edit_version = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    last_activity_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    frozen_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    resumed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    concurrency_version = table.Column<int>(type: "integer", nullable: false, defaultValue: 1)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_driver_license_drafts", x => x.id);
                    table.CheckConstraint("ck_driver_license_drafts_valid_license_type", "license_type IS NULL OR license_type IN ('HeavyTransport', 'PublicWorksVehicles', 'LightTransport')");
                    table.ForeignKey(
                        name: "FK_driver_license_drafts_user_profiles_user_profile_id",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_driver_license_drafts_user_profile_id",
                schema: "user_management",
                table: "driver_license_drafts",
                column: "user_profile_id",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "driver_license_drafts",
                schema: "user_management");

            migrationBuilder.DropColumn(
                name: "approved_license_snapshot_id",
                schema: "user_management",
                table: "driver_profiles");

            migrationBuilder.DropColumn(
                name: "is_driver_license_approved",
                schema: "user_management",
                table: "driver_profiles");

            migrationBuilder.DropColumn(
                name: "license_issue_date",
                schema: "user_management",
                table: "driver_profiles");

            migrationBuilder.DropColumn(
                name: "license_issuing_authority",
                schema: "user_management",
                table: "driver_profiles");

            migrationBuilder.DropColumn(
                name: "official_license_version",
                schema: "user_management",
                table: "driver_profiles");
        }
    }
}
