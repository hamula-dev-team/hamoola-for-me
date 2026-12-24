using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddUserFinancialAccountProofAndGovernance : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "disable_reason",
                schema: "finance",
                table: "user_financial_accounts",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "disabled_at_utc",
                schema: "finance",
                table: "user_financial_accounts",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "disabled_by_actor_user_id",
                schema: "finance",
                table: "user_financial_accounts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ownership_relation",
                schema: "finance",
                table: "user_financial_accounts",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "RegisteredOwner");

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "payout_eligible_after_utc",
                schema: "finance",
                table: "user_financial_accounts",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "proof_attachment_key",
                schema: "finance",
                table: "user_financial_accounts",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "proof_document_type",
                schema: "finance",
                table: "user_financial_accounts",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "proof_submitted_at_utc",
                schema: "finance",
                table: "user_financial_accounts",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "updated_by_actor_user_id",
                schema: "finance",
                table: "user_financial_accounts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "verification_method",
                schema: "finance",
                table: "user_financial_accounts",
                type: "character varying(32)",
                maxLength: 32,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "verification_notes",
                schema: "finance",
                table: "user_financial_accounts",
                type: "text",
                nullable: true);

            migrationBuilder.Sql("""
                ALTER TABLE finance.user_financial_accounts
                    ADD CONSTRAINT chk_ufa_ownership_relation CHECK (
                        ownership_relation IN ('Company', 'RegisteredOwner')
                    );

                ALTER TABLE finance.user_financial_accounts
                    ADD CONSTRAINT chk_ufa_verification_method CHECK (
                        verification_method IS NULL OR verification_method IN (
                            'DocumentProof', 'PhoneAndIdentityMatch', 'MicroTransfer', 'AutomatedApi'
                        )
                    );

                ALTER TABLE finance.user_financial_accounts
                    ADD CONSTRAINT chk_ufa_proof_document_type CHECK (
                        proof_document_type IS NULL OR proof_document_type IN (
                            'BankAppScreenshot', 'BankStatement', 'BankLetter',
                            'DepositSlip', 'WalletProfileScreenshot', 'NationalIdMatch'
                        )
                    );

                CREATE INDEX IF NOT EXISTS ix_ufa_provider_identifier_lookup
                    ON finance.user_financial_accounts (
                        financial_provider_id, currency_code, upper(btrim(account_number_or_identifier))
                    )
                    WHERE is_active = true;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP INDEX IF EXISTS finance.ix_ufa_provider_identifier_lookup;
                ALTER TABLE finance.user_financial_accounts DROP CONSTRAINT IF EXISTS chk_ufa_proof_document_type;
                ALTER TABLE finance.user_financial_accounts DROP CONSTRAINT IF EXISTS chk_ufa_verification_method;
                ALTER TABLE finance.user_financial_accounts DROP CONSTRAINT IF EXISTS chk_ufa_ownership_relation;
                """);

            migrationBuilder.DropColumn(
                name: "disable_reason",
                schema: "finance",
                table: "user_financial_accounts");

            migrationBuilder.DropColumn(
                name: "disabled_at_utc",
                schema: "finance",
                table: "user_financial_accounts");

            migrationBuilder.DropColumn(
                name: "disabled_by_actor_user_id",
                schema: "finance",
                table: "user_financial_accounts");

            migrationBuilder.DropColumn(
                name: "ownership_relation",
                schema: "finance",
                table: "user_financial_accounts");

            migrationBuilder.DropColumn(
                name: "payout_eligible_after_utc",
                schema: "finance",
                table: "user_financial_accounts");

            migrationBuilder.DropColumn(
                name: "proof_attachment_key",
                schema: "finance",
                table: "user_financial_accounts");

            migrationBuilder.DropColumn(
                name: "proof_document_type",
                schema: "finance",
                table: "user_financial_accounts");

            migrationBuilder.DropColumn(
                name: "proof_submitted_at_utc",
                schema: "finance",
                table: "user_financial_accounts");

            migrationBuilder.DropColumn(
                name: "updated_by_actor_user_id",
                schema: "finance",
                table: "user_financial_accounts");

            migrationBuilder.DropColumn(
                name: "verification_method",
                schema: "finance",
                table: "user_financial_accounts");

            migrationBuilder.DropColumn(
                name: "verification_notes",
                schema: "finance",
                table: "user_financial_accounts");
        }
    }
}
