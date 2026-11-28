using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Identity.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RealignedIdentitySchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "otp_challenges",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    registration_binding_id = table.Column<Guid>(type: "uuid", nullable: false),
                    phone_number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    code_hash = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    hmac_key_version = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    resend_available_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    attempt_count = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    resend_count = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    state = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    is_consumed = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    consumed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_otp_challenges", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "otp_send_logs",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    phone_number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    sent_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_otp_send_logs", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "password_recoveries",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    phone_number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    otp_hash = table.Column<byte[]>(type: "bytea", nullable: true),
                    recovery_token_hash = table.Column<byte[]>(type: "bytea", nullable: true),
                    can_verify_otp = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    failed_attempts = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    is_completed = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    resend_available_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    recovery_token_expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_password_recoveries", x => x.id);
                    table.ForeignKey(
                        name: "FK_password_recoveries_AspNetUsers_user_id",
                        column: x => x.user_id,
                        principalSchema: "identity",
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "password_recovery_send_logs",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    phone_number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    sent_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_password_recovery_send_logs", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "phone_lockouts",
                schema: "identity",
                columns: table => new
                {
                    phone_number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    lockout_level = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    locked_until_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_phone_lockouts", x => x.phone_number);
                });

            migrationBuilder.CreateTable(
                name: "provisioning_requests",
                schema: "identity",
                columns: table => new
                {
                    provisioning_request_id = table.Column<Guid>(type: "uuid", nullable: false),
                    registration_binding_id = table.Column<Guid>(type: "uuid", nullable: false),
                    identity_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    request_fingerprint = table.Column<byte[]>(type: "bytea", nullable: false),
                    phone_number_e164 = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_provisioning_requests", x => x.provisioning_request_id);
                    table.ForeignKey(
                        name: "FK_provisioning_requests_AspNetUsers_identity_user_id",
                        column: x => x.identity_user_id,
                        principalSchema: "identity",
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "user_sessions",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    device_id = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    device_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    ip_address = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    user_agent = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    is_administrative_session = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    last_activity_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    refresh_token_expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    revoked_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    revoke_reason = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_sessions", x => x.id);
                    table.ForeignKey(
                        name: "FK_user_sessions_AspNetUsers_user_id",
                        column: x => x.user_id,
                        principalSchema: "identity",
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "verification_proofs",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    registration_binding_id = table.Column<Guid>(type: "uuid", nullable: false),
                    phone_number_e164 = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    encrypted_proof = table.Column<byte[]>(type: "bytea", nullable: true),
                    proof_digest = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    key_version = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    encryption_key_version = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    is_consumed = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    consumed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_verification_proofs", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "refresh_tokens",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    session_id = table.Column<Guid>(type: "uuid", nullable: false),
                    token_hash = table.Column<byte[]>(type: "bytea", nullable: false),
                    token_family_id = table.Column<Guid>(type: "uuid", nullable: false),
                    replaced_by_token_id = table.Column<Guid>(type: "uuid", nullable: true),
                    rotated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    is_revoked = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    revoked_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_refresh_tokens", x => x.id);
                    table.ForeignKey(
                        name: "FK_refresh_tokens_user_sessions_session_id",
                        column: x => x.session_id,
                        principalSchema: "identity",
                        principalTable: "user_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_otp_challenges_phone_number_expires_at",
                schema: "identity",
                table: "otp_challenges",
                columns: new[] { "phone_number", "expires_at_utc" });

            migrationBuilder.CreateIndex(
                name: "ix_otp_challenges_registration_binding_id",
                schema: "identity",
                table: "otp_challenges",
                column: "registration_binding_id");

            migrationBuilder.CreateIndex(
                name: "ix_otp_send_logs_phone_number_sent_at_utc",
                schema: "identity",
                table: "otp_send_logs",
                columns: new[] { "phone_number", "sent_at_utc" });

            migrationBuilder.CreateIndex(
                name: "ix_password_recoveries_phone_expires",
                schema: "identity",
                table: "password_recoveries",
                columns: new[] { "phone_number", "expires_at_utc" });

            migrationBuilder.CreateIndex(
                name: "ix_password_recoveries_recovery_token_hash",
                schema: "identity",
                table: "password_recoveries",
                column: "recovery_token_hash",
                unique: true,
                filter: "recovery_token_hash IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_password_recoveries_user_id",
                schema: "identity",
                table: "password_recoveries",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_password_recovery_send_logs_phone_sent_at",
                schema: "identity",
                table: "password_recovery_send_logs",
                columns: new[] { "phone_number", "sent_at_utc" });

            migrationBuilder.CreateIndex(
                name: "ix_provisioning_requests_identity_user_id",
                schema: "identity",
                table: "provisioning_requests",
                column: "identity_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_provisioning_requests_registration_binding_id",
                schema: "identity",
                table: "provisioning_requests",
                column: "registration_binding_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_refresh_tokens_session_id",
                schema: "identity",
                table: "refresh_tokens",
                column: "session_id");

            migrationBuilder.CreateIndex(
                name: "ix_refresh_tokens_token_family_id",
                schema: "identity",
                table: "refresh_tokens",
                column: "token_family_id");

            migrationBuilder.CreateIndex(
                name: "ix_refresh_tokens_token_hash",
                schema: "identity",
                table: "refresh_tokens",
                column: "token_hash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_user_sessions_user_id_active",
                schema: "identity",
                table: "user_sessions",
                column: "user_id",
                filter: "is_active = TRUE");

            migrationBuilder.CreateIndex(
                name: "ix_verification_proofs_phone_number_e164",
                schema: "identity",
                table: "verification_proofs",
                column: "phone_number_e164");

            migrationBuilder.CreateIndex(
                name: "ix_verification_proofs_registration_binding_id",
                schema: "identity",
                table: "verification_proofs",
                column: "registration_binding_id",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "otp_challenges",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "otp_send_logs",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "password_recoveries",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "password_recovery_send_logs",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "phone_lockouts",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "provisioning_requests",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "refresh_tokens",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "verification_proofs",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "user_sessions",
                schema: "identity");
        }
    }
}
