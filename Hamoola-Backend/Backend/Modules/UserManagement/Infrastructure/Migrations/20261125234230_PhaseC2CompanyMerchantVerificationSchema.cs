using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PhaseC2CompanyMerchantVerificationSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "commercial_draft_status",
                schema: "user_management",
                table: "user_profile_drafts",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "commercial_edit_version",
                schema: "user_management",
                table: "user_profile_drafts",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "commercial_last_activity_at_utc",
                schema: "user_management",
                table: "user_profile_drafts",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "commercial_payload",
                schema: "user_management",
                table: "user_profile_drafts",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "commercial_updated_at_utc",
                schema: "user_management",
                table: "user_profile_drafts",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "company_purpose",
                schema: "user_management",
                table: "company_merchant_profiles",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "district",
                schema: "user_management",
                table: "company_merchant_profiles",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "legal_form_code",
                schema: "user_management",
                table: "company_merchant_profiles",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "other_legal_form_name",
                schema: "user_management",
                table: "company_merchant_profiles",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "registered_activities_text",
                schema: "user_management",
                table: "company_merchant_profiles",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "registered_capital",
                schema: "user_management",
                table: "company_merchant_profiles",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "approved_identity_snapshot_id",
                schema: "user_management",
                table: "authorized_representatives",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "approved_identity_version",
                schema: "user_management",
                table: "authorized_representatives",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "document_number",
                schema: "user_management",
                table: "authorized_representatives",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "issue_date",
                schema: "user_management",
                table: "authorized_representatives",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "issuing_authority",
                schema: "user_management",
                table: "authorized_representatives",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "representation_basis",
                schema: "user_management",
                table: "authorized_representatives",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "representative_status",
                schema: "user_management",
                table: "authorized_representatives",
                type: "character varying(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "Pending");

            migrationBuilder.AddColumn<string>(
                name: "scope_of_powers",
                schema: "user_management",
                table: "authorized_representatives",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "suspended_at_utc",
                schema: "user_management",
                table: "authorized_representatives",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "suspended_by_admin_id",
                schema: "user_management",
                table: "authorized_representatives",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "suspension_reason",
                schema: "user_management",
                table: "authorized_representatives",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "validity_start_date",
                schema: "user_management",
                table: "authorized_representatives",
                type: "date",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "company_legal_form_catalog",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    name_ar = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    name_en = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    required_document_types_json = table.Column<string>(type: "jsonb", nullable: false),
                    optional_document_types_json = table.Column<string>(type: "jsonb", nullable: false),
                    allows_combined_formation_document = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    requires_custom_name_input = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    requires_manual_admin_review = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    display_order = table.Column<int>(type: "integer", nullable: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_company_legal_form_catalog", x => x.id);
                });

            migrationBuilder.InsertData(
                schema: "user_management",
                table: "company_legal_form_catalog",
                columns: new[] { "id", "allows_combined_formation_document", "code", "created_at_utc", "display_order", "is_active", "name_ar", "name_en", "optional_document_types_json", "required_document_types_json", "updated_at_utc" },
                values: new object[,]
                {
                    { new Guid("10000000-0000-0000-0000-000000000001"), true, "LimitedLiabilityCompany", new DateTimeOffset(new DateTime(2026, 11, 26, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), 1, true, "شركة ذات مسؤولية محدودة", "Limited Liability Company", "[]", "[\"ArticlesOfAssociation\",\"Bylaws\"]", new DateTimeOffset(new DateTime(2026, 11, 26, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)) },
                    { new Guid("10000000-0000-0000-0000-000000000002"), true, "JointStockCompany", new DateTimeOffset(new DateTime(2026, 11, 26, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), 2, true, "شركة مساهمة", "Joint Stock Company", "[]", "[\"ArticlesOfAssociation\",\"Bylaws\"]", new DateTimeOffset(new DateTime(2026, 11, 26, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)) },
                    { new Guid("10000000-0000-0000-0000-000000000003"), true, "GeneralPartnership", new DateTimeOffset(new DateTime(2026, 11, 26, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), 3, true, "شركة تضامن", "General Partnership", "[\"Bylaws\"]", "[\"ArticlesOfAssociation\"]", new DateTimeOffset(new DateTime(2026, 11, 26, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)) },
                    { new Guid("10000000-0000-0000-0000-000000000004"), true, "LimitedPartnership", new DateTimeOffset(new DateTime(2026, 11, 26, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), 4, true, "شركة توصية بسيطة", "Limited Partnership", "[]", "[\"ArticlesOfAssociation\",\"Bylaws\"]", new DateTimeOffset(new DateTime(2026, 11, 26, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)) },
                    { new Guid("10000000-0000-0000-0000-000000000005"), true, "PartnershipLimitedByShares", new DateTimeOffset(new DateTime(2026, 11, 26, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), 5, true, "شركة توصية بالأسهم", "Partnership Limited by Shares", "[]", "[\"ArticlesOfAssociation\",\"Bylaws\"]", new DateTimeOffset(new DateTime(2026, 11, 26, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)) }
                });

            migrationBuilder.InsertData(
                schema: "user_management",
                table: "company_legal_form_catalog",
                columns: new[] { "id", "allows_combined_formation_document", "code", "created_at_utc", "display_order", "is_active", "name_ar", "name_en", "optional_document_types_json", "required_document_types_json", "requires_custom_name_input", "requires_manual_admin_review", "updated_at_utc" },
                values: new object[] { new Guid("10000000-0000-0000-0000-000000000006"), true, "OtherRegisteredLegalForm", new DateTimeOffset(new DateTime(2026, 11, 26, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), 6, true, "شكل قانوني آخر مثبت في السجل التجاري", "Other Registered Legal Form", "[\"ArticlesOfAssociation\",\"Bylaws\"]", "[\"OtherFormationDocument\"]", true, true, new DateTimeOffset(new DateTime(2026, 11, 26, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)) });

            migrationBuilder.CreateIndex(
                name: "ix_company_legal_form_catalog_code",
                schema: "user_management",
                table: "company_legal_form_catalog",
                column: "code",
                unique: true);

            migrationBuilder.Sql(@"
                -- 1. Set RepresentativeStatus on existing rows only when both commercial and identity approvals exist
                UPDATE user_management.authorized_representatives ar
                SET representative_status = CASE
                    WHEN ar.is_identity_approved = TRUE
                         AND EXISTS (
                             SELECT 1
                             FROM user_management.company_merchant_profiles c
                             WHERE c.user_profile_id = ar.company_merchant_profile_id
                               AND c.is_commercial_approved = TRUE
                         )
                    THEN 'Active'
                    ELSE 'Pending'
                END;

                -- 2. Idempotent restore from _backup_phase_c2_commercial_drafts (freshness priority, never drops archive)
                DO $$
                BEGIN
                    IF to_regclass('user_management._backup_phase_c2_commercial_drafts') IS NOT NULL THEN
                        UPDATE user_management.user_profile_drafts d
                        SET commercial_payload = b.commercial_payload,
                            commercial_draft_status = b.commercial_draft_status,
                            commercial_edit_version = b.commercial_edit_version,
                            commercial_last_activity_at_utc = b.commercial_last_activity_at_utc,
                            commercial_updated_at_utc = b.commercial_updated_at_utc
                        FROM user_management._backup_phase_c2_commercial_drafts b
                        WHERE d.user_profile_id = b.user_profile_id
                          AND (
                              d.commercial_payload IS NULL
                              OR COALESCE(b.commercial_updated_at_utc, b.archived_at_utc) > COALESCE(d.commercial_updated_at_utc, '-infinity'::timestamptz)
                              OR (
                                  b.commercial_updated_at_utc IS NOT DISTINCT FROM d.commercial_updated_at_utc
                                  AND b.commercial_edit_version > d.commercial_edit_version
                              )
                          );
                    END IF;
                END $$;

                -- 3. Selective CompanyMerchant data migration from specialized_payload (excluding personal identity fields)
                WITH company_rows AS (
                    SELECT
                        d.id AS draft_id,
                        d.user_profile_id,
                        d.edit_version,
                        d.specialized_payload::jsonb AS sp,
                        cmp.is_commercial_approved,
                        cmp.approved_at_utc,
                        EXISTS (
                            SELECT 1
                            FROM user_management.verification_requests vr
                            WHERE vr.user_profile_id = d.user_profile_id
                              AND vr.draft_subject_type = 'CompanyMerchantCommercial'
                              AND vr.request_status = 'Submitted'
                        ) AS has_submitted_commercial_req,
                        EXISTS (
                            SELECT 1
                            FROM user_management.verification_requests vr
                            WHERE vr.user_profile_id = d.user_profile_id
                              AND vr.draft_subject_type = 'CompanyMerchantCommercial'
                              AND vr.request_status IN ('Rejected', 'ActionRequired')
                              AND (cmp.approved_at_utc IS NULL OR GREATEST(vr.created_at_utc, COALESCE(vr.decided_at_utc, vr.created_at_utc)) > cmp.approved_at_utc)
                        ) AS has_newer_reopen_or_rejected_req,
                        (
                            d.specialized_payload IS NOT NULL
                            AND jsonb_typeof(d.specialized_payload::jsonb) = 'object'
                            AND (
                                (d.specialized_payload::jsonb ? 'CompanyLegalName') OR (d.specialized_payload::jsonb ? 'companyLegalName')
                                OR (d.specialized_payload::jsonb ? 'CommercialRegistrationNumber') OR (d.specialized_payload::jsonb ? 'commercialRegistrationNumber')
                            )
                        ) AS has_commercial_keys
                    FROM user_management.user_profile_drafts d
                    INNER JOIN user_management.user_profiles up ON up.id = d.user_profile_id
                    LEFT JOIN user_management.company_merchant_profiles cmp ON cmp.user_profile_id = d.user_profile_id
                    WHERE up.account_type = 'CompanyMerchant'
                      AND d.commercial_payload IS NULL
                )
                UPDATE user_management.user_profile_drafts d
                SET commercial_payload = CASE
                        WHEN cr.has_commercial_keys THEN
                            jsonb_strip_nulls(jsonb_build_object(
                                'CompanyLegalName', COALESCE(cr.sp->'CompanyLegalName', cr.sp->'companyLegalName'),
                                'TradeName', COALESCE(cr.sp->'TradeName', cr.sp->'tradeName'),
                                'LegalForm', COALESCE(cr.sp->'LegalForm', cr.sp->'legalForm'),
                                'CommercialRegistrationNumber', COALESCE(cr.sp->'CommercialRegistrationNumber', cr.sp->'commercialRegistrationNumber'),
                                'TaxNumber', COALESCE(cr.sp->'TaxNumber', cr.sp->'taxNumber'),
                                'IssuingOffice', COALESCE(cr.sp->'IssuingOffice', cr.sp->'issuingOffice'),
                                'RegistrationDate', COALESCE(cr.sp->'RegistrationDate', cr.sp->'registrationDate'),
                                'RenewalOrExpiryDate', COALESCE(cr.sp->'RenewalOrExpiryDate', cr.sp->'renewalOrExpiryDate'),
                                'Governorate', COALESCE(cr.sp->'Governorate', cr.sp->'governorate'),
                                'RegisteredAddress', COALESCE(cr.sp->'RegisteredAddress', cr.sp->'registeredAddress'),
                                'OfficialEmail', COALESCE(cr.sp->'OfficialEmail', cr.sp->'officialEmail'),
                                'OfficialPhone', COALESCE(cr.sp->'OfficialPhone', cr.sp->'officialPhone'),
                                'Representative', jsonb_strip_nulls(jsonb_build_object(
                                    'RepresentativeCapacity', COALESCE(cr.sp->'Representative'->'RepresentativeCapacity', cr.sp->'representative'->'representativeCapacity'),
                                    'AuthorizationExpiryDate', COALESCE(cr.sp->'Representative'->'AuthorizationExpiryDate', cr.sp->'representative'->'authorizationExpiryDate')
                                ))
                            ))::text::jsonb
                        ELSE NULL
                    END,
                    commercial_draft_status = CASE
                        WHEN cr.has_submitted_commercial_req THEN 'Submitted'
                        WHEN cr.has_newer_reopen_or_rejected_req THEN 'Draft'
                        WHEN COALESCE(cr.is_commercial_approved, FALSE) = FALSE AND cr.has_commercial_keys THEN 'Draft'
                        WHEN COALESCE(cr.is_commercial_approved, FALSE) = TRUE THEN 'Approved'
                        ELSE 'NotStarted'
                    END,
                    commercial_edit_version = CASE
                        WHEN cr.has_commercial_keys THEN GREATEST(1, cr.edit_version)
                        ELSE 1
                    END
                FROM company_rows cr
                WHERE d.id = cr.draft_id;
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                CREATE TABLE IF NOT EXISTS user_management._backup_phase_c2_commercial_drafts (
                    user_profile_id uuid PRIMARY KEY,
                    commercial_payload jsonb NULL,
                    commercial_draft_status character varying(50) NULL,
                    commercial_edit_version integer NOT NULL,
                    commercial_last_activity_at_utc timestamp with time zone NULL,
                    commercial_updated_at_utc timestamp with time zone NULL,
                    archived_at_utc timestamp with time zone NOT NULL
                );

                INSERT INTO user_management._backup_phase_c2_commercial_drafts (
                    user_profile_id,
                    commercial_payload,
                    commercial_draft_status,
                    commercial_edit_version,
                    commercial_last_activity_at_utc,
                    commercial_updated_at_utc,
                    archived_at_utc
                )
                SELECT
                    d.user_profile_id,
                    d.commercial_payload,
                    d.commercial_draft_status,
                    d.commercial_edit_version,
                    d.commercial_last_activity_at_utc,
                    d.commercial_updated_at_utc,
                    NOW()
                FROM user_management.user_profile_drafts d
                WHERE d.commercial_payload IS NOT NULL
                ON CONFLICT (user_profile_id) DO UPDATE
                SET commercial_payload = EXCLUDED.commercial_payload,
                    commercial_draft_status = EXCLUDED.commercial_draft_status,
                    commercial_edit_version = EXCLUDED.commercial_edit_version,
                    commercial_last_activity_at_utc = EXCLUDED.commercial_last_activity_at_utc,
                    commercial_updated_at_utc = EXCLUDED.commercial_updated_at_utc,
                    archived_at_utc = EXCLUDED.archived_at_utc
                WHERE COALESCE(EXCLUDED.commercial_updated_at_utc, '-infinity'::timestamptz) > COALESCE(user_management._backup_phase_c2_commercial_drafts.commercial_updated_at_utc, '-infinity'::timestamptz)
                   OR (
                       EXCLUDED.commercial_updated_at_utc IS NOT DISTINCT FROM user_management._backup_phase_c2_commercial_drafts.commercial_updated_at_utc
                       AND EXCLUDED.commercial_edit_version > user_management._backup_phase_c2_commercial_drafts.commercial_edit_version
                   );
            ");

            migrationBuilder.DropTable(
                name: "company_legal_form_catalog",
                schema: "user_management");

            migrationBuilder.DropColumn(
                name: "commercial_draft_status",
                schema: "user_management",
                table: "user_profile_drafts");

            migrationBuilder.DropColumn(
                name: "commercial_edit_version",
                schema: "user_management",
                table: "user_profile_drafts");

            migrationBuilder.DropColumn(
                name: "commercial_last_activity_at_utc",
                schema: "user_management",
                table: "user_profile_drafts");

            migrationBuilder.DropColumn(
                name: "commercial_payload",
                schema: "user_management",
                table: "user_profile_drafts");

            migrationBuilder.DropColumn(
                name: "commercial_updated_at_utc",
                schema: "user_management",
                table: "user_profile_drafts");

            migrationBuilder.DropColumn(
                name: "company_purpose",
                schema: "user_management",
                table: "company_merchant_profiles");

            migrationBuilder.DropColumn(
                name: "district",
                schema: "user_management",
                table: "company_merchant_profiles");

            migrationBuilder.DropColumn(
                name: "legal_form_code",
                schema: "user_management",
                table: "company_merchant_profiles");

            migrationBuilder.DropColumn(
                name: "other_legal_form_name",
                schema: "user_management",
                table: "company_merchant_profiles");

            migrationBuilder.DropColumn(
                name: "registered_activities_text",
                schema: "user_management",
                table: "company_merchant_profiles");

            migrationBuilder.DropColumn(
                name: "registered_capital",
                schema: "user_management",
                table: "company_merchant_profiles");

            migrationBuilder.DropColumn(
                name: "approved_identity_snapshot_id",
                schema: "user_management",
                table: "authorized_representatives");

            migrationBuilder.DropColumn(
                name: "approved_identity_version",
                schema: "user_management",
                table: "authorized_representatives");

            migrationBuilder.DropColumn(
                name: "document_number",
                schema: "user_management",
                table: "authorized_representatives");

            migrationBuilder.DropColumn(
                name: "issue_date",
                schema: "user_management",
                table: "authorized_representatives");

            migrationBuilder.DropColumn(
                name: "issuing_authority",
                schema: "user_management",
                table: "authorized_representatives");

            migrationBuilder.DropColumn(
                name: "representation_basis",
                schema: "user_management",
                table: "authorized_representatives");

            migrationBuilder.DropColumn(
                name: "representative_status",
                schema: "user_management",
                table: "authorized_representatives");

            migrationBuilder.DropColumn(
                name: "scope_of_powers",
                schema: "user_management",
                table: "authorized_representatives");

            migrationBuilder.DropColumn(
                name: "suspended_at_utc",
                schema: "user_management",
                table: "authorized_representatives");

            migrationBuilder.DropColumn(
                name: "suspended_by_admin_id",
                schema: "user_management",
                table: "authorized_representatives");

            migrationBuilder.DropColumn(
                name: "suspension_reason",
                schema: "user_management",
                table: "authorized_representatives");

            migrationBuilder.DropColumn(
                name: "validity_start_date",
                schema: "user_management",
                table: "authorized_representatives");
        }
    }
}
