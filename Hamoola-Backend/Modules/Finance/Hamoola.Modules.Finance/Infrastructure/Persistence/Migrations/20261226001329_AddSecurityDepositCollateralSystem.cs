using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSecurityDepositCollateralSystem : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "security_deposit_balance",
                schema: "finance",
                table: "wallets",
                type: "numeric(20,4)",
                precision: 20,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "security_deposit_locked_amount",
                schema: "finance",
                table: "wallets",
                type: "numeric(20,4)",
                precision: 20,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "security_deposit_shortfall_amount",
                schema: "finance",
                table: "wallets",
                type: "numeric(20,4)",
                precision: 20,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.CreateTable(
                name: "security_deposit_cases",
                schema: "finance",
                columns: table => new
                {
                    case_id = table.Column<Guid>(type: "uuid", nullable: false),
                    case_reference = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    violator_owner_account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    harmed_owner_account_id = table.Column<Guid>(type: "uuid", nullable: true),
                    load_id = table.Column<Guid>(type: "uuid", nullable: true),
                    load_code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    currency_code = table.Column<string>(type: "char(3)", maxLength: 3, nullable: false),
                    policy_snapshot_json = table.Column<string>(type: "jsonb", nullable: false),
                    locked_amount = table.Column<decimal>(type: "numeric(20,4)", precision: 20, scale: 4, nullable: false),
                    compensation_amount = table.Column<decimal>(type: "numeric(20,4)", precision: 20, scale: 4, nullable: false),
                    penalty_amount = table.Column<decimal>(type: "numeric(20,4)", precision: 20, scale: 4, nullable: false),
                    shortfall_amount = table.Column<decimal>(type: "numeric(20,4)", precision: 20, scale: 4, nullable: false),
                    case_status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    decision_type = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true),
                    reason = table.Column<string>(type: "text", nullable: false),
                    decision_reason = table.Column<string>(type: "text", nullable: true),
                    evidence_ref = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    proposed_by_actor_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    proposed_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    resolved_by_actor_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    resolved_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_by_actor_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ledger_commit_id = table.Column<Guid>(type: "uuid", nullable: true),
                    edge_alert_sent_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    replenish_due_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    concurrency_version = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_security_deposit_cases", x => x.case_id);
                });

            migrationBuilder.CreateTable(
                name: "security_deposit_policies",
                schema: "finance",
                columns: table => new
                {
                    policy_id = table.Column<Guid>(type: "uuid", nullable: false),
                    actor_role_code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    currency_code = table.Column<string>(type: "char(3)", maxLength: 3, nullable: false),
                    enforcement_mode = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    required_amount = table.Column<decimal>(type: "numeric(20,4)", precision: 20, scale: 4, nullable: true),
                    reserve_rate_per_settlement = table.Column<decimal>(type: "numeric(6,4)", precision: 6, scale: 4, nullable: true),
                    replenish_grace_hours = table.Column<int>(type: "integer", nullable: true),
                    cooldown_release_hours = table.Column<int>(type: "integer", nullable: true),
                    slash_maker_checker_threshold = table.Column<decimal>(type: "numeric(20,4)", precision: 20, scale: 4, nullable: false),
                    policy_version = table.Column<int>(type: "integer", nullable: false),
                    effective_from_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    effective_to_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    audit_reason = table.Column<string>(type: "text", nullable: false),
                    created_by_actor_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_by_actor_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    concurrency_version = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_security_deposit_policies", x => x.policy_id);
                });

            migrationBuilder.CreateTable(
                name: "security_deposit_user_overrides",
                schema: "finance",
                columns: table => new
                {
                    override_id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    currency_code = table.Column<string>(type: "char(3)", maxLength: 3, nullable: false),
                    enforcement_mode = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true),
                    required_amount = table.Column<decimal>(type: "numeric(20,4)", precision: 20, scale: 4, nullable: true),
                    reserve_rate_per_settlement = table.Column<decimal>(type: "numeric(6,4)", precision: 6, scale: 4, nullable: true),
                    replenish_grace_hours = table.Column<int>(type: "integer", nullable: true),
                    cooldown_release_hours = table.Column<int>(type: "integer", nullable: true),
                    slash_maker_checker_threshold = table.Column<decimal>(type: "numeric(20,4)", precision: 20, scale: 4, nullable: true),
                    reason = table.Column<string>(type: "text", nullable: false),
                    effective_from_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    effective_to_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    approved_by_actor_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    concurrency_version = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_security_deposit_user_overrides", x => x.override_id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_sdc_status_currency",
                schema: "finance",
                table: "security_deposit_cases",
                columns: new[] { "case_status", "currency_code", "created_at_utc" });

            migrationBuilder.CreateIndex(
                name: "ix_sdc_violator_status",
                schema: "finance",
                table: "security_deposit_cases",
                columns: new[] { "violator_owner_account_id", "case_status", "created_at_utc" });

            migrationBuilder.CreateIndex(
                name: "uq_sdc_case_reference",
                schema: "finance",
                table: "security_deposit_cases",
                column: "case_reference",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_sdp_active_role_currency",
                schema: "finance",
                table: "security_deposit_policies",
                columns: new[] { "actor_role_code", "currency_code" },
                unique: true,
                filter: "is_active = true");

            migrationBuilder.CreateIndex(
                name: "uq_sdp_role_currency_version",
                schema: "finance",
                table: "security_deposit_policies",
                columns: new[] { "actor_role_code", "currency_code", "policy_version" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_sduo_active_owner_currency",
                schema: "finance",
                table: "security_deposit_user_overrides",
                columns: new[] { "owner_account_id", "currency_code" },
                unique: true,
                filter: "is_active = true");

            migrationBuilder.Sql("""
                ALTER TABLE finance.wallets DROP CONSTRAINT IF EXISTS chk_wallets_balances;
                ALTER TABLE finance.wallets ADD CONSTRAINT chk_wallets_balances CHECK (
                    available_balance >= 0
                    AND held_balance >= 0
                    AND security_deposit_balance >= 0
                    AND security_deposit_locked_amount >= 0
                    AND security_deposit_shortfall_amount >= 0
                    AND security_deposit_locked_amount <= security_deposit_balance
                );

                ALTER TABLE finance.ledger_commits DROP CONSTRAINT IF EXISTS chk_lc_commit_type;
                ALTER TABLE finance.ledger_commits ADD CONSTRAINT chk_lc_commit_type CHECK (commit_type IN (
                    'WalletTopUp', 'PublishPreHold', 'PublishPreHoldRelease',
                    'EscrowHold', 'EscrowRelease', 'EscrowCompensation', 'EscrowDisposition',
                    'PayoutHold', 'PayoutSettled', 'PayoutReleasedBack', 'Adjustment',
                    'TreasuryTransfer', 'TreasuryFunding',
                    'SecurityDepositLock', 'SecurityDepositRelease', 'SecurityDepositSlash'
                ));

                ALTER TABLE finance.ledger_entries DROP CONSTRAINT IF EXISTS chk_le_bucket;
                ALTER TABLE finance.ledger_entries ADD CONSTRAINT chk_le_bucket CHECK (
                    balance_bucket IN ('Available', 'Held', 'SecurityDeposit', 'NotApplicable')
                );

                ALTER TABLE finance.ledger_entries DROP CONSTRAINT IF EXISTS chk_le_bucket_wallet_pair;
                ALTER TABLE finance.ledger_entries ADD CONSTRAINT chk_le_bucket_wallet_pair CHECK (
                    (wallet_id IS NULL AND balance_bucket = 'NotApplicable')
                    OR (wallet_id IS NOT NULL AND balance_bucket IN ('Available', 'Held', 'SecurityDeposit'))
                );

                ALTER TABLE finance.security_deposit_policies
                    ADD CONSTRAINT chk_sdp_role CHECK (actor_role_code IN ('IndividualShipper', 'CommercialShipper', 'IndependentDriver', 'TransportPartner')),
                    ADD CONSTRAINT chk_sdp_currency CHECK (currency_code ~ '^[A-Z]{3}$'),
                    ADD CONSTRAINT chk_sdp_mode CHECK (enforcement_mode IN ('Exempt', 'OptionalBadge', 'FixedRequired', 'ProgressiveReserve')),
                    ADD CONSTRAINT chk_sdp_required_nonneg CHECK (required_amount IS NULL OR required_amount >= 0),
                    ADD CONSTRAINT chk_sdp_reserve_rate CHECK (reserve_rate_per_settlement IS NULL OR (reserve_rate_per_settlement > 0 AND reserve_rate_per_settlement <= 1)),
                    ADD CONSTRAINT chk_sdp_grace_nonneg CHECK (replenish_grace_hours IS NULL OR replenish_grace_hours >= 0),
                    ADD CONSTRAINT chk_sdp_cooldown_nonneg CHECK (cooldown_release_hours IS NULL OR cooldown_release_hours >= 0),
                    ADD CONSTRAINT chk_sdp_threshold_nonneg CHECK (slash_maker_checker_threshold >= 0),
                    ADD CONSTRAINT chk_sdp_version CHECK (policy_version >= 1 AND concurrency_version >= 1),
                    ADD CONSTRAINT chk_sdp_window CHECK (effective_to_utc IS NULL OR effective_to_utc > effective_from_utc);

                ALTER TABLE finance.security_deposit_user_overrides
                    ADD CONSTRAINT chk_sduo_currency CHECK (currency_code ~ '^[A-Z]{3}$'),
                    ADD CONSTRAINT chk_sduo_mode CHECK (enforcement_mode IS NULL OR enforcement_mode IN ('Exempt', 'OptionalBadge', 'FixedRequired', 'ProgressiveReserve')),
                    ADD CONSTRAINT chk_sduo_required_nonneg CHECK (required_amount IS NULL OR required_amount >= 0),
                    ADD CONSTRAINT chk_sduo_reserve_rate CHECK (reserve_rate_per_settlement IS NULL OR (reserve_rate_per_settlement > 0 AND reserve_rate_per_settlement <= 1)),
                    ADD CONSTRAINT chk_sduo_grace_nonneg CHECK (replenish_grace_hours IS NULL OR replenish_grace_hours >= 0),
                    ADD CONSTRAINT chk_sduo_cooldown_nonneg CHECK (cooldown_release_hours IS NULL OR cooldown_release_hours >= 0),
                    ADD CONSTRAINT chk_sduo_threshold_nonneg CHECK (slash_maker_checker_threshold IS NULL OR slash_maker_checker_threshold >= 0),
                    ADD CONSTRAINT chk_sduo_version CHECK (concurrency_version >= 1),
                    ADD CONSTRAINT chk_sduo_window CHECK (effective_to_utc IS NULL OR effective_to_utc > effective_from_utc);

                ALTER TABLE finance.security_deposit_cases
                    ADD CONSTRAINT chk_sdc_currency CHECK (currency_code ~ '^[A-Z]{3}$'),
                    ADD CONSTRAINT chk_sdc_status CHECK (case_status IN ('LockedForReview', 'PendingSuperAdminApproval', 'Settled', 'Released', 'Cancelled')),
                    ADD CONSTRAINT chk_sdc_decision CHECK (decision_type IS NULL OR decision_type IN ('Release', 'CompensateCounterparty', 'PlatformPenalty', 'Split')),
                    ADD CONSTRAINT chk_sdc_amounts_nonneg CHECK (locked_amount >= 0 AND compensation_amount >= 0 AND penalty_amount >= 0 AND shortfall_amount >= 0),
                    ADD CONSTRAINT chk_sdc_counterparty CHECK (harmed_owner_account_id IS NULL OR harmed_owner_account_id <> violator_owner_account_id),
                    ADD CONSTRAINT chk_sdc_version CHECK (concurrency_version >= 1);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE finance.ledger_entries DROP CONSTRAINT IF EXISTS chk_le_bucket_wallet_pair;
                ALTER TABLE finance.ledger_entries ADD CONSTRAINT chk_le_bucket_wallet_pair CHECK (
                    (wallet_id IS NULL AND balance_bucket = 'NotApplicable')
                    OR (wallet_id IS NOT NULL AND balance_bucket IN ('Available', 'Held'))
                );

                ALTER TABLE finance.ledger_entries DROP CONSTRAINT IF EXISTS chk_le_bucket;
                ALTER TABLE finance.ledger_entries ADD CONSTRAINT chk_le_bucket CHECK (
                    balance_bucket IN ('Available', 'Held', 'NotApplicable')
                );

                ALTER TABLE finance.ledger_commits DROP CONSTRAINT IF EXISTS chk_lc_commit_type;
                ALTER TABLE finance.ledger_commits ADD CONSTRAINT chk_lc_commit_type CHECK (commit_type IN (
                    'WalletTopUp', 'PublishPreHold', 'PublishPreHoldRelease',
                    'EscrowHold', 'EscrowRelease', 'EscrowCompensation', 'EscrowDisposition',
                    'PayoutHold', 'PayoutSettled', 'PayoutReleasedBack', 'Adjustment',
                    'TreasuryTransfer', 'TreasuryFunding'
                ));

                ALTER TABLE finance.wallets DROP CONSTRAINT IF EXISTS chk_wallets_balances;
                ALTER TABLE finance.wallets ADD CONSTRAINT chk_wallets_balances CHECK (
                    available_balance >= 0 AND held_balance >= 0
                );
                """);
            migrationBuilder.DropTable(
                name: "security_deposit_cases",
                schema: "finance");

            migrationBuilder.DropTable(
                name: "security_deposit_policies",
                schema: "finance");

            migrationBuilder.DropTable(
                name: "security_deposit_user_overrides",
                schema: "finance");

            migrationBuilder.DropColumn(
                name: "security_deposit_balance",
                schema: "finance",
                table: "wallets");

            migrationBuilder.DropColumn(
                name: "security_deposit_locked_amount",
                schema: "finance",
                table: "wallets");

            migrationBuilder.DropColumn(
                name: "security_deposit_shortfall_amount",
                schema: "finance",
                table: "wallets");
        }
    }
}
