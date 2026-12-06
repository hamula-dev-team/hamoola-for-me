using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AccountTypeSingleSourceOfTruth : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // 1. Data migration for user_profiles
            migrationBuilder.Sql(@"
                UPDATE user_management.user_profiles
                SET account_type = 'Commercial', profile_type = 'Commercial'
                WHERE account_type = 'ServiceRequester' AND requester_profile_type = 'CommercialRequester';

                UPDATE user_management.user_profiles
                SET account_type = 'Individual', profile_type = 'Individual'
                WHERE account_type = 'ServiceRequester';

                UPDATE user_management.user_profiles
                SET profile_type = account_type;
            ");

            // 2. Data migration for registration_processes
            migrationBuilder.Sql(@"
                UPDATE user_management.registration_processes
                SET account_type = 'Commercial'
                WHERE account_type = 'ServiceRequester' AND requester_profile_type = 'CommercialRequester';

                UPDATE user_management.registration_processes
                SET account_type = 'Individual'
                WHERE account_type = 'ServiceRequester';
            ");

            // 3. Data migration for verification_snapshots
            migrationBuilder.Sql(@"
                UPDATE user_management.verification_snapshots
                SET account_type = 'Individual'
                WHERE account_type = 'ServiceRequester';
            ");

            // 4. Drop obsolete requester_profile_type columns
            migrationBuilder.DropColumn(
                name: "requester_profile_type",
                schema: "user_management",
                table: "user_profiles");

            migrationBuilder.DropColumn(
                name: "requester_profile_type",
                schema: "user_management",
                table: "registration_processes");

            // 5. Add database check constraints enforcing Single Source of Truth
            migrationBuilder.Sql(@"
                ALTER TABLE user_management.user_profiles
                ADD CONSTRAINT ck_user_profiles_valid_account_type
                CHECK (account_type IN ('Individual', 'Commercial', 'Driver', 'TransportOffice', 'TransportCompany'));

                ALTER TABLE user_management.user_profiles
                ADD CONSTRAINT ck_user_profiles_profile_type_matches_account
                CHECK (profile_type = account_type);
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                ALTER TABLE user_management.user_profiles DROP CONSTRAINT IF EXISTS ck_user_profiles_valid_account_type;
                ALTER TABLE user_management.user_profiles DROP CONSTRAINT IF EXISTS ck_user_profiles_profile_type_matches_account;
            ");

            migrationBuilder.AddColumn<string>(
                name: "requester_profile_type",
                schema: "user_management",
                table: "user_profiles",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "requester_profile_type",
                schema: "user_management",
                table: "registration_processes",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);
        }
    }
}
