using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PhaseD1TransportOfficeVerificationSchema : Migration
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

            migrationBuilder.AddColumn<string>(
                name: "office_foundation_draft_status",
                schema: "user_management",
                table: "user_profile_drafts",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "office_foundation_edit_version",
                schema: "user_management",
                table: "user_profile_drafts",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "office_foundation_last_activity_at_utc",
                schema: "user_management",
                table: "user_profile_drafts",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "office_foundation_payload",
                schema: "user_management",
                table: "user_profile_drafts",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "office_foundation_submission_cycle_id",
                schema: "user_management",
                table: "user_profile_drafts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "office_foundation_updated_at_utc",
                schema: "user_management",
                table: "user_profile_drafts",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "approved_at_utc",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "approved_authorization_document_id",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "approved_chamber_card_document_id",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "approved_commercial_registry_document_id",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "approved_formation_document_id",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "approved_foundation_snapshot_id",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "authorization_document_number",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "authorization_expiry_date",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "authorization_issue_date",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "authorization_issuing_authority",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "chamber_card_expiry_date",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "chamber_issuing_authority",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "chamber_membership_number",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "commercial_issuing_office",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "commercial_registration_date",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "commercial_renewal_or_expiry_date",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "entity_legal_nature",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "formation_date",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "formation_document_number",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "foundation_verified_version",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<bool>(
                name: "is_foundation_approved",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "legal_entity_name",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "character varying(250)",
                maxLength: 250,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "legal_form_code",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "other_legal_form_name",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "registered_commercial_activities_text",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "representation_basis",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "representative_capacity",
                schema: "user_management",
                table: "transport_office_profiles",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "transport_license_issuing_authority_catalog",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    authority_name_ar = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    authority_name_en = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    authority_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    branch_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    governorate_code = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    geographic_scope = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    allowed_governorates_json = table.Column<string>(type: "jsonb", nullable: false),
                    allowed_activity_kinds_json = table.Column<string>(type: "jsonb", nullable: false),
                    legal_basis_reference = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    status = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    requires_extra_verification = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transport_license_issuing_authority_catalog", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "transport_office_activity_authorizations",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    transport_office_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    activity_kind = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    authorization_status = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false, defaultValue: "NotApproved"),
                    current_approved_version_id = table.Column<Guid>(type: "uuid", nullable: true),
                    current_version_number = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    approved_license_document_id = table.Column<Guid>(type: "uuid", nullable: true),
                    license_expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    last_reviewed_foundation_snapshot_id = table.Column<Guid>(type: "uuid", nullable: true),
                    last_reviewed_foundation_version = table.Column<int>(type: "integer", nullable: true),
                    foundation_change_review_recommended = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    governance_reason = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    governance_admin_id = table.Column<Guid>(type: "uuid", nullable: true),
                    governance_updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    concurrency_version = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transport_office_activity_authorizations", x => x.id);
                    table.ForeignKey(
                        name: "FK_transport_office_activity_authorizations_transport_office_p~",
                        column: x => x.transport_office_profile_id,
                        principalSchema: "user_management",
                        principalTable: "transport_office_profiles",
                        principalColumn: "user_profile_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "transport_office_license_drafts",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    activity_kind = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    draft_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false, defaultValue: "Draft"),
                    edit_version = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    submission_cycle_id = table.Column<Guid>(type: "uuid", nullable: false),
                    license_payload = table.Column<string>(type: "jsonb", nullable: true),
                    last_activity_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transport_office_license_drafts", x => x.id);
                    table.ForeignKey(
                        name: "FK_transport_office_license_drafts_user_profiles_user_profile_~",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "transport_license_authority_audit_logs",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    issuing_authority_id = table.Column<Guid>(type: "uuid", nullable: false),
                    action_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    admin_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    legal_reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    before_state_json = table.Column<string>(type: "jsonb", nullable: true),
                    after_state_json = table.Column<string>(type: "jsonb", nullable: false),
                    occurred_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transport_license_authority_audit_logs", x => x.id);
                    table.ForeignKey(
                        name: "FK_transport_license_authority_audit_logs_transport_license_is~",
                        column: x => x.issuing_authority_id,
                        principalSchema: "user_management",
                        principalTable: "transport_license_issuing_authority_catalog",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "transport_office_activity_license_versions",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    activity_authorization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    version_number = table.Column<int>(type: "integer", nullable: false),
                    license_snapshot_id = table.Column<Guid>(type: "uuid", nullable: false),
                    verification_request_id = table.Column<Guid>(type: "uuid", nullable: false),
                    approved_license_document_id = table.Column<Guid>(type: "uuid", nullable: false),
                    transport_license_number = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    issuing_authority_id = table.Column<Guid>(type: "uuid", nullable: true),
                    custom_issuing_authority_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    license_governorate_code = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    license_branch_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    licensed_entity_name = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    licensed_activity_text = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    transport_category = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    license_issue_date = table.Column<DateOnly>(type: "date", nullable: false),
                    license_expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    submitted_against_foundation_snapshot_id = table.Column<Guid>(type: "uuid", nullable: false),
                    submitted_against_foundation_version = table.Column<int>(type: "integer", nullable: false),
                    last_reviewed_foundation_snapshot_id = table.Column<Guid>(type: "uuid", nullable: false),
                    last_reviewed_foundation_version = table.Column<int>(type: "integer", nullable: false),
                    approved_by_admin_id = table.Column<Guid>(type: "uuid", nullable: false),
                    approved_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transport_office_activity_license_versions", x => x.id);
                    table.ForeignKey(
                        name: "FK_transport_office_activity_license_versions_transport_office~",
                        column: x => x.activity_authorization_id,
                        principalSchema: "user_management",
                        principalTable: "transport_office_activity_authorizations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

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

            migrationBuilder.CreateIndex(
                name: "ix_transport_license_authority_audit_logs_authority_id",
                schema: "user_management",
                table: "transport_license_authority_audit_logs",
                column: "issuing_authority_id");

            migrationBuilder.CreateIndex(
                name: "ix_transport_license_authorities_code",
                schema: "user_management",
                table: "transport_license_issuing_authority_catalog",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_transport_office_activity_auth_profile_activity",
                schema: "user_management",
                table: "transport_office_activity_authorizations",
                columns: new[] { "transport_office_profile_id", "activity_kind" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_transport_office_license_versions_auth_version",
                schema: "user_management",
                table: "transport_office_activity_license_versions",
                columns: new[] { "activity_authorization_id", "version_number" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_transport_office_license_drafts_profile_activity",
                schema: "user_management",
                table: "transport_office_license_drafts",
                columns: new[] { "user_profile_id", "activity_kind" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "transport_license_authority_audit_logs",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "transport_office_activity_license_versions",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "transport_office_license_drafts",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "transport_license_issuing_authority_catalog",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "transport_office_activity_authorizations",
                schema: "user_management");

            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_snapshots_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_snapshots");

            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_requests_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropColumn(
                name: "office_foundation_draft_status",
                schema: "user_management",
                table: "user_profile_drafts");

            migrationBuilder.DropColumn(
                name: "office_foundation_edit_version",
                schema: "user_management",
                table: "user_profile_drafts");

            migrationBuilder.DropColumn(
                name: "office_foundation_last_activity_at_utc",
                schema: "user_management",
                table: "user_profile_drafts");

            migrationBuilder.DropColumn(
                name: "office_foundation_payload",
                schema: "user_management",
                table: "user_profile_drafts");

            migrationBuilder.DropColumn(
                name: "office_foundation_submission_cycle_id",
                schema: "user_management",
                table: "user_profile_drafts");

            migrationBuilder.DropColumn(
                name: "office_foundation_updated_at_utc",
                schema: "user_management",
                table: "user_profile_drafts");

            migrationBuilder.DropColumn(
                name: "approved_at_utc",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "approved_authorization_document_id",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "approved_chamber_card_document_id",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "approved_commercial_registry_document_id",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "approved_formation_document_id",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "approved_foundation_snapshot_id",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "authorization_document_number",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "authorization_expiry_date",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "authorization_issue_date",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "authorization_issuing_authority",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "chamber_card_expiry_date",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "chamber_issuing_authority",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "chamber_membership_number",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "commercial_issuing_office",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "commercial_registration_date",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "commercial_renewal_or_expiry_date",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "entity_legal_nature",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "formation_date",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "formation_document_number",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "foundation_verified_version",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "is_foundation_approved",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "legal_entity_name",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "legal_form_code",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "other_legal_form_name",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "registered_commercial_activities_text",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "representation_basis",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.DropColumn(
                name: "representative_capacity",
                schema: "user_management",
                table: "transport_office_profiles");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_snapshots_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_snapshots",
                sql: "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_requests_valid_draft_subject_type",
                schema: "user_management",
                table: "verification_requests",
                sql: "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial')");
        }
    }
}
