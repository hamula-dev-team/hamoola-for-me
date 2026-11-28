using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PhaseETransportCompanyVerificationSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "account_verification_status",
                schema: "user_management",
                table: "transport_company_profiles",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<string>(
                name: "company_name_ar",
                schema: "user_management",
                table: "transport_company_profiles",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "company_name_en",
                schema: "user_management",
                table: "transport_company_profiles",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "foundation_document_id",
                schema: "user_management",
                table: "transport_company_profiles",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "is_foundation_approved",
                schema: "user_management",
                table: "transport_company_profiles",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<Guid>(
                name: "legal_form_id",
                schema: "user_management",
                table: "transport_company_profiles",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<int[]>(
                name: "selected_activity_kinds",
                schema: "user_management",
                table: "transport_company_profiles",
                type: "integer[]",
                nullable: false,
                defaultValue: new int[0]);

            migrationBuilder.AddColumn<uint>(
                name: "xmin",
                schema: "user_management",
                table: "transport_company_profiles",
                type: "xid",
                rowVersion: true,
                nullable: false,
                defaultValue: 0u);

            migrationBuilder.CreateTable(
                name: "verification_documents",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    storage_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    original_file_name = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    content_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    file_size_bytes = table.Column<long>(type: "bigint", nullable: false),
                    sha256_checksum = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_verification_documents", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "transport_company_foundation_drafts",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    transport_company_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    cycle_number = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    edit_version = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    draft_status = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    company_name_ar = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    company_name_en = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    legal_form_id = table.Column<Guid>(type: "uuid", nullable: true),
                    commercial_registration_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    commercial_registration_expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    tax_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    commercial_registration_document_id = table.Column<Guid>(type: "uuid", nullable: true),
                    rejection_reason = table.Column<string>(type: "text", nullable: true),
                    action_required_notes = table.Column<string>(type: "text", nullable: true),
                    submitted_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    reviewed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    reviewed_by_admin_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transport_company_foundation_drafts", x => x.id);
                    table.CheckConstraint("chk_company_foundation_draft_validity_consistency", "(draft_status IN (1, 3)) OR (draft_status IN (2, 4, 5) AND company_name_ar IS NOT NULL AND BTRIM(company_name_ar) <> '' AND legal_form_id IS NOT NULL AND commercial_registration_number IS NOT NULL AND BTRIM(commercial_registration_number) <> '' AND commercial_registration_expiry_date IS NOT NULL AND tax_number IS NOT NULL AND BTRIM(tax_number) <> '' AND commercial_registration_document_id IS NOT NULL)");
                    table.ForeignKey(
                        name: "FK_transport_company_foundation_drafts_company_legal_form_cata~",
                        column: x => x.legal_form_id,
                        principalSchema: "user_management",
                        principalTable: "company_legal_form_catalog",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_transport_company_foundation_drafts_transport_company_profi~",
                        column: x => x.transport_company_profile_id,
                        principalSchema: "user_management",
                        principalTable: "transport_company_profiles",
                        principalColumn: "user_profile_id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_transport_company_foundation_drafts_verification_documents_~",
                        column: x => x.commercial_registration_document_id,
                        principalSchema: "user_management",
                        principalTable: "verification_documents",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "transport_company_license_drafts",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    transport_company_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    activity_kind = table.Column<int>(type: "integer", nullable: false),
                    cycle_number = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    edit_version = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    draft_status = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    effective_from = table.Column<DateOnly>(type: "date", nullable: true),
                    effective_to = table.Column<DateOnly>(type: "date", nullable: true),
                    is_indefinite = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    official_document_expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    transport_license_number = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    geographic_scope_type = table.Column<int>(type: "integer", nullable: true),
                    authorized_governorates = table.Column<string[]>(type: "text[]", nullable: true),
                    transport_license_document_id = table.Column<Guid>(type: "uuid", nullable: true),
                    rejection_reason = table.Column<string>(type: "text", nullable: true),
                    action_required_notes = table.Column<string>(type: "text", nullable: true),
                    submitted_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    reviewed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    reviewed_by_admin_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transport_company_license_drafts", x => x.id);
                    table.CheckConstraint("chk_company_license_draft_validity_consistency", "(draft_status IN (1, 3)) OR (draft_status IN (2, 4, 5) AND transport_license_number IS NOT NULL AND BTRIM(transport_license_number) <> '' AND effective_from IS NOT NULL AND transport_license_document_id IS NOT NULL AND ((is_indefinite = true AND effective_to IS NULL) OR (is_indefinite = false AND effective_to IS NOT NULL AND effective_to >= effective_from)))");
                    table.ForeignKey(
                        name: "FK_transport_company_license_drafts_transport_company_profiles~",
                        column: x => x.transport_company_profile_id,
                        principalSchema: "user_management",
                        principalTable: "transport_company_profiles",
                        principalColumn: "user_profile_id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_transport_company_license_drafts_verification_documents_tra~",
                        column: x => x.transport_license_document_id,
                        principalSchema: "user_management",
                        principalTable: "verification_documents",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "transport_company_license_draft_documents",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    license_draft_id = table.Column<Guid>(type: "uuid", nullable: false),
                    document_id = table.Column<Guid>(type: "uuid", nullable: false),
                    document_role = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    superseded_document_id = table.Column<Guid>(type: "uuid", nullable: true),
                    replacement_reason = table.Column<string>(type: "text", nullable: true),
                    is_current_certificate = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    uploaded_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transport_company_license_draft_documents", x => x.id);
                    table.ForeignKey(
                        name: "FK_transport_company_license_draft_documents_transport_company~",
                        column: x => x.license_draft_id,
                        principalSchema: "user_management",
                        principalTable: "transport_company_license_drafts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_transport_company_license_draft_documents_verification_docu~",
                        column: x => x.document_id,
                        principalSchema: "user_management",
                        principalTable: "verification_documents",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_transport_company_license_draft_documents_verification_doc~1",
                        column: x => x.superseded_document_id,
                        principalSchema: "user_management",
                        principalTable: "verification_documents",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "transport_company_license_version_documents",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    license_version_id = table.Column<Guid>(type: "uuid", nullable: false),
                    document_id = table.Column<Guid>(type: "uuid", nullable: false),
                    document_role = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    frozen_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transport_company_license_version_documents", x => x.id);
                    table.ForeignKey(
                        name: "FK_transport_company_license_version_documents_verification_do~",
                        column: x => x.document_id,
                        principalSchema: "user_management",
                        principalTable: "verification_documents",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "transport_company_license_versions",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    transport_company_license_id = table.Column<Guid>(type: "uuid", nullable: false),
                    transport_company_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    activity_kind = table.Column<int>(type: "integer", nullable: false),
                    is_current = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    version_number = table.Column<int>(type: "integer", nullable: false),
                    effective_from = table.Column<DateOnly>(type: "date", nullable: false),
                    effective_to = table.Column<DateOnly>(type: "date", nullable: true),
                    is_indefinite = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    official_document_expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    transport_license_number = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    geographic_scope_type = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    authorized_governorates = table.Column<string[]>(type: "text[]", nullable: false),
                    approved_license_document_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transport_company_license_versions", x => x.id);
                    table.CheckConstraint("chk_company_license_version_validity_consistency", "(is_indefinite = true AND effective_to IS NULL) OR (is_indefinite = false AND effective_to IS NOT NULL AND effective_to >= effective_from)");
                    table.ForeignKey(
                        name: "FK_transport_company_license_versions_transport_company_profil~",
                        column: x => x.transport_company_profile_id,
                        principalSchema: "user_management",
                        principalTable: "transport_company_profiles",
                        principalColumn: "user_profile_id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_transport_company_license_versions_verification_documents_a~",
                        column: x => x.approved_license_document_id,
                        principalSchema: "user_management",
                        principalTable: "verification_documents",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "transport_company_licenses",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    transport_company_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    activity_kind = table.Column<int>(type: "integer", nullable: false),
                    authorization_status = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    is_current = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    active_effective_version_id = table.Column<Guid>(type: "uuid", nullable: true),
                    latest_approved_version_id = table.Column<Guid>(type: "uuid", nullable: true),
                    suspended_reason = table.Column<string>(type: "text", nullable: true),
                    revoked_reason = table.Column<string>(type: "text", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transport_company_licenses", x => x.id);
                    table.ForeignKey(
                        name: "FK_transport_company_licenses_transport_company_license_versio~",
                        column: x => x.active_effective_version_id,
                        principalSchema: "user_management",
                        principalTable: "transport_company_license_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_transport_company_licenses_transport_company_license_versi~1",
                        column: x => x.latest_approved_version_id,
                        principalSchema: "user_management",
                        principalTable: "transport_company_license_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_transport_company_licenses_transport_company_profiles_trans~",
                        column: x => x.transport_company_profile_id,
                        principalSchema: "user_management",
                        principalTable: "transport_company_profiles",
                        principalColumn: "user_profile_id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_transport_company_profiles_foundation_document_id",
                schema: "user_management",
                table: "transport_company_profiles",
                column: "foundation_document_id");

            migrationBuilder.CreateIndex(
                name: "IX_transport_company_profiles_legal_form_id",
                schema: "user_management",
                table: "transport_company_profiles",
                column: "legal_form_id");

            migrationBuilder.CreateIndex(
                name: "ix_company_foundation_drafts_status",
                schema: "user_management",
                table: "transport_company_foundation_drafts",
                column: "draft_status");

            migrationBuilder.CreateIndex(
                name: "IX_transport_company_foundation_drafts_commercial_registration~",
                schema: "user_management",
                table: "transport_company_foundation_drafts",
                column: "commercial_registration_document_id");

            migrationBuilder.CreateIndex(
                name: "IX_transport_company_foundation_drafts_legal_form_id",
                schema: "user_management",
                table: "transport_company_foundation_drafts",
                column: "legal_form_id");

            migrationBuilder.CreateIndex(
                name: "uq_single_open_company_foundation_draft",
                schema: "user_management",
                table: "transport_company_foundation_drafts",
                column: "transport_company_profile_id",
                unique: true,
                filter: "draft_status IN (1, 2, 3)");

            migrationBuilder.CreateIndex(
                name: "IX_transport_company_license_draft_documents_document_id",
                schema: "user_management",
                table: "transport_company_license_draft_documents",
                column: "document_id");

            migrationBuilder.CreateIndex(
                name: "IX_transport_company_license_draft_documents_superseded_docume~",
                schema: "user_management",
                table: "transport_company_license_draft_documents",
                column: "superseded_document_id");

            migrationBuilder.CreateIndex(
                name: "uq_single_current_primary_certificate_per_draft",
                schema: "user_management",
                table: "transport_company_license_draft_documents",
                column: "license_draft_id",
                unique: true,
                filter: "document_role = 1 AND is_current_certificate = true");

            migrationBuilder.CreateIndex(
                name: "ix_company_license_drafts_status",
                schema: "user_management",
                table: "transport_company_license_drafts",
                column: "draft_status");

            migrationBuilder.CreateIndex(
                name: "IX_transport_company_license_drafts_transport_license_document~",
                schema: "user_management",
                table: "transport_company_license_drafts",
                column: "transport_license_document_id");

            migrationBuilder.CreateIndex(
                name: "uq_single_open_company_license_draft",
                schema: "user_management",
                table: "transport_company_license_drafts",
                columns: new[] { "transport_company_profile_id", "activity_kind" },
                unique: true,
                filter: "draft_status IN (1, 2, 3)");

            migrationBuilder.CreateIndex(
                name: "IX_transport_company_license_version_documents_document_id",
                schema: "user_management",
                table: "transport_company_license_version_documents",
                column: "document_id");

            migrationBuilder.CreateIndex(
                name: "uq_company_license_version_document",
                schema: "user_management",
                table: "transport_company_license_version_documents",
                columns: new[] { "license_version_id", "document_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_company_license_versions_license_version",
                schema: "user_management",
                table: "transport_company_license_versions",
                columns: new[] { "transport_company_license_id", "version_number" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_transport_company_license_versions_approved_license_documen~",
                schema: "user_management",
                table: "transport_company_license_versions",
                column: "approved_license_document_id");

            migrationBuilder.CreateIndex(
                name: "IX_transport_company_license_versions_transport_company_profil~",
                schema: "user_management",
                table: "transport_company_license_versions",
                column: "transport_company_profile_id");

            migrationBuilder.CreateIndex(
                name: "IX_transport_company_licenses_active_effective_version_id",
                schema: "user_management",
                table: "transport_company_licenses",
                column: "active_effective_version_id");

            migrationBuilder.CreateIndex(
                name: "IX_transport_company_licenses_latest_approved_version_id",
                schema: "user_management",
                table: "transport_company_licenses",
                column: "latest_approved_version_id");

            migrationBuilder.CreateIndex(
                name: "ix_transport_company_licenses_status",
                schema: "user_management",
                table: "transport_company_licenses",
                column: "authorization_status");

            migrationBuilder.CreateIndex(
                name: "uq_single_current_activity_license",
                schema: "user_management",
                table: "transport_company_licenses",
                columns: new[] { "transport_company_profile_id", "activity_kind" },
                unique: true,
                filter: "is_current = true");

            migrationBuilder.CreateIndex(
                name: "ix_verification_documents_owner_user_id",
                schema: "user_management",
                table: "verification_documents",
                column: "owner_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_verification_documents_sha256",
                schema: "user_management",
                table: "verification_documents",
                column: "sha256_checksum");

            migrationBuilder.AddForeignKey(
                name: "FK_transport_company_profiles_company_legal_form_catalog_legal~",
                schema: "user_management",
                table: "transport_company_profiles",
                column: "legal_form_id",
                principalSchema: "user_management",
                principalTable: "company_legal_form_catalog",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_transport_company_profiles_verification_documents_foundatio~",
                schema: "user_management",
                table: "transport_company_profiles",
                column: "foundation_document_id",
                principalSchema: "user_management",
                principalTable: "verification_documents",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_transport_company_license_version_documents_transport_compa~",
                schema: "user_management",
                table: "transport_company_license_version_documents",
                column: "license_version_id",
                principalSchema: "user_management",
                principalTable: "transport_company_license_versions",
                principalColumn: "id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_transport_company_license_versions_transport_company_licens~",
                schema: "user_management",
                table: "transport_company_license_versions",
                column: "transport_company_license_id",
                principalSchema: "user_management",
                principalTable: "transport_company_licenses",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            // 1. Ensure btree_gist extension exists for GiST exclusion constraint on scalar + daterange
            migrationBuilder.Sql("CREATE EXTENSION IF NOT EXISTS btree_gist;");

            // 2. Exclusion constraint preventing overlapping approved versions for the same company license
            migrationBuilder.Sql(@"
                ALTER TABLE user_management.transport_company_license_versions
                ADD CONSTRAINT uq_no_overlapping_company_activity_effective_versions
                EXCLUDE USING gist (
                    transport_company_profile_id WITH =,
                    activity_kind WITH =,
                    daterange(effective_from, COALESCE(effective_to, 'infinity'::date), '[]') WITH &&
                ) WHERE (is_current = true);
            ");

            // 3. Immutability function preventing mutation/deletion of FinalRejected (status = 5) drafts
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

            // 4. Immutability triggers on foundation drafts and license drafts
            migrationBuilder.Sql(@"
                DROP TRIGGER IF EXISTS trg_company_license_draft_immutability ON user_management.transport_company_license_drafts;
                CREATE TRIGGER trg_company_license_draft_immutability
                BEFORE UPDATE OR DELETE ON user_management.transport_company_license_drafts
                FOR EACH ROW
                EXECUTE FUNCTION user_management.trg_prevent_terminal_draft_mutation();
            ");

            migrationBuilder.Sql(@"
                DROP TRIGGER IF EXISTS trg_company_foundation_draft_immutability ON user_management.transport_company_foundation_drafts;
                CREATE TRIGGER trg_company_foundation_draft_immutability
                BEFORE UPDATE OR DELETE ON user_management.transport_company_foundation_drafts
                FOR EACH ROW
                EXECUTE FUNCTION user_management.trg_prevent_terminal_draft_mutation();
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP TRIGGER IF EXISTS trg_company_foundation_draft_immutability ON user_management.transport_company_foundation_drafts;");
            migrationBuilder.Sql("DROP TRIGGER IF EXISTS trg_company_license_draft_immutability ON user_management.transport_company_license_drafts;");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS user_management.trg_prevent_terminal_draft_mutation();");
            migrationBuilder.Sql(@"
                ALTER TABLE user_management.transport_company_license_versions
                DROP CONSTRAINT IF EXISTS uq_no_overlapping_company_activity_effective_versions;
            ");
            migrationBuilder.DropForeignKey(
                name: "FK_transport_company_profiles_company_legal_form_catalog_legal~",
                schema: "user_management",
                table: "transport_company_profiles");

            migrationBuilder.DropForeignKey(
                name: "FK_transport_company_profiles_verification_documents_foundatio~",
                schema: "user_management",
                table: "transport_company_profiles");

            migrationBuilder.DropForeignKey(
                name: "FK_transport_company_license_versions_verification_documents_a~",
                schema: "user_management",
                table: "transport_company_license_versions");

            migrationBuilder.DropForeignKey(
                name: "FK_transport_company_licenses_transport_company_license_versio~",
                schema: "user_management",
                table: "transport_company_licenses");

            migrationBuilder.DropForeignKey(
                name: "FK_transport_company_licenses_transport_company_license_versi~1",
                schema: "user_management",
                table: "transport_company_licenses");

            migrationBuilder.DropTable(
                name: "transport_company_foundation_drafts",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "transport_company_license_draft_documents",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "transport_company_license_version_documents",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "transport_company_license_drafts",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "verification_documents",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "transport_company_license_versions",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "transport_company_licenses",
                schema: "user_management");

            migrationBuilder.DropIndex(
                name: "IX_transport_company_profiles_foundation_document_id",
                schema: "user_management",
                table: "transport_company_profiles");

            migrationBuilder.DropIndex(
                name: "IX_transport_company_profiles_legal_form_id",
                schema: "user_management",
                table: "transport_company_profiles");

            migrationBuilder.DropColumn(
                name: "account_verification_status",
                schema: "user_management",
                table: "transport_company_profiles");

            migrationBuilder.DropColumn(
                name: "company_name_ar",
                schema: "user_management",
                table: "transport_company_profiles");

            migrationBuilder.DropColumn(
                name: "company_name_en",
                schema: "user_management",
                table: "transport_company_profiles");

            migrationBuilder.DropColumn(
                name: "foundation_document_id",
                schema: "user_management",
                table: "transport_company_profiles");

            migrationBuilder.DropColumn(
                name: "is_foundation_approved",
                schema: "user_management",
                table: "transport_company_profiles");

            migrationBuilder.DropColumn(
                name: "legal_form_id",
                schema: "user_management",
                table: "transport_company_profiles");

            migrationBuilder.DropColumn(
                name: "selected_activity_kinds",
                schema: "user_management",
                table: "transport_company_profiles");

            migrationBuilder.DropColumn(
                name: "xmin",
                schema: "user_management",
                table: "transport_company_profiles");
        }
    }
}
