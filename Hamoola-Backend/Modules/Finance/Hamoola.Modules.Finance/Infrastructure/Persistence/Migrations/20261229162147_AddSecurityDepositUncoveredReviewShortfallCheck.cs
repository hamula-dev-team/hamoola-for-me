using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSecurityDepositUncoveredReviewShortfallCheck : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE finance.security_deposit_cases
                    ADD CONSTRAINT chk_sdc_uncovered_review_requires_shortfall CHECK (
                        uncovered_claim_review_status IS NULL OR shortfall_amount > 0
                    );
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE finance.security_deposit_cases
                    DROP CONSTRAINT IF EXISTS chk_sdc_uncovered_review_requires_shortfall;
                """);
        }
    }
}
