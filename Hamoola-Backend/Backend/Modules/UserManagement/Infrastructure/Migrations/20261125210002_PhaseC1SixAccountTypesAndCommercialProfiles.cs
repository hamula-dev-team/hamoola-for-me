using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PhaseC1SixAccountTypesAndCommercialProfiles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                ALTER TABLE user_management.user_profiles DROP CONSTRAINT IF EXISTS ck_user_profiles_valid_account_type;
                ALTER TABLE user_management.user_profiles
                ADD CONSTRAINT ck_user_profiles_valid_account_type
                CHECK (account_type IN ('Customer', 'IndividualMerchant', 'CompanyMerchant', 'Driver', 'TransportOffice', 'TransportCompany'));

                ALTER TABLE user_management.registration_processes DROP CONSTRAINT IF EXISTS ck_registration_processes_valid_account_type;
                ALTER TABLE user_management.registration_processes
                ADD CONSTRAINT ck_registration_processes_valid_account_type
                CHECK (account_type IN ('Customer', 'IndividualMerchant', 'CompanyMerchant', 'Driver', 'TransportOffice', 'TransportCompany'));

                ALTER TABLE user_management.verification_snapshots DROP CONSTRAINT IF EXISTS ck_verification_snapshots_valid_draft_subject_type;
                ALTER TABLE user_management.verification_snapshots
                ADD CONSTRAINT ck_verification_snapshots_valid_draft_subject_type
                CHECK (draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial'));

                ALTER TABLE user_management.verification_requests DROP CONSTRAINT IF EXISTS ck_verification_requests_valid_draft_subject_type;
                ALTER TABLE user_management.verification_requests
                ADD CONSTRAINT ck_verification_requests_valid_draft_subject_type
                CHECK (draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial'));

                CREATE OR REPLACE FUNCTION user_management.prevent_account_type_mutation()
                RETURNS trigger AS $$
                BEGIN
                    IF NEW.account_type IS DISTINCT FROM OLD.account_type THEN
                        RAISE EXCEPTION 'AccountType is immutable and cannot be changed after account creation (OLD=%, NEW=%).', OLD.account_type, NEW.account_type
                            USING ERRCODE = 'check_violation';
                    END IF;
                    RETURN NEW;
                END;
                $$ LANGUAGE plpgsql;

                DROP TRIGGER IF EXISTS trg_user_profiles_immutable_account_type ON user_management.user_profiles;
                CREATE TRIGGER trg_user_profiles_immutable_account_type
                BEFORE UPDATE ON user_management.user_profiles
                FOR EACH ROW
                EXECUTE FUNCTION user_management.prevent_account_type_mutation();

                DROP TRIGGER IF EXISTS trg_registration_processes_immutable_account_type ON user_management.registration_processes;
                CREATE TRIGGER trg_registration_processes_immutable_account_type
                BEFORE UPDATE ON user_management.registration_processes
                FOR EACH ROW
                EXECUTE FUNCTION user_management.prevent_account_type_mutation();
            ");

            migrationBuilder.DropTable(
                name: "commercial_profiles",
                schema: "user_management");

            migrationBuilder.AddColumn<string>(
                name: "registration_channel",
                schema: "user_management",
                table: "registration_processes",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "commercial_activity_catalog",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    name_ar = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    name_en = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    category = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    is_eligible_for_merchant = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_commercial_activity_catalog", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "company_merchant_profiles",
                schema: "user_management",
                columns: table => new
                {
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    company_legal_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    trade_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    legal_form = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    commercial_registration_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    tax_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    primary_activity_code = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    secondary_activity_summary = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    issuing_office = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    registration_date = table.Column<DateOnly>(type: "date", nullable: true),
                    renewal_or_expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    governorate = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    registered_address = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    official_email = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    official_phone = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    business_description = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    is_commercial_approved = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    approved_commercial_snapshot_id = table.Column<Guid>(type: "uuid", nullable: true),
                    approved_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_company_merchant_profiles", x => x.user_profile_id);
                    table.ForeignKey(
                        name: "FK_company_merchant_profiles_user_profiles_user_profile_id",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "individual_merchant_profiles",
                schema: "user_management",
                columns: table => new
                {
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    business_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    commercial_registration_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    primary_activity_code = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    business_activity_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    issuing_office = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    registration_date = table.Column<DateOnly>(type: "date", nullable: true),
                    renewal_or_expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    registered_address = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    city = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    business_description = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    tax_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    is_commercial_approved = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    approved_commercial_snapshot_id = table.Column<Guid>(type: "uuid", nullable: true),
                    approved_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_individual_merchant_profiles", x => x.user_profile_id);
                    table.ForeignKey(
                        name: "FK_individual_merchant_profiles_user_profiles_user_profile_id",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "merchant_selected_activities",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    activity_catalog_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_merchant_selected_activities", x => x.id);
                    table.ForeignKey(
                        name: "FK_merchant_selected_activities_commercial_activity_catalog_ac~",
                        column: x => x.activity_catalog_id,
                        principalSchema: "user_management",
                        principalTable: "commercial_activity_catalog",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_merchant_selected_activities_user_profiles_user_profile_id",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "authorized_representatives",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    company_merchant_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    full_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    identity_document_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    identity_document_number = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    representative_capacity = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    authorization_document_id = table.Column<Guid>(type: "uuid", nullable: true),
                    authorization_expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    is_identity_approved = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_authorized_representatives", x => x.id);
                    table.ForeignKey(
                        name: "FK_authorized_representatives_company_merchant_profiles_compan~",
                        column: x => x.company_merchant_profile_id,
                        principalSchema: "user_management",
                        principalTable: "company_merchant_profiles",
                        principalColumn: "user_profile_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_authorized_representatives_company_id",
                schema: "user_management",
                table: "authorized_representatives",
                column: "company_merchant_profile_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_commercial_activity_catalog_code",
                schema: "user_management",
                table: "commercial_activity_catalog",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_company_merchant_profiles_cr_number",
                schema: "user_management",
                table: "company_merchant_profiles",
                column: "commercial_registration_number");

            migrationBuilder.CreateIndex(
                name: "ix_individual_merchant_profiles_cr_number",
                schema: "user_management",
                table: "individual_merchant_profiles",
                column: "commercial_registration_number");

            migrationBuilder.CreateIndex(
                name: "IX_merchant_selected_activities_activity_catalog_id",
                schema: "user_management",
                table: "merchant_selected_activities",
                column: "activity_catalog_id");

            migrationBuilder.CreateIndex(
                name: "ix_merchant_selected_activities_profile_activity",
                schema: "user_management",
                table: "merchant_selected_activities",
                columns: new[] { "user_profile_id", "activity_catalog_id" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                DROP TRIGGER IF EXISTS trg_user_profiles_immutable_account_type ON user_management.user_profiles;
                DROP TRIGGER IF EXISTS trg_registration_processes_immutable_account_type ON user_management.registration_processes;
                DROP FUNCTION IF EXISTS user_management.prevent_account_type_mutation();
            ");

            migrationBuilder.DropTable(
                name: "authorized_representatives",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "individual_merchant_profiles",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "merchant_selected_activities",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "company_merchant_profiles",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "commercial_activity_catalog",
                schema: "user_management");

            migrationBuilder.DropColumn(
                name: "registration_channel",
                schema: "user_management",
                table: "registration_processes");

            migrationBuilder.CreateTable(
                name: "commercial_profiles",
                schema: "user_management",
                columns: table => new
                {
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    authorized_representative_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    commercial_registration_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    company_legal_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    representative_national_id = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    tax_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_commercial_profiles", x => x.user_profile_id);
                    table.ForeignKey(
                        name: "FK_commercial_profiles_user_profiles_user_profile_id",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });
        }
    }
}
