using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPrimaryDeviceAndDeviceVerificationOtp : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "chk_otp_purpose",
                schema: "identity",
                table: "otp_verifications");

            migrationBuilder.AddColumn<string>(
                name: "primary_device_id",
                schema: "identity",
                table: "users",
                type: "character varying(128)",
                maxLength: 128,
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "chk_otp_purpose",
                schema: "identity",
                table: "otp_verifications",
                sql: "purpose IN ('REGISTRATION', 'PASSWORD_RESET', 'PHONE_CHANGE', 'DEVICE_VERIFICATION')");

            migrationBuilder.Sql("""
                CREATE OR REPLACE FUNCTION identity.validate_otp_verification()
                 RETURNS trigger
                 LANGUAGE plpgsql
                AS $function$
                DECLARE
                    v_portal_category VARCHAR(20);
                    v_allowed_auth_method VARCHAR(20);
                    v_portal_active BOOLEAN;
                    v_expected_role VARCHAR(20);
                    v_existing_user_id UUID;
                    v_existing_role VARCHAR(20);
                    v_target_user_role VARCHAR(20);
                BEGIN
                    NEW.portal_code  := upper(btrim(NEW.portal_code));
                    NEW.country_code := btrim(NEW.country_code);
                    NEW.phone_number := btrim(NEW.phone_number);
                    NEW.purpose      := upper(btrim(NEW.purpose));

                    SELECT portal_category, allowed_auth_method, is_active
                    INTO v_portal_category, v_allowed_auth_method, v_portal_active
                    FROM identity.portals
                    WHERE code = NEW.portal_code;

                    IF NOT FOUND OR NOT v_portal_active OR v_portal_category <> 'TRANSACTIONAL' OR v_allowed_auth_method <> 'PHONE' THEN
                        RAISE EXCEPTION 'Portal % is not an active TRANSACTIONAL PHONE portal', NEW.portal_code;
                    END IF;

                    v_expected_role := CASE NEW.portal_code
                        WHEN 'SHIPPER_APP' THEN 'SHIPPER'
                        WHEN 'SHIPPER_WEB' THEN 'SHIPPER'
                        WHEN 'DRIVER_APP'  THEN 'DRIVER'
                        WHEN 'PARTNER_WEB' THEN 'PARTNER'
                        ELSE NULL
                    END;

                    IF v_expected_role IS NULL THEN
                        RAISE EXCEPTION 'Portal % does not map to an external transactional role', NEW.portal_code;
                    END IF;

                    IF NEW.purpose = 'REGISTRATION' THEN
                        SELECT id, primary_role
                        INTO v_existing_user_id, v_existing_role
                        FROM identity.users
                        WHERE country_code = NEW.country_code
                          AND phone_number = NEW.phone_number
                          AND global_status <> 'DELETED';

                        IF FOUND AND v_existing_role <> v_expected_role THEN
                            RAISE EXCEPTION 'Phone % % already belongs to role %, cannot start REGISTRATION on portal % (role %)',
                                NEW.country_code, NEW.phone_number, v_existing_role, NEW.portal_code, v_expected_role;
                        END IF;
                    END IF;

                    IF NEW.purpose IN ('PASSWORD_RESET', 'PHONE_CHANGE', 'DEVICE_VERIFICATION') AND NEW.user_id IS NULL THEN
                        RAISE EXCEPTION 'user_id is required for OTP purpose %', NEW.purpose;
                    END IF;

                    IF NEW.user_id IS NOT NULL THEN
                        SELECT primary_role
                        INTO v_target_user_role
                        FROM identity.users
                        WHERE id = NEW.user_id;

                        IF NOT FOUND THEN
                            RAISE EXCEPTION 'User % not found for OTP verification', NEW.user_id;
                        END IF;

                        IF v_target_user_role <> v_expected_role THEN
                            RAISE EXCEPTION 'User % primary_role (%) does not match portal % role (%)',
                                NEW.user_id, v_target_user_role, NEW.portal_code, v_expected_role;
                        END IF;
                    END IF;

                    RETURN NEW;
                END;
                $function$;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "chk_otp_purpose",
                schema: "identity",
                table: "otp_verifications");

            migrationBuilder.DropColumn(
                name: "primary_device_id",
                schema: "identity",
                table: "users");

            migrationBuilder.AddCheckConstraint(
                name: "chk_otp_purpose",
                schema: "identity",
                table: "otp_verifications",
                sql: "purpose IN ('REGISTRATION', 'PASSWORD_RESET', 'PHONE_CHANGE')");
        }
    }
}
