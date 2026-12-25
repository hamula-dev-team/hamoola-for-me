using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddConfigCurrencyAndUserAccountUniqueIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "currency_code",
                schema: "finance",
                table: "financial_provider_configurations",
                type: "char(3)",
                maxLength: 3,
                nullable: true);

            migrationBuilder.Sql("""
                ALTER TABLE finance.financial_provider_configurations
                    DROP CONSTRAINT IF EXISTS chk_fpc_currency_code;
                ALTER TABLE finance.financial_provider_configurations
                    ADD CONSTRAINT chk_fpc_currency_code
                    CHECK (currency_code IS NULL OR currency_code ~ '^[A-Z]{3}$');

                CREATE UNIQUE INDEX IF NOT EXISTS uq_ufa_owner_provider_currency_ident_active
                    ON finance.user_financial_accounts (
                        owner_account_id,
                        financial_provider_id,
                        currency_code,
                        upper(btrim(account_number_or_identifier))
                    )
                    WHERE is_active = true;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP INDEX IF EXISTS finance.uq_ufa_owner_provider_currency_ident_active;
                ALTER TABLE finance.financial_provider_configurations
                    DROP CONSTRAINT IF EXISTS chk_fpc_currency_code;
                """);

            migrationBuilder.DropColumn(
                name: "currency_code",
                schema: "finance",
                table: "financial_provider_configurations");
        }
    }
}
