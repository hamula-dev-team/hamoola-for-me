using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class InitialUserManagementSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "user_management");

            migrationBuilder.CreateTable(
                name: "registration_processes",
                schema: "user_management",
                columns: table => new
                {
                    registration_binding_id = table.Column<Guid>(type: "uuid", nullable: false),
                    provisioning_request_id = table.Column<Guid>(type: "uuid", nullable: false),
                    identity_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    account_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    requester_profile_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    full_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    phone_number_e164 = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    terms_accepted = table.Column<bool>(type: "boolean", nullable: false),
                    terms_version = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    terms_accepted_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    retry_count = table.Column<int>(type: "integer", nullable: false),
                    last_error = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    next_retry_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_registration_processes", x => x.registration_binding_id);
                });

            migrationBuilder.CreateTable(
                name: "user_profiles",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    full_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    account_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    requester_profile_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    profile_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    verification_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false, defaultValue: "Unverified"),
                    verified_version = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    approved_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_profiles", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "registration_operations",
                schema: "user_management",
                columns: table => new
                {
                    idempotency_key = table.Column<Guid>(type: "uuid", nullable: false),
                    request_fingerprint = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    fingerprint_key_version = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    registration_binding_id = table.Column<Guid>(type: "uuid", nullable: false),
                    registration_access_token_hash = table.Column<byte[]>(type: "bytea", nullable: false),
                    encrypted_registration_access_token = table.Column<byte[]>(type: "bytea", nullable: true),
                    token_encryption_key_version = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    encrypted_verification_proof = table.Column<byte[]>(type: "bytea", nullable: true),
                    proof_encryption_key_version = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    verification_proof_expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    registration_access_token_expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    idempotency_expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    masked_phone_number = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    otp_expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    resend_available_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    otp_dispatch_succeeded = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_registration_operations", x => x.idempotency_key);
                    table.ForeignKey(
                        name: "FK_registration_operations_registration_processes_registration~",
                        column: x => x.registration_binding_id,
                        principalSchema: "user_management",
                        principalTable: "registration_processes",
                        principalColumn: "registration_binding_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "commercial_profiles",
                schema: "user_management",
                columns: table => new
                {
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    commercial_registration_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    tax_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    company_legal_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    authorized_representative_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    representative_national_id = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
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

            migrationBuilder.CreateTable(
                name: "driver_profiles",
                schema: "user_management",
                columns: table => new
                {
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    driver_license_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    license_expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    license_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_driver_profiles", x => x.user_profile_id);
                    table.ForeignKey(
                        name: "FK_driver_profiles_user_profiles_user_profile_id",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "individual_profiles",
                schema: "user_management",
                columns: table => new
                {
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    national_id_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    birth_date = table.Column<DateOnly>(type: "date", nullable: true),
                    nationality = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_individual_profiles", x => x.user_profile_id);
                    table.ForeignKey(
                        name: "FK_individual_profiles_user_profiles_user_profile_id",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "profile_documents",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    document_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    file_name = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    mime_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    file_size_bytes = table.Column<long>(type: "bigint", nullable: false),
                    storage_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    sha256_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    document_number = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    issue_date = table.Column<DateOnly>(type: "date", nullable: true),
                    expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    document_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false, defaultValue: "Uploaded"),
                    rejection_reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_profile_documents", x => x.id);
                    table.ForeignKey(
                        name: "FK_profile_documents_user_profiles_user_profile_id",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "transport_company_profiles",
                schema: "user_management",
                columns: table => new
                {
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    commercial_registration_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    tax_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    fleet_operator_license_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    fleet_operator_license_expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    authorized_manager_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transport_company_profiles", x => x.user_profile_id);
                    table.ForeignKey(
                        name: "FK_transport_company_profiles_user_profiles_user_profile_id",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "transport_office_profiles",
                schema: "user_management",
                columns: table => new
                {
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    commercial_registration_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    broker_license_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    broker_license_expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    office_manager_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transport_office_profiles", x => x.user_profile_id);
                    table.ForeignKey(
                        name: "FK_transport_office_profiles_user_profiles_user_profile_id",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "user_profile_drafts",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    full_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    draft_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false, defaultValue: "Draft"),
                    common_identity_payload = table.Column<string>(type: "jsonb", nullable: true),
                    specialized_payload = table.Column<string>(type: "jsonb", nullable: true),
                    edit_version = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    last_activity_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    frozen_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    resumed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_profile_drafts", x => x.id);
                    table.ForeignKey(
                        name: "FK_user_profile_drafts_user_profiles_user_profile_id",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "verification_snapshots",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    submission_number = table.Column<int>(type: "integer", nullable: false),
                    account_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    snapshot_data_payload = table.Column<string>(type: "jsonb", nullable: false),
                    snapshot_sha256 = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    captured_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_verification_snapshots", x => x.id);
                    table.ForeignKey(
                        name: "FK_verification_snapshots_user_profiles_user_profile_id",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "verification_requests",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    snapshot_id = table.Column<Guid>(type: "uuid", nullable: false),
                    submission_number = table.Column<int>(type: "integer", nullable: false),
                    request_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false, defaultValue: "Pending"),
                    reviewer_admin_id = table.Column<Guid>(type: "uuid", nullable: true),
                    submitted_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    claimed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    decided_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    rejection_reason_summary = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_verification_requests", x => x.id);
                    table.ForeignKey(
                        name: "FK_verification_requests_user_profiles_user_profile_id",
                        column: x => x.user_profile_id,
                        principalSchema: "user_management",
                        principalTable: "user_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_verification_requests_verification_snapshots_snapshot_id",
                        column: x => x.snapshot_id,
                        principalSchema: "user_management",
                        principalTable: "verification_snapshots",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "verification_snapshot_documents",
                schema: "user_management",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    snapshot_id = table.Column<Guid>(type: "uuid", nullable: false),
                    document_id = table.Column<Guid>(type: "uuid", nullable: false),
                    document_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    storage_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    sha256_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    captured_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_verification_snapshot_documents", x => x.id);
                    table.ForeignKey(
                        name: "FK_verification_snapshot_documents_verification_snapshots_snap~",
                        column: x => x.snapshot_id,
                        principalSchema: "user_management",
                        principalTable: "verification_snapshots",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_profile_documents_user_profile_id",
                schema: "user_management",
                table: "profile_documents",
                column: "user_profile_id");

            migrationBuilder.CreateIndex(
                name: "ix_registration_operations_registration_binding_id",
                schema: "user_management",
                table: "registration_operations",
                column: "registration_binding_id");

            migrationBuilder.CreateIndex(
                name: "ix_registration_processes_identity_user_id",
                schema: "user_management",
                table: "registration_processes",
                column: "identity_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_registration_processes_next_retry_at_utc",
                schema: "user_management",
                table: "registration_processes",
                column: "next_retry_at_utc");

            migrationBuilder.CreateIndex(
                name: "ix_registration_processes_phone_number_e164",
                schema: "user_management",
                table: "registration_processes",
                column: "phone_number_e164");

            migrationBuilder.CreateIndex(
                name: "ix_registration_processes_provisioning_request_id",
                schema: "user_management",
                table: "registration_processes",
                column: "provisioning_request_id");

            migrationBuilder.CreateIndex(
                name: "ix_registration_processes_status",
                schema: "user_management",
                table: "registration_processes",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "ix_user_profile_drafts_user_profile_id",
                schema: "user_management",
                table: "user_profile_drafts",
                column: "user_profile_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_user_profiles_user_id",
                schema: "user_management",
                table: "user_profiles",
                column: "user_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_verification_requests_snapshot_id",
                schema: "user_management",
                table: "verification_requests",
                column: "snapshot_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_verification_requests_user_profile_id",
                schema: "user_management",
                table: "verification_requests",
                column: "user_profile_id");

            migrationBuilder.CreateIndex(
                name: "ix_verification_snapshot_documents_snapshot_id",
                schema: "user_management",
                table: "verification_snapshot_documents",
                column: "snapshot_id");

            migrationBuilder.CreateIndex(
                name: "ix_verification_snapshots_user_profile_id",
                schema: "user_management",
                table: "verification_snapshots",
                column: "user_profile_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "commercial_profiles",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "driver_profiles",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "individual_profiles",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "profile_documents",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "registration_operations",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "transport_company_profiles",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "transport_office_profiles",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "user_profile_drafts",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "verification_requests",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "verification_snapshot_documents",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "registration_processes",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "verification_snapshots",
                schema: "user_management");

            migrationBuilder.DropTable(
                name: "user_profiles",
                schema: "user_management");
        }
    }
}
