using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PhaseE2LegacyRecordAndValidityConstraints : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "chk_company_license_version_validity_consistency",
                schema: "user_management",
                table: "transport_company_license_versions");

            migrationBuilder.DropCheckConstraint(
                name: "chk_company_license_draft_validity_consistency",
                schema: "user_management",
                table: "transport_company_license_drafts");

            migrationBuilder.AddColumn<bool>(
                name: "is_legacy_record",
                schema: "user_management",
                table: "transport_company_license_versions",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            // Mark ONLY pre-existing qualifying historical rows (definite licenses lacking official_document_expiry_date)
            // without fabricating any legal expiry dates.
            migrationBuilder.Sql(@"
                UPDATE user_management.transport_company_license_versions
                SET is_legacy_record = true
                WHERE is_indefinite = false
                  AND official_document_expiry_date IS NULL;
            ");

            migrationBuilder.AddCheckConstraint(
                name: "chk_company_license_version_legacy_guard",
                schema: "user_management",
                table: "transport_company_license_versions",
                sql: "is_legacy_record = false OR (is_indefinite = false AND official_document_expiry_date IS NULL)");

            migrationBuilder.AddCheckConstraint(
                name: "chk_company_license_version_validity_consistency",
                schema: "user_management",
                table: "transport_company_license_versions",
                sql: "effective_from IS NOT NULL AND ((is_indefinite = false AND effective_to IS NOT NULL AND effective_to >= effective_from AND (is_legacy_record = true OR (official_document_expiry_date IS NOT NULL AND effective_to <= official_document_expiry_date))) OR (is_indefinite = true AND is_legacy_record = false AND effective_to IS NULL AND official_document_expiry_date IS NULL))");

            migrationBuilder.AddCheckConstraint(
                name: "chk_company_license_draft_validity_consistency",
                schema: "user_management",
                table: "transport_company_license_drafts",
                sql: "(draft_status IN (1, 3)) OR (draft_status IN (2, 4, 5) AND transport_license_number IS NOT NULL AND BTRIM(transport_license_number) <> '' AND effective_from IS NOT NULL AND transport_license_document_id IS NOT NULL AND ((is_indefinite = false AND effective_to IS NOT NULL AND official_document_expiry_date IS NOT NULL AND effective_from <= effective_to AND effective_to <= official_document_expiry_date) OR (is_indefinite = true AND effective_to IS NULL AND official_document_expiry_date IS NULL)))");

            // Enforce PostgreSQL trigger protection preventing any new record from inserting is_legacy_record = true
            // or converting a modern record (false) to true, while allowing updates to existing legacy records (true).
            migrationBuilder.Sql(@"
                CREATE OR REPLACE FUNCTION user_management.trg_prevent_new_legacy_license_version()
                RETURNS TRIGGER AS $$
                BEGIN
                    IF (TG_OP = 'INSERT') THEN
                        IF (NEW.is_legacy_record = true) THEN
                            RAISE EXCEPTION 'LegacyRecordViolation: New transport_company_license_versions rows cannot be inserted with is_legacy_record = true (id: %).',
                                NEW.id
                            USING ERRCODE = '23514';
                        END IF;
                        RETURN NEW;
                    ELSIF (TG_OP = 'UPDATE') THEN
                        IF (OLD.is_legacy_record = false AND NEW.is_legacy_record = true) THEN
                            RAISE EXCEPTION 'LegacyRecordViolation: Modern transport_company_license_versions row (id: %) cannot be converted to is_legacy_record = true.',
                                NEW.id
                            USING ERRCODE = '23514';
                        END IF;
                        IF (OLD.is_legacy_record = true AND NEW.is_legacy_record = false) THEN
                            RAISE EXCEPTION 'LegacyRecordViolation: Historical transport_company_license_versions row (id: %) cannot be promoted to non-legacy operational status.',
                                NEW.id
                            USING ERRCODE = '23514';
                        END IF;
                        RETURN NEW;
                    END IF;
                    RETURN NULL;
                END;
                $$ LANGUAGE plpgsql;

                DROP TRIGGER IF EXISTS trg_company_license_version_legacy_guard
                    ON user_management.transport_company_license_versions;

                CREATE TRIGGER trg_company_license_version_legacy_guard
                    BEFORE INSERT OR UPDATE ON user_management.transport_company_license_versions
                    FOR EACH ROW
                    EXECUTE FUNCTION user_management.trg_prevent_new_legacy_license_version();
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                DROP TRIGGER IF EXISTS trg_company_license_version_legacy_guard
                    ON user_management.transport_company_license_versions;
                DROP FUNCTION IF EXISTS user_management.trg_prevent_new_legacy_license_version();
            ");

            migrationBuilder.DropCheckConstraint(
                name: "chk_company_license_version_legacy_guard",
                schema: "user_management",
                table: "transport_company_license_versions");

            migrationBuilder.DropCheckConstraint(
                name: "chk_company_license_version_validity_consistency",
                schema: "user_management",
                table: "transport_company_license_versions");

            migrationBuilder.DropCheckConstraint(
                name: "chk_company_license_draft_validity_consistency",
                schema: "user_management",
                table: "transport_company_license_drafts");

            migrationBuilder.DropColumn(
                name: "is_legacy_record",
                schema: "user_management",
                table: "transport_company_license_versions");

            migrationBuilder.AddCheckConstraint(
                name: "chk_company_license_version_validity_consistency",
                schema: "user_management",
                table: "transport_company_license_versions",
                sql: "(is_indefinite = true AND effective_to IS NULL) OR (is_indefinite = false AND effective_to IS NOT NULL AND effective_to >= effective_from)");

            migrationBuilder.AddCheckConstraint(
                name: "chk_company_license_draft_validity_consistency",
                schema: "user_management",
                table: "transport_company_license_drafts",
                sql: "(draft_status IN (1, 3)) OR (draft_status IN (2, 4, 5) AND transport_license_number IS NOT NULL AND BTRIM(transport_license_number) <> '' AND effective_from IS NOT NULL AND transport_license_document_id IS NOT NULL AND ((is_indefinite = true AND effective_to IS NULL) OR (is_indefinite = false AND effective_to IS NOT NULL AND effective_to >= effective_from)))");
        }
    }
}
