using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Administration.Migrations
{
    /// <inheritdoc />
    public partial class NormalizeVerificationCaseAccountTypes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                UPDATE administration.verification_cases
                SET account_type = 'Individual'
                WHERE account_type = 'ServiceRequester';
            ");

            migrationBuilder.AddCheckConstraint(
                name: "ck_verification_cases_valid_account_type",
                schema: "administration",
                table: "verification_cases",
                sql: "account_type IN ('Individual', 'Commercial', 'Driver', 'TransportOffice', 'TransportCompany')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_verification_cases_valid_account_type",
                schema: "administration",
                table: "verification_cases");
        }
    }
}
