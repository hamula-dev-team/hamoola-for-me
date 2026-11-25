using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddDurableUploadAndCaseIngestionLifecycle : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "concurrency_version",
                schema: "user_management",
                table: "verification_requests",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "ingestion_attempt_count",
                schema: "user_management",
                table: "verification_requests",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<Guid>(
                name: "ingestion_case_id",
                schema: "user_management",
                table: "verification_requests",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ingestion_delivered_at_utc",
                schema: "user_management",
                table: "verification_requests",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ingestion_lease_expires_at_utc",
                schema: "user_management",
                table: "verification_requests",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ingestion_lease_owner",
                schema: "user_management",
                table: "verification_requests",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ingestion_status",
                schema: "user_management",
                table: "verification_requests",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "NotAttempted");

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "last_ingestion_attempt_at_utc",
                schema: "user_management",
                table: "verification_requests",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "last_ingestion_error",
                schema: "user_management",
                table: "verification_requests",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "next_ingestion_retry_at_utc",
                schema: "user_management",
                table: "verification_requests",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "document_upload_operations",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    draft_id = table.Column<Guid>(type: "uuid", nullable: true),
                    operation_kind = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    document_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    account_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    target_document_id = table.Column<Guid>(type: "uuid", nullable: false),
                    replaced_document_id = table.Column<Guid>(type: "uuid", nullable: true),
                    replaced_storage_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    original_file_name = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    declared_content_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    verified_mime_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    verified_extension = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    file_size_bytes = table.Column<long>(type: "bigint", nullable: false),
                    sha256_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    temp_relative_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    permanent_relative_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    expected_edit_version = table.Column<int>(type: "integer", nullable: true),
                    status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    failure_reason = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    error_details = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    is_permanent_failure = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    is_exhausted = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    retry_count = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    next_retry_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    lease_owner = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    lease_expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    concurrency_version = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    completed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    compensated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_document_upload_operations", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_verification_requests_ingestion_lease_expires_at_utc",
                schema: "user_management",
                table: "verification_requests",
                column: "ingestion_lease_expires_at_utc");

            migrationBuilder.CreateIndex(
                name: "ix_verification_requests_ingestion_status",
                schema: "user_management",
                table: "verification_requests",
                column: "ingestion_status");

            migrationBuilder.CreateIndex(
                name: "ix_verification_requests_next_ingestion_retry_at_utc",
                schema: "user_management",
                table: "verification_requests",
                column: "next_ingestion_retry_at_utc");

            migrationBuilder.CreateIndex(
                name: "ix_document_upload_operations_lease_expires_at_utc",
                schema: "user_management",
                table: "document_upload_operations",
                column: "lease_expires_at_utc");

            migrationBuilder.CreateIndex(
                name: "ix_document_upload_operations_next_retry_at_utc",
                schema: "user_management",
                table: "document_upload_operations",
                column: "next_retry_at_utc");

            migrationBuilder.CreateIndex(
                name: "ix_document_upload_operations_status",
                schema: "user_management",
                table: "document_upload_operations",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "ix_document_upload_operations_target_document_id",
                schema: "user_management",
                table: "document_upload_operations",
                column: "target_document_id");

            migrationBuilder.CreateIndex(
                name: "ix_document_upload_operations_user_id",
                schema: "user_management",
                table: "document_upload_operations",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_document_upload_operations_user_profile_id",
                schema: "user_management",
                table: "document_upload_operations",
                column: "user_profile_id");

            // Mark pre-existing pre-migration verification_requests rows so historical/unit-test rows
            // created before ingestion tracking existed are not retroactively pushed on startup.
            migrationBuilder.Sql("""
                UPDATE user_management.verification_requests
                SET ingestion_status = 'Delivered'
                WHERE ingestion_status = 'NotAttempted';
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "document_upload_operations",
                schema: "user_management");

            migrationBuilder.DropIndex(
                name: "ix_verification_requests_ingestion_lease_expires_at_utc",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropIndex(
                name: "ix_verification_requests_ingestion_status",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropIndex(
                name: "ix_verification_requests_next_ingestion_retry_at_utc",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropColumn(
                name: "concurrency_version",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropColumn(
                name: "ingestion_attempt_count",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropColumn(
                name: "ingestion_case_id",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropColumn(
                name: "ingestion_delivered_at_utc",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropColumn(
                name: "ingestion_lease_expires_at_utc",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropColumn(
                name: "ingestion_lease_owner",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropColumn(
                name: "ingestion_status",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropColumn(
                name: "last_ingestion_attempt_at_utc",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropColumn(
                name: "last_ingestion_error",
                schema: "user_management",
                table: "verification_requests");

            migrationBuilder.DropColumn(
                name: "next_ingestion_retry_at_utc",
                schema: "user_management",
                table: "verification_requests");
        }
    }
}
