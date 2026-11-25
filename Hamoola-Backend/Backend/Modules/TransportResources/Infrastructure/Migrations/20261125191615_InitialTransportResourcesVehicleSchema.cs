using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.TransportResources.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class InitialTransportResourcesVehicleSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "transport_resources");

            migrationBuilder.CreateTable(
                name: "vehicle_combinations",
                schema: "transport_resources",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    tractor_vehicle_id = table.Column<Guid>(type: "uuid", nullable: false),
                    trailer_vehicle_id = table.Column<Guid>(type: "uuid", nullable: false),
                    compatibility_status = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    compatibility_reviewed_by_admin_id = table.Column<Guid>(type: "uuid", nullable: true),
                    compatibility_reviewed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    compatibility_notes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    official_version = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    replaced_combination_id = table.Column<Guid>(type: "uuid", nullable: true),
                    replaced_by_combination_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_combinations", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "vehicle_documents",
                schema: "transport_resources",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    vehicle_draft_id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    document_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    file_name = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    mime_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    file_size_bytes = table.Column<long>(type: "bigint", nullable: false),
                    storage_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    sha256_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    document_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false, defaultValue: "Uploaded"),
                    rejection_reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    replaced_by_document_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_documents", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "vehicle_drafts",
                schema: "transport_resources",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    draft_subject_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    target_vehicle_id = table.Column<Guid>(type: "uuid", nullable: true),
                    target_combination_id = table.Column<Guid>(type: "uuid", nullable: true),
                    draft_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false, defaultValue: "Draft"),
                    payload_json = table.Column<string>(type: "jsonb", nullable: true),
                    edit_version = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    last_activity_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    frozen_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    resumed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    concurrency_version = table.Column<int>(type: "integer", nullable: false, defaultValue: 1)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_drafts", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "vehicle_verification_snapshots",
                schema: "transport_resources",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    vehicle_draft_id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    target_vehicle_id = table.Column<Guid>(type: "uuid", nullable: true),
                    vehicle_combination_id = table.Column<Guid>(type: "uuid", nullable: true),
                    submission_number = table.Column<int>(type: "integer", nullable: false),
                    draft_subject_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    snapshot_data_payload = table.Column<string>(type: "jsonb", nullable: false),
                    snapshot_sha256 = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    captured_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_verification_snapshots", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "vehicles",
                schema: "transport_resources",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    unit_role = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    vehicle_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    make = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    model = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    manufacture_year = table.Column<int>(type: "integer", nullable: false),
                    plate_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    chassis_number = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    color = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    trailer_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    body_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    max_payload_kg = table.Column<decimal>(type: "numeric(12,2)", nullable: false),
                    input_payload_unit = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    volume_capacity_cubic_meters = table.Column<decimal>(type: "numeric(10,2)", nullable: false),
                    registration_card_number = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    registration_issuing_authority = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    registration_issue_date = table.Column<DateOnly>(type: "date", nullable: true),
                    registration_expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    ownership_proof_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    is_approved = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    official_version = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    approved_snapshot_id = table.Column<Guid>(type: "uuid", nullable: true),
                    replaced_by_vehicle_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicles", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "vehicle_snapshot_documents",
                schema: "transport_resources",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    snapshot_id = table.Column<Guid>(type: "uuid", nullable: false),
                    document_id = table.Column<Guid>(type: "uuid", nullable: false),
                    document_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    file_name = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    mime_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    file_size_bytes = table.Column<long>(type: "bigint", nullable: false),
                    storage_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    sha256_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    captured_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_snapshot_documents", x => x.id);
                    table.ForeignKey(
                        name: "FK_vehicle_snapshot_documents_vehicle_verification_snapshots_s~",
                        column: x => x.snapshot_id,
                        principalSchema: "transport_resources",
                        principalTable: "vehicle_verification_snapshots",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "vehicle_verification_requests",
                schema: "transport_resources",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    vehicle_draft_id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    snapshot_id = table.Column<Guid>(type: "uuid", nullable: false),
                    vehicle_combination_id = table.Column<Guid>(type: "uuid", nullable: true),
                    submission_number = table.Column<int>(type: "integer", nullable: false),
                    draft_subject_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    request_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false, defaultValue: "Submitted"),
                    reviewer_admin_id = table.Column<Guid>(type: "uuid", nullable: true),
                    decided_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    rejection_reason_summary = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    ingestion_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false, defaultValue: "NotAttempted"),
                    ingestion_case_id = table.Column<Guid>(type: "uuid", nullable: true),
                    ingestion_attempt_count = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    last_ingestion_error = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    submitted_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_verification_requests", x => x.id);
                    table.ForeignKey(
                        name: "FK_vehicle_verification_requests_vehicle_verification_snapshot~",
                        column: x => x.snapshot_id,
                        principalSchema: "transport_resources",
                        principalTable: "vehicle_verification_snapshots",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_vehicle_combinations_owner_user_profile_id",
                schema: "transport_resources",
                table: "vehicle_combinations",
                column: "owner_user_profile_id");

            migrationBuilder.CreateIndex(
                name: "ix_vehicle_documents_draft_id_type_active",
                schema: "transport_resources",
                table: "vehicle_documents",
                columns: new[] { "vehicle_draft_id", "document_type" },
                unique: true,
                filter: "document_status != 'Superseded'");

            migrationBuilder.CreateIndex(
                name: "ix_vehicle_drafts_owner_user_profile_id",
                schema: "transport_resources",
                table: "vehicle_drafts",
                column: "owner_user_profile_id");

            migrationBuilder.CreateIndex(
                name: "IX_vehicle_snapshot_documents_snapshot_id",
                schema: "transport_resources",
                table: "vehicle_snapshot_documents",
                column: "snapshot_id");

            migrationBuilder.CreateIndex(
                name: "ix_vehicle_verification_requests_combination_id",
                schema: "transport_resources",
                table: "vehicle_verification_requests",
                column: "vehicle_combination_id");

            migrationBuilder.CreateIndex(
                name: "ix_vehicle_verification_requests_ingestion_status",
                schema: "transport_resources",
                table: "vehicle_verification_requests",
                column: "ingestion_status");

            migrationBuilder.CreateIndex(
                name: "IX_vehicle_verification_requests_snapshot_id",
                schema: "transport_resources",
                table: "vehicle_verification_requests",
                column: "snapshot_id");

            migrationBuilder.CreateIndex(
                name: "ix_vehicles_owner_user_profile_id",
                schema: "transport_resources",
                table: "vehicles",
                column: "owner_user_profile_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "vehicle_combinations",
                schema: "transport_resources");

            migrationBuilder.DropTable(
                name: "vehicle_documents",
                schema: "transport_resources");

            migrationBuilder.DropTable(
                name: "vehicle_drafts",
                schema: "transport_resources");

            migrationBuilder.DropTable(
                name: "vehicle_snapshot_documents",
                schema: "transport_resources");

            migrationBuilder.DropTable(
                name: "vehicle_verification_requests",
                schema: "transport_resources");

            migrationBuilder.DropTable(
                name: "vehicles",
                schema: "transport_resources");

            migrationBuilder.DropTable(
                name: "vehicle_verification_snapshots",
                schema: "transport_resources");
        }
    }
}
