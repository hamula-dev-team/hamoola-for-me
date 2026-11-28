using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Administration.Migrations
{
    /// <inheritdoc />
    public partial class Phase1PersonalIdentityDraftSubjectType : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "draft_subject_type",
                schema: "administration",
                table: "verification_cases",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_verification_cases_draft_subject_type",
                schema: "administration",
                table: "verification_cases",
                column: "draft_subject_type");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_cases_valid_draft_subject_type",
                schema: "administration",
                table: "verification_cases",
                sql: "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_verification_cases_draft_subject_type",
                schema: "administration",
                table: "verification_cases");

            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_cases_valid_draft_subject_type",
                schema: "administration",
                table: "verification_cases");

            migrationBuilder.DropColumn(
                name: "draft_subject_type",
                schema: "administration",
                table: "verification_cases");
        }
    }
}
