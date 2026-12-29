using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTreasurySnapshotCurrencyForeignKey : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Preserves the cross-schema catalog FK (ADR-DB-001) that previously existed only in
            // 04-init-finance.sql section 17 and was omitted from 20261225174601_AddTreasuryReconciliationAndOperations.
            // Applied as an additive migration instead of modifying the historical applied migration.
            migrationBuilder.Sql("""
                ALTER TABLE finance.treasury_reconciliation_snapshots
                    ADD CONSTRAINT fk_trs_currency FOREIGN KEY (currency_code)
                        REFERENCES administration.currencies (currency_code) ON DELETE RESTRICT;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE finance.treasury_reconciliation_snapshots
                    DROP CONSTRAINT IF EXISTS fk_trs_currency;
                """);
        }
    }
}
