using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Administration.Migrations
{
    /// <inheritdoc />
    public partial class PhaseETransportCompanyVerificationSubjectTypes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_cases_valid_draft_subject_type",
                schema: "administration",
                table: "verification_cases");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_cases_valid_draft_subject_type",
                schema: "administration",
                table: "verification_cases",
                sql: "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial', 'TransportOfficeFoundation', 'TransportOfficeCargoOfficeLicense', 'TransportOfficeCargoAgencyLicense', 'TransportCompanyFoundation', 'TransportCompanyLicense')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_cases_valid_draft_subject_type",
                schema: "administration",
                table: "verification_cases");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_cases_valid_draft_subject_type",
                schema: "administration",
                table: "verification_cases",
                sql: "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial', 'TransportOfficeFoundation', 'TransportOfficeCargoOfficeLicense', 'TransportOfficeCargoAgencyLicense')");
        }
    }
}
