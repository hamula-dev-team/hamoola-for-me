using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSecurityDepositReplenishmentWindowAndUncoveredReview : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "replenishment_due_at_utc",
                schema: "finance",
                table: "wallets",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "replenishment_started_at_utc",
                schema: "finance",
                table: "wallets",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "uncovered_claim_review_days",
                schema: "finance",
                table: "security_deposit_policies",
                type: "integer",
                nullable: false,
                defaultValue: 14);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "uncovered_claim_review_due_at_utc",
                schema: "finance",
                table: "security_deposit_cases",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "uncovered_claim_review_notes",
                schema: "finance",
                table: "security_deposit_cases",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "uncovered_claim_review_status",
                schema: "finance",
                table: "security_deposit_cases",
                type: "character varying(32)",
                maxLength: 32,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_sdc_uncovered_pending",
                schema: "finance",
                table: "security_deposit_cases",
                columns: new[] { "violator_owner_account_id", "currency_code", "uncovered_claim_review_due_at_utc" },
                filter: "shortfall_amount > 0 AND uncovered_claim_review_status = 'PendingReview'");

            migrationBuilder.Sql("""
                ALTER TABLE finance.wallets
                    ADD CONSTRAINT chk_wallets_replenishment_window CHECK (
                        (replenishment_started_at_utc IS NULL AND replenishment_due_at_utc IS NULL)
                        OR (
                            replenishment_started_at_utc IS NOT NULL
                            AND replenishment_due_at_utc IS NOT NULL
                            AND replenishment_due_at_utc >= replenishment_started_at_utc
                        )
                    );

                ALTER TABLE finance.security_deposit_policies
                    ADD CONSTRAINT chk_sdp_uncovered_review_days CHECK (
                        uncovered_claim_review_days >= 1 AND uncovered_claim_review_days <= 365
                    );

                ALTER TABLE finance.security_deposit_cases
                    ADD CONSTRAINT chk_sdc_uncovered_review_status CHECK (
                        uncovered_claim_review_status IS NULL
                        OR uncovered_claim_review_status IN ('PendingReview', 'AcknowledgedExternal', 'Waived', 'Closed')
                    ),
                    ADD CONSTRAINT chk_sdc_uncovered_review_due CHECK (
                        (uncovered_claim_review_status IS NULL AND uncovered_claim_review_due_at_utc IS NULL)
                        OR (
                            uncovered_claim_review_status IS NOT NULL
                            AND uncovered_claim_review_status = 'PendingReview'
                            AND uncovered_claim_review_due_at_utc IS NOT NULL
                            AND shortfall_amount > 0
                        )
                        OR (
                            uncovered_claim_review_status IS NOT NULL
                            AND uncovered_claim_review_status IN ('AcknowledgedExternal', 'Waived', 'Closed')
                        )
                    );
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE finance.security_deposit_cases
                    DROP CONSTRAINT IF EXISTS chk_sdc_uncovered_review_due,
                    DROP CONSTRAINT IF EXISTS chk_sdc_uncovered_review_status;

                ALTER TABLE finance.security_deposit_policies
                    DROP CONSTRAINT IF EXISTS chk_sdp_uncovered_review_days;

                ALTER TABLE finance.wallets
                    DROP CONSTRAINT IF EXISTS chk_wallets_replenishment_window;
                """);

            migrationBuilder.DropIndex(
                name: "ix_sdc_uncovered_pending",
                schema: "finance",
                table: "security_deposit_cases");

            migrationBuilder.DropColumn(
                name: "replenishment_due_at_utc",
                schema: "finance",
                table: "wallets");

            migrationBuilder.DropColumn(
                name: "replenishment_started_at_utc",
                schema: "finance",
                table: "wallets");

            migrationBuilder.DropColumn(
                name: "uncovered_claim_review_days",
                schema: "finance",
                table: "security_deposit_policies");

            migrationBuilder.DropColumn(
                name: "uncovered_claim_review_due_at_utc",
                schema: "finance",
                table: "security_deposit_cases");

            migrationBuilder.DropColumn(
                name: "uncovered_claim_review_notes",
                schema: "finance",
                table: "security_deposit_cases");

            migrationBuilder.DropColumn(
                name: "uncovered_claim_review_status",
                schema: "finance",
                table: "security_deposit_cases");
        }
    }
}
