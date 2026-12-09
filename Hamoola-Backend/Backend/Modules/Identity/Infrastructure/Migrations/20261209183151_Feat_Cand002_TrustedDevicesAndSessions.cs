using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Identity.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Feat_Cand002_TrustedDevicesAndSessions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_user_sessions_user_id_active",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.AddColumn<string>(
                name: "application_scope",
                schema: "identity",
                table: "user_sessions",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "client_channel",
                schema: "identity",
                table: "user_sessions",
                type: "character varying(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "max_session_expires_at_utc",
                schema: "identity",
                table: "user_sessions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "replaced_at_utc",
                schema: "identity",
                table: "user_sessions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "replaced_by_device_name",
                schema: "identity",
                table: "user_sessions",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "revoke_reason_code",
                schema: "identity",
                table: "user_sessions",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "trusted_device_id",
                schema: "identity",
                table: "user_sessions",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "trusted_devices",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    device_uuid = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    device_secret_token_hash = table.Column<byte[]>(type: "bytea", nullable: false),
                    previous_device_secret_token_hash = table.Column<byte[]>(type: "bytea", nullable: true),
                    previous_secret_grace_until_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    secret_key_version = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false, defaultValue: "v1"),
                    device_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    platform = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    client_channel = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    is_primary = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    trusted_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    trust_expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    last_active_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    is_revoked = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    revoked_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    revoke_reason = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_trusted_devices", x => x.id);
                    table.CheckConstraint("chk_trusted_devices_client_channel", "client_channel IN ('Mobile', 'WebPlatform', 'PartnerWeb')");
                    table.CheckConstraint("chk_trusted_devices_primary_not_revoked", "NOT (is_primary = TRUE AND is_revoked = TRUE)");
                    table.CheckConstraint("chk_trusted_devices_revocation_consistency", "(is_revoked = FALSE AND revoked_at_utc IS NULL) OR (is_revoked = TRUE AND revoked_at_utc IS NOT NULL)");
                    table.CheckConstraint("chk_trusted_devices_trust_window", "trust_expires_at_utc > trusted_at_utc");
                    table.ForeignKey(
                        name: "FK_trusted_devices_AspNetUsers_user_id",
                        column: x => x.user_id,
                        principalSchema: "identity",
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "device_verification_challenges",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    login_attempt_id = table.Column<Guid>(type: "uuid", nullable: true),
                    trusted_device_id = table.Column<Guid>(type: "uuid", nullable: true),
                    device_uuid = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    device_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    platform = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    client_channel = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    application_scope = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    purpose = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    phone_number_e164 = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    otp_digest = table.Column<byte[]>(type: "bytea", nullable: false),
                    hmac_key_version = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    can_verify_otp = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    failed_attempts = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    resend_count = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    last_sent_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    resend_available_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    is_consumed = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    consumed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    user_session_id = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_device_verification_challenges", x => x.id);
                    table.CheckConstraint("chk_device_verification_challenges_consumed_sync", "(is_consumed = FALSE AND consumed_at_utc IS NULL) OR (is_consumed = TRUE AND consumed_at_utc IS NOT NULL)");
                    table.CheckConstraint("chk_device_verification_challenges_context_consistency", "NOT (login_attempt_id IS NOT NULL AND user_session_id IS NOT NULL) AND ((purpose = 'NewDeviceLogin' AND login_attempt_id IS NOT NULL AND user_session_id IS NULL) OR (purpose = 'TrustExpiredRelogin' AND login_attempt_id IS NOT NULL AND trusted_device_id IS NOT NULL AND user_session_id IS NULL) OR (purpose = 'AccountRecoveryKeepPhone' AND login_attempt_id IS NULL AND user_session_id IS NULL) OR (purpose = 'ChangePasswordVerification' AND login_attempt_id IS NULL AND user_session_id IS NOT NULL))");
                    table.CheckConstraint("chk_device_verification_challenges_counters", "failed_attempts >= 0 AND resend_count >= 0");
                    table.CheckConstraint("chk_device_verification_challenges_purpose", "purpose IN ('NewDeviceLogin', 'TrustExpiredRelogin', 'AccountRecoveryKeepPhone', 'ChangePasswordVerification')");
                    table.CheckConstraint("chk_device_verification_challenges_send_timestamps_sync", "(last_sent_at_utc IS NULL AND resend_available_at_utc IS NULL AND expires_at_utc IS NULL) OR (last_sent_at_utc IS NOT NULL AND resend_available_at_utc IS NOT NULL AND expires_at_utc IS NOT NULL)");
                    table.ForeignKey(
                        name: "FK_device_verification_challenges_AspNetUsers_user_id",
                        column: x => x.user_id,
                        principalSchema: "identity",
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_device_verification_challenges_trusted_devices_trusted_devi~",
                        column: x => x.trusted_device_id,
                        principalSchema: "identity",
                        principalTable: "trusted_devices",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_device_verification_challenges_user_sessions_user_session_id",
                        column: x => x.user_session_id,
                        principalSchema: "identity",
                        principalTable: "user_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "restricted_access_records",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    issuance_attempt_id = table.Column<Guid>(type: "uuid", nullable: false),
                    login_attempt_id = table.Column<Guid>(type: "uuid", nullable: false),
                    trusted_device_id = table.Column<Guid>(type: "uuid", nullable: true),
                    device_uuid = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    device_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    client_channel = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    application_scope = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    credential_hash = table.Column<byte[]>(type: "bytea", nullable: true),
                    credential_key_version = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    issuance_status = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    support_review_status = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false, defaultValue: "NotRequired"),
                    issuance_started_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    issued_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    last_status_checked_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    support_review_required_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    replaces_record_id = table.Column<Guid>(type: "uuid", nullable: true),
                    replaced_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    revoked_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    revoke_reason_code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_restricted_access_records", x => x.id);
                    table.CheckConstraint("chk_restricted_access_records_client_channel", "client_channel IN ('Mobile', 'WebPlatform', 'PartnerWeb')");
                    table.CheckConstraint("chk_restricted_access_records_issuance_consistency", "(issuance_status IN ('Pending', 'Failed') AND issued_at_utc IS NULL AND expires_at_utc IS NULL AND credential_hash IS NULL) OR (issuance_status IN ('Active', 'Revoked', 'Expired') AND issued_at_utc IS NOT NULL AND expires_at_utc IS NOT NULL AND credential_hash IS NOT NULL AND expires_at_utc > issued_at_utc)");
                    table.CheckConstraint("chk_restricted_access_records_issuance_status", "issuance_status IN ('Pending', 'Active', 'Failed', 'Revoked', 'Expired')");
                    table.CheckConstraint("chk_restricted_access_records_support_review_consistency", "(support_review_status = 'NotRequired' AND support_review_required_at_utc IS NULL) OR (support_review_status IN ('RequiresSupportReview', 'Resolved') AND support_review_required_at_utc IS NOT NULL)");
                    table.CheckConstraint("chk_restricted_access_records_support_review_status", "support_review_status IN ('NotRequired', 'RequiresSupportReview', 'Resolved')");
                    table.ForeignKey(
                        name: "FK_restricted_access_records_AspNetUsers_user_id",
                        column: x => x.user_id,
                        principalSchema: "identity",
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_restricted_access_records_restricted_access_records_replace~",
                        column: x => x.replaces_record_id,
                        principalSchema: "identity",
                        principalTable: "restricted_access_records",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_restricted_access_records_trusted_devices_trusted_device_id",
                        column: x => x.trusted_device_id,
                        principalSchema: "identity",
                        principalTable: "trusted_devices",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "device_otp_send_logs",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    challenge_id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    phone_number_e164 = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    purpose = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    sent_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    reservation_expires_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    completed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_device_otp_send_logs", x => x.id);
                    table.CheckConstraint("chk_device_otp_send_logs_status", "status IN ('Reserved', 'Succeeded', 'FailedReleased')");
                    table.CheckConstraint("chk_device_otp_send_logs_status_timestamps", "(status = 'Reserved' AND reservation_expires_at_utc IS NOT NULL AND completed_at_utc IS NULL) OR (status IN ('Succeeded', 'FailedReleased') AND reservation_expires_at_utc IS NULL AND completed_at_utc IS NOT NULL)");
                    table.ForeignKey(
                        name: "FK_device_otp_send_logs_device_verification_challenges_challen~",
                        column: x => x.challenge_id,
                        principalSchema: "identity",
                        principalTable: "device_verification_challenges",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_user_sessions_trusted_device_id",
                schema: "identity",
                table: "user_sessions",
                column: "trusted_device_id",
                filter: "trusted_device_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ux_user_sessions_user_application_scope_single_active_external",
                schema: "identity",
                table: "user_sessions",
                columns: new[] { "user_id", "application_scope" },
                unique: true,
                filter: "is_active = TRUE AND is_administrative_session = FALSE");

            migrationBuilder.AddCheckConstraint(
                name: "chk_user_sessions_active_revoked_sync",
                schema: "identity",
                table: "user_sessions",
                sql: "is_active = FALSE OR revoked_at_utc IS NULL");

            migrationBuilder.AddCheckConstraint(
                name: "chk_user_sessions_device_binding",
                schema: "identity",
                table: "user_sessions",
                sql: "(is_administrative_session = TRUE AND trusted_device_id IS NULL) OR (is_administrative_session = FALSE AND (is_active = FALSE OR trusted_device_id IS NOT NULL))");

            migrationBuilder.AddCheckConstraint(
                name: "chk_user_sessions_max_cap",
                schema: "identity",
                table: "user_sessions",
                sql: "is_administrative_session = TRUE OR (max_session_expires_at_utc IS NOT NULL AND max_session_expires_at_utc >= created_at_utc AND refresh_token_expires_at_utc <= max_session_expires_at_utc)");

            migrationBuilder.AddCheckConstraint(
                name: "chk_user_sessions_replacement_consistency",
                schema: "identity",
                table: "user_sessions",
                sql: "(replaced_by_device_name IS NULL AND replaced_at_utc IS NULL) OR (replaced_by_device_name IS NOT NULL AND replaced_at_utc IS NOT NULL)");

            migrationBuilder.CreateIndex(
                name: "ix_device_otp_send_logs_challenge_sent",
                schema: "identity",
                table: "device_otp_send_logs",
                columns: new[] { "challenge_id", "sent_at_utc" });

            migrationBuilder.CreateIndex(
                name: "ix_device_otp_send_logs_phone_purpose_sent",
                schema: "identity",
                table: "device_otp_send_logs",
                columns: new[] { "phone_number_e164", "purpose", "sent_at_utc" });

            migrationBuilder.CreateIndex(
                name: "ix_device_otp_send_logs_reserved_expiry",
                schema: "identity",
                table: "device_otp_send_logs",
                columns: new[] { "phone_number_e164", "purpose", "reservation_expires_at_utc" },
                filter: "status = 'Reserved'");

            migrationBuilder.CreateIndex(
                name: "ix_device_verification_challenges_expires_at_utc",
                schema: "identity",
                table: "device_verification_challenges",
                column: "expires_at_utc");

            migrationBuilder.CreateIndex(
                name: "ix_device_verification_challenges_login_attempt_id",
                schema: "identity",
                table: "device_verification_challenges",
                column: "login_attempt_id",
                filter: "login_attempt_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_device_verification_challenges_trusted_device_id",
                schema: "identity",
                table: "device_verification_challenges",
                column: "trusted_device_id",
                filter: "trusted_device_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_device_verification_challenges_user_created",
                schema: "identity",
                table: "device_verification_challenges",
                columns: new[] { "user_id", "created_at_utc" });

            migrationBuilder.CreateIndex(
                name: "ix_device_verification_challenges_user_session_id",
                schema: "identity",
                table: "device_verification_challenges",
                column: "user_session_id",
                filter: "user_session_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ux_device_verification_challenges_active_context",
                schema: "identity",
                table: "device_verification_challenges",
                columns: new[] { "user_id", "purpose", "application_scope", "device_uuid" },
                unique: true,
                filter: "can_verify_otp = TRUE AND is_consumed = FALSE");

            migrationBuilder.CreateIndex(
                name: "ix_restricted_access_records_expires_at_utc",
                schema: "identity",
                table: "restricted_access_records",
                column: "expires_at_utc",
                filter: "expires_at_utc IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_restricted_access_records_issuance_attempt_id",
                schema: "identity",
                table: "restricted_access_records",
                column: "issuance_attempt_id");

            migrationBuilder.CreateIndex(
                name: "ix_restricted_access_records_replaces_record_id",
                schema: "identity",
                table: "restricted_access_records",
                column: "replaces_record_id",
                filter: "replaces_record_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_restricted_access_records_trusted_device_id",
                schema: "identity",
                table: "restricted_access_records",
                column: "trusted_device_id",
                filter: "trusted_device_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_restricted_access_records_user_scope_status",
                schema: "identity",
                table: "restricted_access_records",
                columns: new[] { "user_id", "application_scope", "issuance_status" });

            migrationBuilder.CreateIndex(
                name: "ux_restricted_access_records_user_application_scope_active",
                schema: "identity",
                table: "restricted_access_records",
                columns: new[] { "user_id", "application_scope" },
                unique: true,
                filter: "issuance_status IN ('Pending', 'Active')");

            migrationBuilder.CreateIndex(
                name: "ix_trusted_devices_user_id",
                schema: "identity",
                table: "trusted_devices",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ux_trusted_devices_user_device_uuid_active",
                schema: "identity",
                table: "trusted_devices",
                columns: new[] { "user_id", "device_uuid" },
                unique: true,
                filter: "is_revoked = FALSE");

            migrationBuilder.CreateIndex(
                name: "ux_trusted_devices_user_single_primary",
                schema: "identity",
                table: "trusted_devices",
                column: "user_id",
                unique: true,
                filter: "is_primary = TRUE AND is_revoked = FALSE");

            migrationBuilder.AddForeignKey(
                name: "FK_user_sessions_trusted_devices_trusted_device_id",
                schema: "identity",
                table: "user_sessions",
                column: "trusted_device_id",
                principalSchema: "identity",
                principalTable: "trusted_devices",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_user_sessions_trusted_devices_trusted_device_id",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.DropTable(
                name: "device_otp_send_logs",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "restricted_access_records",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "device_verification_challenges",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "trusted_devices",
                schema: "identity");

            migrationBuilder.DropIndex(
                name: "ix_user_sessions_trusted_device_id",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.DropIndex(
                name: "ux_user_sessions_user_application_scope_single_active_external",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.DropCheckConstraint(
                name: "chk_user_sessions_active_revoked_sync",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.DropCheckConstraint(
                name: "chk_user_sessions_device_binding",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.DropCheckConstraint(
                name: "chk_user_sessions_max_cap",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.DropCheckConstraint(
                name: "chk_user_sessions_replacement_consistency",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.DropColumn(
                name: "application_scope",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.DropColumn(
                name: "client_channel",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.DropColumn(
                name: "max_session_expires_at_utc",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.DropColumn(
                name: "replaced_at_utc",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.DropColumn(
                name: "replaced_by_device_name",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.DropColumn(
                name: "revoke_reason_code",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.DropColumn(
                name: "trusted_device_id",
                schema: "identity",
                table: "user_sessions");

            migrationBuilder.CreateIndex(
                name: "ix_user_sessions_user_id_active",
                schema: "identity",
                table: "user_sessions",
                column: "user_id",
                filter: "is_active = TRUE");
        }
    }
}
