using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTreasuryReconciliationAndOperations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "treasury_reconciliation_snapshots",
                schema: "finance",
                columns: table => new
                {
                    snapshot_id = table.Column<Guid>(type: "uuid", nullable: false),
                    platform_account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    currency_code = table.Column<string>(type: "char(3)", maxLength: 3, nullable: false),
                    ledger_balance_at_check = table.Column<decimal>(type: "numeric(20,4)", precision: 20, scale: 4, nullable: false),
                    actual_reported_balance = table.Column<decimal>(type: "numeric(20,4)", precision: 20, scale: 4, nullable: false),
                    variance_amount = table.Column<decimal>(type: "numeric(20,4)", precision: 20, scale: 4, nullable: false),
                    reconciliation_status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    statement_reference = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                    notes = table.Column<string>(type: "text", nullable: true),
                    checked_by_actor_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    checked_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_treasury_reconciliation_snapshots", x => x.snapshot_id);
                    table.ForeignKey(
                        name: "fk_treasury_reconciliation_snapshots_platform_financial_accoun",
                        column: x => x.platform_account_id,
                        principalSchema: "finance",
                        principalTable: "platform_financial_accounts",
                        principalColumn: "platform_account_id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_trs_account_checked_at",
                schema: "finance",
                table: "treasury_reconciliation_snapshots",
                columns: new[] { "platform_account_id", "checked_at_utc" });

            migrationBuilder.CreateIndex(
                name: "ix_trs_currency_checked_at",
                schema: "finance",
                table: "treasury_reconciliation_snapshots",
                columns: new[] { "currency_code", "checked_at_utc" });

            migrationBuilder.Sql("""
                ALTER TABLE finance.ledger_commits DROP CONSTRAINT IF EXISTS chk_lc_commit_type;
                ALTER TABLE finance.ledger_commits ADD CONSTRAINT chk_lc_commit_type CHECK (commit_type IN (
                    'WalletTopUp', 'PublishPreHold', 'PublishPreHoldRelease',
                    'EscrowHold', 'EscrowRelease', 'EscrowCompensation', 'EscrowDisposition',
                    'PayoutHold', 'PayoutSettled', 'PayoutReleasedBack', 'Adjustment',
                    'TreasuryTransfer', 'TreasuryFunding'
                ));

                ALTER TABLE finance.treasury_reconciliation_snapshots
                    ADD CONSTRAINT chk_trs_actual_nonneg CHECK (actual_reported_balance >= 0),
                    ADD CONSTRAINT chk_trs_status CHECK (reconciliation_status IN ('Matched', 'Discrepancy'));

                CREATE OR REPLACE FUNCTION finance.fn_prevent_treasury_snapshot_mutation()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $$
                BEGIN
                    RAISE EXCEPTION 'TreasuryReconciliationSnapshot % is append-only; % operations are forbidden.', OLD.snapshot_id, TG_OP;
                END;
                $$;

                DROP TRIGGER IF EXISTS trg_treasury_snapshots_immutable ON finance.treasury_reconciliation_snapshots;
                CREATE TRIGGER trg_treasury_snapshots_immutable
                    BEFORE UPDATE OR DELETE ON finance.treasury_reconciliation_snapshots
                    FOR EACH ROW
                    EXECUTE FUNCTION finance.fn_prevent_treasury_snapshot_mutation();
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP TRIGGER IF EXISTS trg_treasury_snapshots_immutable ON finance.treasury_reconciliation_snapshots;
                DROP FUNCTION IF EXISTS finance.fn_prevent_treasury_snapshot_mutation();
                ALTER TABLE finance.ledger_commits DROP CONSTRAINT IF EXISTS chk_lc_commit_type;
                ALTER TABLE finance.ledger_commits ADD CONSTRAINT chk_lc_commit_type CHECK (commit_type IN (
                    'WalletTopUp', 'PublishPreHold', 'PublishPreHoldRelease',
                    'EscrowHold', 'EscrowRelease', 'EscrowCompensation', 'EscrowDisposition',
                    'PayoutHold', 'PayoutSettled', 'PayoutReleasedBack', 'Adjustment'
                ));
                """);

            migrationBuilder.DropTable(
                name: "treasury_reconciliation_snapshots",
                schema: "finance");
        }
    }
}
