using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPayoutExternalReferenceUniqueIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                CREATE UNIQUE INDEX IF NOT EXISTS uq_pr_platform_ext_ref
                    ON finance.payout_requests (platform_financial_account_id, upper(btrim(external_payout_reference)))
                    WHERE external_payout_reference IS NOT NULL AND payout_status = 'Disbursed';
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP INDEX IF EXISTS finance.uq_pr_platform_ext_ref;");
        }
    }
}
