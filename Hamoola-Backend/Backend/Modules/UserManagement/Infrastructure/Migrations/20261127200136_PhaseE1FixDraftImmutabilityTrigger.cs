using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PhaseE1FixDraftImmutabilityTrigger : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_snapshots_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_snapshots");

            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_requests_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_snapshots_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_snapshots",
                sql: "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial', 'TransportOfficeFoundation', 'TransportOfficeCargoOfficeLicense', 'TransportOfficeCargoAgencyLicense', 'TransportCompanyFoundation', 'TransportCompanyLicense')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_requests_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_requests",
                sql: "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial', 'TransportOfficeFoundation', 'TransportOfficeCargoOfficeLicense', 'TransportOfficeCargoAgencyLicense', 'TransportCompanyFoundation', 'TransportCompanyLicense')");

            // Fix terminal draft immutability trigger function to enforce protection on both Approved (4) and FinalRejected (5)
            // using SQLSTATE 23514, while allowing updates on Draft (1), Submitted (2), and ActionRequired (3),
            // and allowing deletion of non-terminal drafts (RETURN OLD).
            migrationBuilder.Sql(@"
                CREATE OR REPLACE FUNCTION user_management.trg_prevent_terminal_draft_mutation()
                RETURNS TRIGGER AS $$
                BEGIN
                    IF (TG_OP = 'DELETE') THEN
                        IF (OLD.draft_status IN (4, 5)) THEN
                            RAISE EXCEPTION 'ImmutableDraftException: Cannot delete an approved or final-rejected draft (id: %, status: %).',
                                OLD.id, OLD.draft_status
                            USING ERRCODE = '23514';
                        END IF;
                        RETURN OLD;
                    ELSIF (TG_OP = 'UPDATE') THEN
                        IF (OLD.draft_status IN (4, 5)) THEN
                            RAISE EXCEPTION 'ImmutableDraftException: Cannot update or mutate an approved or final-rejected draft (id: %, status: %).',
                                OLD.id, OLD.draft_status
                            USING ERRCODE = '23514';
                        END IF;
                        RETURN NEW;
                    END IF;
                    RETURN NULL;
                END;
                $$ LANGUAGE plpgsql;
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                CREATE OR REPLACE FUNCTION user_management.trg_prevent_terminal_draft_mutation()
                RETURNS TRIGGER AS $$
                BEGIN
                    IF (TG_OP = 'DELETE') THEN
                        IF (OLD.draft_status = 5) THEN
                            RAISE EXCEPTION 'Cannot delete a final rejected draft';
                        END IF;
                        RETURN OLD;
                    ELSIF (TG_OP = 'UPDATE') THEN
                        IF (OLD.draft_status = 5) THEN
                            RAISE EXCEPTION 'Cannot update a final rejected draft';
                        END IF;
                        RETURN NEW;
                    END IF;
                    RETURN NULL;
                END;
                $$ LANGUAGE plpgsql;
            ");

            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_snapshots_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_snapshots");

            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_requests_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_snapshots_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_snapshots",
                sql: "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial', 'TransportOfficeFoundation', 'TransportOfficeCargoOfficeLicense', 'TransportOfficeCargoAgencyLicense')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_requests_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_requests",
                sql: "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial', 'TransportOfficeFoundation', 'TransportOfficeCargoOfficeLicense', 'TransportOfficeCargoAgencyLicense')");
        }
    }
}
