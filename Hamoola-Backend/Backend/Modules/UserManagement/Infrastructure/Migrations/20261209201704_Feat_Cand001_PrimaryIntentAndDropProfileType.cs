using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Feat_Cand001_PrimaryIntentAndDropProfileType : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // 1. Pre-Check Guard: fail fast with conflicting values without modifying/deleting any rows.
            migrationBuilder.Sql(@"
DO $$
DECLARE
    bad_profiles_cnt bigint;
    bad_profiles_vals text;
    bad_reg_acct_cnt bigint;
    bad_reg_acct_vals text;
    bad_reg_status_cnt bigint;
    bad_reg_status_vals text;
BEGIN
    SELECT count(*), string_agg(DISTINCT account_type, ', ')
      INTO bad_profiles_cnt, bad_profiles_vals
      FROM user_management.user_profiles
     WHERE account_type IS NULL
        OR account_type NOT IN ('Shipper', 'Driver', 'TransportPartner');

    IF bad_profiles_cnt > 0 THEN
        RAISE EXCEPTION 'Pre-Check Guard failed on user_management.user_profiles.account_type: % incompatible row(s) with values [%]',
            bad_profiles_cnt, COALESCE(bad_profiles_vals, '<NULL>');
    END IF;

    SELECT count(*), string_agg(DISTINCT account_type, ', ')
      INTO bad_reg_acct_cnt, bad_reg_acct_vals
      FROM user_management.registration_processes
     WHERE account_type IS NULL
        OR account_type NOT IN ('Shipper', 'Driver', 'TransportPartner');

    IF bad_reg_acct_cnt > 0 THEN
        RAISE EXCEPTION 'Pre-Check Guard failed on user_management.registration_processes.account_type: % incompatible row(s) with values [%]',
            bad_reg_acct_cnt, COALESCE(bad_reg_acct_vals, '<NULL>');
    END IF;

    SELECT count(*), string_agg(DISTINCT status, ', ')
      INTO bad_reg_status_cnt, bad_reg_status_vals
      FROM user_management.registration_processes
     WHERE status IS NULL
        OR status NOT IN (
            'PendingVerification', 'Verified', 'PendingIdentityCreation',
            'IdentityCreated', 'PendingProfileCreation', 'RetryPending',
            'Completed', 'Failed', 'Cancelled', 'Expired');

    IF bad_reg_status_cnt > 0 THEN
        RAISE EXCEPTION 'Pre-Check Guard failed on user_management.registration_processes.status: % incompatible row(s) with values [%]',
            bad_reg_status_cnt, COALESCE(bad_reg_status_vals, '<NULL>');
    END IF;
END $$;");

            // 2. Drop profile_type matching constraint and column.
            migrationBuilder.Sql(@"
ALTER TABLE user_management.user_profiles
    DROP CONSTRAINT IF EXISTS ck_user_profiles_profile_type_matches_account;");

            migrationBuilder.DropColumn(
                name: "profile_type",
                schema: "user_management",
                table: "user_profiles");

            // 3. Narrow account_type check constraints to PrimaryIntent values.
            migrationBuilder.Sql(@"
ALTER TABLE user_management.user_profiles
    DROP CONSTRAINT IF EXISTS ck_user_profiles_valid_account_type;
ALTER TABLE user_management.user_profiles
    ADD CONSTRAINT ck_user_profiles_valid_account_type
    CHECK (account_type IN ('Shipper', 'Driver', 'TransportPartner'));

ALTER TABLE user_management.registration_processes
    DROP CONSTRAINT IF EXISTS ck_registration_processes_valid_account_type;
ALTER TABLE user_management.registration_processes
    ADD CONSTRAINT ck_registration_processes_valid_account_type
    CHECK (account_type IN ('Shipper', 'Driver', 'TransportPartner'));");

            // 4. Add approved 10-state check constraint on registration_processes.status.
            migrationBuilder.Sql(@"
ALTER TABLE user_management.registration_processes
    DROP CONSTRAINT IF EXISTS ck_registration_processes_valid_status;
ALTER TABLE user_management.registration_processes
    ADD CONSTRAINT ck_registration_processes_valid_status
    CHECK (status IN (
        'PendingVerification', 'Verified', 'PendingIdentityCreation',
        'IdentityCreated', 'PendingProfileCreation', 'RetryPending',
        'Completed', 'Failed', 'Cancelled', 'Expired'));");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
ALTER TABLE user_management.registration_processes
    DROP CONSTRAINT IF EXISTS ck_registration_processes_valid_status;");

            migrationBuilder.Sql(@"
ALTER TABLE user_management.user_profiles
    DROP CONSTRAINT IF EXISTS ck_user_profiles_valid_account_type;
ALTER TABLE user_management.user_profiles
    ADD CONSTRAINT ck_user_profiles_valid_account_type
    CHECK (account_type IN ('Customer', 'IndividualMerchant', 'CompanyMerchant', 'Driver', 'TransportOffice', 'TransportCompany'));

ALTER TABLE user_management.registration_processes
    DROP CONSTRAINT IF EXISTS ck_registration_processes_valid_account_type;
ALTER TABLE user_management.registration_processes
    ADD CONSTRAINT ck_registration_processes_valid_account_type
    CHECK (account_type IN ('Customer', 'IndividualMerchant', 'CompanyMerchant', 'Driver', 'TransportOffice', 'TransportCompany'));");

            migrationBuilder.AddColumn<string>(
                name: "profile_type",
                schema: "user_management",
                table: "user_profiles",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.Sql(@"
UPDATE user_management.user_profiles SET profile_type = account_type;
ALTER TABLE user_management.user_profiles ALTER COLUMN profile_type SET NOT NULL;
ALTER TABLE user_management.user_profiles
    ADD CONSTRAINT ck_user_profiles_profile_type_matches_account
    CHECK (profile_type = account_type);");
        }
    }
}
