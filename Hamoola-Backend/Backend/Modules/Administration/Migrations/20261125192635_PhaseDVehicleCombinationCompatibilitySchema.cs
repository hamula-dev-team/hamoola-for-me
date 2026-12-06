using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Administration.Migrations
{
    /// <inheritdoc />
    public partial class PhaseDVehicleCombinationCompatibilitySchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "vehicle_combination_id",
                schema: "administration",
                table: "verification_cases",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "vehicle_combination_compatibility_reviews",
                schema: "administration",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    vehicle_combination_id = table.Column<Guid>(type: "uuid", nullable: false),
                    tractor_case_id = table.Column<Guid>(type: "uuid", nullable: true),
                    trailer_case_id = table.Column<Guid>(type: "uuid", nullable: true),
                    is_compatible = table.Column<bool>(type: "boolean", nullable: false),
                    reviewed_by_admin_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reviewed_by_admin_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    reviewed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    notes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    attempt_number = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_combination_compatibility_reviews", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_verification_cases_vehicle_combination_id",
                schema: "administration",
                table: "verification_cases",
                column: "vehicle_combination_id");

            migrationBuilder.CreateIndex(
                name: "ix_vc_compat_reviews_combination_id",
                schema: "administration",
                table: "vehicle_combination_compatibility_reviews",
                column: "vehicle_combination_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "vehicle_combination_compatibility_reviews",
                schema: "administration");

            migrationBuilder.DropIndex(
                name: "ix_verification_cases_vehicle_combination_id",
                schema: "administration",
                table: "verification_cases");

            migrationBuilder.DropColumn(
                name: "vehicle_combination_id",
                schema: "administration",
                table: "verification_cases");
        }
    }
}
