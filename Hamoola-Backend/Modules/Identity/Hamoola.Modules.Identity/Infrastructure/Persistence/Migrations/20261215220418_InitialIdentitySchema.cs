using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialIdentitySchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "identity");

            migrationBuilder.CreateTable(
                name: "portals",
                schema: "identity",
                columns: table => new
                {
                    code = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    name_ar = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    name_en = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    portal_category = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    allowed_auth_method = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_portals", x => x.code);
                    table.CheckConstraint("chk_portals_auth_method", "allowed_auth_method IN ('NONE', 'PHONE', 'EMAIL_PASSWORD')");
                    table.CheckConstraint("chk_portals_category", "portal_category IN ('PUBLIC_INFO', 'TRANSACTIONAL', 'ADMIN')");
                    table.CheckConstraint("chk_portals_category_auth_consistency", "(portal_category = 'PUBLIC_INFO' AND allowed_auth_method = 'NONE') OR (portal_category = 'TRANSACTIONAL' AND allowed_auth_method = 'PHONE') OR (portal_category = 'ADMIN' AND allowed_auth_method = 'EMAIL_PASSWORD')");
                    table.CheckConstraint("chk_portals_code_format", "code ~ '^[A-Z][A-Z0-9_]{2,29}$'");
                    table.CheckConstraint("chk_portals_updated_after_created", "updated_at >= created_at");
                });

            migrationBuilder.CreateTable(
                name: "terms_versions",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    target_role = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    version_code = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    title_ar = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    title_en = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    content_ar = table.Column<string>(type: "text", nullable: false),
                    content_en = table.Column<string>(type: "text", nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    published_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    created_by_staff_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_terms_versions", x => x.id);
                    table.CheckConstraint("chk_terms_versions_target_role", "target_role IN ('SHIPPER', 'DRIVER', 'PARTNER')");
                    table.CheckConstraint("chk_terms_versions_text_non_empty", "length(btrim(title_ar)) > 0 AND length(btrim(title_en)) > 0 AND length(btrim(content_ar)) > 0 AND length(btrim(content_en)) > 0");
                    table.CheckConstraint("chk_terms_versions_updated_after_created", "updated_at >= created_at");
                    table.CheckConstraint("chk_terms_versions_version_non_empty", "length(btrim(version_code)) > 0 AND version_code = btrim(version_code)");
                });

            migrationBuilder.CreateTable(
                name: "users",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    country_code = table.Column<string>(type: "character varying(6)", maxLength: 6, nullable: false, defaultValue: "+967"),
                    phone_number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    password_hash = table.Column<string>(type: "text", nullable: true),
                    is_phone_verified = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    global_status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "ACTIVE"),
                    preferred_language = table.Column<string>(type: "character varying(5)", maxLength: 5, nullable: false, defaultValue: "ar"),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    email = table.Column<string>(type: "character varying(254)", maxLength: 254, nullable: true),
                    email_verified_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    primary_role = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    first_name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    second_name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    third_name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    last_name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    failed_login_attempts = table.Column<short>(type: "smallint", nullable: false, defaultValue: (short)0),
                    locked_until = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    last_login_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_users", x => x.id);
                    table.CheckConstraint("chk_users_country_code_format", "country_code ~ '^\\+[0-9]{1,4}$'");
                    table.CheckConstraint("chk_users_email_format", "email IS NULL OR (email = btrim(lower(email)) AND length(email) >= 5 AND length(email) <= 254 AND email ~ '^[^@\\s]+@[^@\\s.]+\\.[^@\\s]+$')");
                    table.CheckConstraint("chk_users_email_verified_consistency", "email_verified_at IS NULL OR (email IS NOT NULL AND email_verified_at >= created_at)");
                    table.CheckConstraint("chk_users_failed_login_attempts_non_negative", "failed_login_attempts >= 0");
                    table.CheckConstraint("chk_users_global_status", "global_status IN ('ACTIVE', 'LOCKED', 'BANNED')");
                    table.CheckConstraint("chk_users_last_login_after_created", "last_login_at IS NULL OR last_login_at >= created_at");
                    table.CheckConstraint("chk_users_locked_until_after_created", "locked_until IS NULL OR locked_until >= created_at");
                    table.CheckConstraint("chk_users_names_non_empty", "length(btrim(first_name)) >= 2 AND length(btrim(second_name)) >= 2 AND length(btrim(third_name)) >= 2 AND length(btrim(last_name)) >= 2 AND first_name = btrim(first_name) AND second_name = btrim(second_name) AND third_name = btrim(third_name) AND last_name = btrim(last_name)");
                    table.CheckConstraint("chk_users_phone_number_format", "(country_code = '+967' AND phone_number ~ '^(70|71|73|77|78)[0-9]{7}$') OR (country_code = '+968' AND phone_number ~ '^[0-9]{8}$') OR (country_code IN ('+966', '+971') AND phone_number ~ '^[0-9]{9}$') OR (country_code NOT IN ('+967', '+968', '+966', '+971') AND phone_number ~ '^[0-9]{8,12}$')");
                    table.CheckConstraint("chk_users_preferred_language", "preferred_language IN ('ar', 'en')");
                    table.CheckConstraint("chk_users_primary_role", "primary_role IN ('SHIPPER', 'DRIVER', 'PARTNER')");
                    table.CheckConstraint("chk_users_updated_after_created", "updated_at >= created_at");
                });

            migrationBuilder.CreateTable(
                name: "otp_verifications",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    portal_code = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    country_code = table.Column<string>(type: "character varying(6)", maxLength: 6, nullable: false, defaultValue: "+967"),
                    phone_number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    purpose = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    otp_code_hash = table.Column<string>(type: "text", nullable: false),
                    attempt_count = table.Column<short>(type: "smallint", nullable: false, defaultValue: (short)0),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    verified_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_otp_verifications", x => x.id);
                    table.CheckConstraint("chk_otp_attempt_count_non_negative", "attempt_count >= 0");
                    table.CheckConstraint("chk_otp_country_code_format", "country_code ~ '^\\+[0-9]{1,4}$'");
                    table.CheckConstraint("chk_otp_expires_after_created", "expires_at > created_at");
                    table.CheckConstraint("chk_otp_phone_number_format", "(country_code = '+967' AND phone_number ~ '^(70|71|73|77|78)[0-9]{7}$') OR (country_code = '+968' AND phone_number ~ '^[0-9]{8}$') OR (country_code IN ('+966', '+971') AND phone_number ~ '^[0-9]{9}$') OR (country_code NOT IN ('+967', '+968', '+966', '+971') AND phone_number ~ '^[0-9]{8,12}$')");
                    table.CheckConstraint("chk_otp_purpose", "purpose IN ('REGISTRATION', 'PASSWORD_RESET', 'PHONE_CHANGE')");
                    table.CheckConstraint("chk_otp_verified_after_created", "verified_at IS NULL OR verified_at >= created_at");
                    table.ForeignKey(
                        name: "fk_otp_verifications_portal",
                        column: x => x.portal_code,
                        principalSchema: "identity",
                        principalTable: "portals",
                        principalColumn: "code",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_otp_verifications_user",
                        column: x => x.user_id,
                        principalSchema: "identity",
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "user_portal_accounts",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    portal_code = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    account_type = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    verification_status = table.Column<string>(type: "character varying(25)", maxLength: 25, nullable: false, defaultValue: "UNVERIFIED"),
                    account_status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "ACTIVE"),
                    verified_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_user_portal_accounts", x => x.id);
                    table.CheckConstraint("chk_user_portal_accounts_account_status", "account_status IN ('ACTIVE', 'SUSPENDED', 'REVOKED')");
                    table.CheckConstraint("chk_user_portal_accounts_account_type", "account_type IN ('SHIPPER_INDIVIDUAL', 'SHIPPER_BUSINESS', 'DRIVER', 'DRIVER_INDEPENDENT', 'DRIVER_FLEET', 'TRANSPORT_PARTNER')");
                    table.CheckConstraint("chk_user_portal_accounts_portal_type_consistency", "(portal_code IN ('SHIPPER_APP', 'SHIPPER_WEB') AND account_type IN ('SHIPPER_INDIVIDUAL', 'SHIPPER_BUSINESS')) OR (portal_code = 'DRIVER_APP' AND ((account_type = 'DRIVER' AND verification_status IN ('UNVERIFIED', 'REJECTED')) OR account_type IN ('DRIVER_INDEPENDENT', 'DRIVER_FLEET'))) OR (portal_code = 'PARTNER_WEB' AND account_type = 'TRANSPORT_PARTNER')");
                    table.CheckConstraint("chk_user_portal_accounts_updated_after_created", "updated_at >= created_at");
                    table.CheckConstraint("chk_user_portal_accounts_verification_status", "verification_status IN ('UNVERIFIED', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED')");
                    table.CheckConstraint("chk_user_portal_accounts_verified_after_created", "verified_at IS NULL OR verified_at >= created_at");
                    table.CheckConstraint("chk_user_portal_accounts_verified_consistency", "(verification_status = 'VERIFIED' AND verified_at IS NOT NULL) OR (verification_status <> 'VERIFIED' AND verified_at IS NULL)");
                    table.ForeignKey(
                        name: "fk_user_portal_accounts_portal",
                        column: x => x.portal_code,
                        principalSchema: "identity",
                        principalTable: "portals",
                        principalColumn: "code",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_user_portal_accounts_user",
                        column: x => x.user_id,
                        principalSchema: "identity",
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "user_terms_acceptances",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    terms_version_id = table.Column<Guid>(type: "uuid", nullable: false),
                    accepted_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_user_terms_acceptances", x => x.id);
                    table.ForeignKey(
                        name: "fk_user_terms_acceptances_user",
                        column: x => x.user_id,
                        principalSchema: "identity",
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_user_terms_acceptances_version",
                        column: x => x.terms_version_id,
                        principalSchema: "identity",
                        principalTable: "terms_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "idx_otp_verifications_expires_at",
                schema: "identity",
                table: "otp_verifications",
                column: "expires_at",
                filter: "verified_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "idx_otp_verifications_lookup",
                schema: "identity",
                table: "otp_verifications",
                columns: new[] { "country_code", "phone_number", "portal_code", "created_at" },
                descending: new[] { false, false, false, true });

            migrationBuilder.CreateIndex(
                name: "ix_otp_verifications_portal_code",
                schema: "identity",
                table: "otp_verifications",
                column: "portal_code");

            migrationBuilder.CreateIndex(
                name: "ix_otp_verifications_user_id",
                schema: "identity",
                table: "otp_verifications",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "idx_terms_versions_created_by_staff",
                schema: "identity",
                table: "terms_versions",
                column: "created_by_staff_id");

            migrationBuilder.CreateIndex(
                name: "uq_terms_versions_one_active_per_role",
                schema: "identity",
                table: "terms_versions",
                column: "target_role",
                unique: true,
                filter: "is_active = true");

            migrationBuilder.CreateIndex(
                name: "uq_terms_versions_role_version",
                schema: "identity",
                table: "terms_versions",
                columns: new[] { "target_role", "version_code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_user_portal_accounts_portal_code",
                schema: "identity",
                table: "user_portal_accounts",
                column: "portal_code");

            migrationBuilder.CreateIndex(
                name: "uq_user_portal_accounts_one_per_user",
                schema: "identity",
                table: "user_portal_accounts",
                column: "user_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_user_terms_acceptances_terms_version_id",
                schema: "identity",
                table: "user_terms_acceptances",
                column: "terms_version_id");

            migrationBuilder.CreateIndex(
                name: "uq_user_terms_acceptances_user_version",
                schema: "identity",
                table: "user_terms_acceptances",
                columns: new[] { "user_id", "terms_version_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_users_country_phone",
                schema: "identity",
                table: "users",
                columns: new[] { "country_code", "phone_number" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_users_email_lower",
                schema: "identity",
                table: "users",
                column: "email",
                unique: true,
                filter: "email IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "otp_verifications",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "user_portal_accounts",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "user_terms_acceptances",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "portals",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "users",
                schema: "identity");

            migrationBuilder.DropTable(
                name: "terms_versions",
                schema: "identity");
        }
    }
}
