using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialFinanceBaseline : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Intentional baseline no-op:
            // The initial `finance` schema (tables, CHECK constraints, partial UNIQUE indexes,
            // and append-only ledger triggers) is established by SQL-First scripts
            // `04-init-finance.sql`, `10-alter-finance-provider-logo.sql`, and
            // `11-alter-provider-configs-audit-reason-and-seed-v1.sql`.
            // All subsequent schema changes on `finance.*` are real incremental EF Core migrations.
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Baseline migration cannot be automatically rolled back because it does not own baseline DDL.
        }
    }
}
