using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Administration.Migrations
{
    /// <inheritdoc />
    public partial class PhaseC1SixAccountTypesAndCommercialSubjectTypes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_cases_valid_account_type",
                schema: "administration",
                table: "verification_cases");

            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_cases_valid_draft_subject_type",
                schema: "administration",
                table: "verification_cases");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_cases_valid_account_type",
                schema: "administration",
                table: "verification_cases",
                sql: "account_type IN ('Customer', 'IndividualMerchant', 'CompanyMerchant', 'Driver', 'TransportOffice', 'TransportCompany')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_cases_valid_draft_subject_type",
                schema: "administration",
                table: "verification_cases",
                sql: "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_cases_valid_account_type",
                schema: "administration",
                table: "verification_cases");

            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_cases_valid_draft_subject_type",
                schema: "administration",
                table: "verification_cases");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_cases_valid_account_type",
                schema: "administration",
                table: "verification_cases",
                sql: "account_type IN ('Individual', 'Commercial', 'Driver', 'TransportOffice', 'TransportCompany')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_cases_valid_draft_subject_type",
                schema: "administration",
                table: "verification_cases",
                sql: "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer')");
        }
    }
}
