using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Administration.Migrations
{
    /// <inheritdoc />
    public partial class AddAdministrationSchemaAndVerificationEntities : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "administration");

            migrationBuilder.CreateTable(
                name: "admin_audit_logs",
                schema: "administration",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    performed_by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    performed_by_role = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    action = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    target_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    target_id = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    details = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    metadata_json = table.Column<string>(type: "text", nullable: true),
                    ip_address = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    severity = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    timestamp_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_admin_audit_logs", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "system_settings",
                schema: "administration",
                columns: table => new
                {
                    key = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    value = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_by_user_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_system_settings", x => x.key);
                });

            migrationBuilder.CreateTable(
                name: "verification_cases",
                schema: "administration",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    verification_request_id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    snapshot_id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    submission_number = table.Column<int>(type: "integer", nullable: false),
                    full_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    phone_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    active_claim_id = table.Column<Guid>(type: "uuid", nullable: true),
                    submitted_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    completed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    last_reopened_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    reopen_count = table.Column<int>(type: "integer", nullable: false),
                    concurrency_version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_verification_cases", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "admin_override_operations",
                schema: "administration",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    case_id = table.Column<Guid>(type: "uuid", nullable: false),
                    super_admin_id = table.Column<Guid>(type: "uuid", nullable: false),
                    super_admin_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    operation_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    justification = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    details_payload = table.Column<string>(type: "text", nullable: true),
                    executed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_admin_override_operations", x => x.id);
                    table.ForeignKey(
                        name: "FK_admin_override_operations_verification_cases_case_id",
                        column: x => x.case_id,
                        principalSchema: "administration",
                        principalTable: "verification_cases",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "document_audit_records",
                schema: "administration",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    case_id = table.Column<Guid>(type: "uuid", nullable: false),
                    document_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reviewer_id = table.Column<Guid>(type: "uuid", nullable: false),
                    status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    reason_code = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    reviewer_notes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    audited_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_document_audit_records", x => x.id);
                    table.ForeignKey(
                        name: "FK_document_audit_records_verification_cases_case_id",
                        column: x => x.case_id,
                        principalSchema: "administration",
                        principalTable: "verification_cases",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "verification_claims",
                schema: "administration",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    case_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reviewer_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reviewer_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    claimed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    released_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    extension_count = table.Column<int>(type: "integer", nullable: false),
                    release_reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    concurrency_version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_verification_claims", x => x.id);
                    table.ForeignKey(
                        name: "FK_verification_claims_verification_cases_case_id",
                        column: x => x.case_id,
                        principalSchema: "administration",
                        principalTable: "verification_cases",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "verification_decisions",
                schema: "administration",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    case_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reviewer_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reviewer_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    decision_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    processing_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    review_notes = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    decided_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    completed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    retry_count = table.Column<int>(type: "integer", nullable: false),
                    last_failure_error = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    next_retry_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    is_exhausted = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_verification_decisions", x => x.id);
                    table.ForeignKey(
                        name: "FK_verification_decisions_verification_cases_case_id",
                        column: x => x.case_id,
                        principalSchema: "administration",
                        principalTable: "verification_cases",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "rejection_reason_items",
                schema: "administration",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    decision_id = table.Column<Guid>(type: "uuid", nullable: false),
                    target_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    target_identifier = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    reason_code = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    description = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    requires_replacement = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_rejection_reason_items", x => x.id);
                    table.ForeignKey(
                        name: "FK_rejection_reason_items_verification_decisions_decision_id",
                        column: x => x.decision_id,
                        principalSchema: "administration",
                        principalTable: "verification_decisions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_admin_audit_logs_action",
                schema: "administration",
                table: "admin_audit_logs",
                column: "action");

            migrationBuilder.CreateIndex(
                name: "ix_admin_audit_logs_performed_by_user_id",
                schema: "administration",
                table: "admin_audit_logs",
                column: "performed_by_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_admin_audit_logs_timestamp_utc",
                schema: "administration",
                table: "admin_audit_logs",
                column: "timestamp_utc");

            migrationBuilder.CreateIndex(
                name: "ix_admin_override_operations_case_id",
                schema: "administration",
                table: "admin_override_operations",
                column: "case_id");

            migrationBuilder.CreateIndex(
                name: "ix_admin_override_operations_super_admin_id",
                schema: "administration",
                table: "admin_override_operations",
                column: "super_admin_id");

            migrationBuilder.CreateIndex(
                name: "ix_document_audit_records_case_id",
                schema: "administration",
                table: "document_audit_records",
                column: "case_id");

            migrationBuilder.CreateIndex(
                name: "ix_document_audit_records_case_id_document_id",
                schema: "administration",
                table: "document_audit_records",
                columns: new[] { "case_id", "document_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_document_audit_records_document_id",
                schema: "administration",
                table: "document_audit_records",
                column: "document_id");

            migrationBuilder.CreateIndex(
                name: "ix_document_audit_records_reviewer_id",
                schema: "administration",
                table: "document_audit_records",
                column: "reviewer_id");

            migrationBuilder.CreateIndex(
                name: "ix_rejection_reason_items_decision_id",
                schema: "administration",
                table: "rejection_reason_items",
                column: "decision_id");

            migrationBuilder.CreateIndex(
                name: "ix_verification_cases_account_type",
                schema: "administration",
                table: "verification_cases",
                column: "account_type");

            migrationBuilder.CreateIndex(
                name: "ix_verification_cases_snapshot_id",
                schema: "administration",
                table: "verification_cases",
                column: "snapshot_id");

            migrationBuilder.CreateIndex(
                name: "ix_verification_cases_status",
                schema: "administration",
                table: "verification_cases",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "ix_verification_cases_user_id",
                schema: "administration",
                table: "verification_cases",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_verification_cases_user_profile_id",
                schema: "administration",
                table: "verification_cases",
                column: "user_profile_id");

            migrationBuilder.CreateIndex(
                name: "ix_verification_cases_verification_request_id",
                schema: "administration",
                table: "verification_cases",
                column: "verification_request_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_verification_claims_case_id",
                schema: "administration",
                table: "verification_claims",
                column: "case_id");

            migrationBuilder.CreateIndex(
                name: "ix_verification_claims_expires_at_utc",
                schema: "administration",
                table: "verification_claims",
                column: "expires_at_utc");

            migrationBuilder.CreateIndex(
                name: "ix_verification_claims_reviewer_id",
                schema: "administration",
                table: "verification_claims",
                column: "reviewer_id");

            migrationBuilder.CreateIndex(
                name: "ix_verification_claims_status",
                schema: "administration",
                table: "verification_claims",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "ix_verification_decisions_case_id",
                schema: "administration",
                table: "verification_decisions",
                column: "case_id");

            migrationBuilder.CreateIndex(
                name: "ix_verification_decisions_next_retry_at_utc",
                schema: "administration",
                table: "verification_decisions",
                column: "next_retry_at_utc");

            migrationBuilder.CreateIndex(
                name: "ix_verification_decisions_processing_status",
                schema: "administration",
                table: "verification_decisions",
                column: "processing_status");

            migrationBuilder.CreateIndex(
                name: "ix_verification_decisions_reviewer_id",
                schema: "administration",
                table: "verification_decisions",
                column: "reviewer_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "admin_audit_logs",
                schema: "administration");

            migrationBuilder.DropTable(
                name: "admin_override_operations",
                schema: "administration");

            migrationBuilder.DropTable(
                name: "document_audit_records",
                schema: "administration");

            migrationBuilder.DropTable(
                name: "rejection_reason_items",
                schema: "administration");

            migrationBuilder.DropTable(
                name: "system_settings",
                schema: "administration");

            migrationBuilder.DropTable(
                name: "verification_claims",
                schema: "administration");

            migrationBuilder.DropTable(
                name: "verification_decisions",
                schema: "administration");

            migrationBuilder.DropTable(
                name: "verification_cases",
                schema: "administration");
        }
    }
}
