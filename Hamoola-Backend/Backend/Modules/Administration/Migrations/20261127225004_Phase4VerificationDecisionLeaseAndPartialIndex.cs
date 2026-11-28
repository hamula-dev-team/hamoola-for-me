using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Administration.Migrations
{
    /// <inheritdoc />
    public partial class Phase4VerificationDecisionLeaseAndPartialIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "last_attempt_at_utc",
                schema: "administration",
                table: "verification_decisions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "lease_expires_at_utc",
                schema: "administration",
                table: "verification_decisions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "lease_owner",
                schema: "administration",
                table: "verification_decisions",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "lease_token",
                schema: "administration",
                table: "verification_decisions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "target_activity_kind",
                schema: "administration",
                table: "verification_decisions",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "target_draft_id",
                schema: "administration",
                table: "verification_decisions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<uint>(
                name: "xmin",
                schema: "administration",
                table: "verification_decisions",
                type: "xid",
                rowVersion: true,
                nullable: false,
                defaultValue: 0u);

            migrationBuilder.CreateIndex(
                name: "ix_verification_decisions_retry_queue",
                schema: "administration",
                table: "verification_decisions",
                columns: new[] { "processing_status", "is_exhausted", "next_retry_at_utc", "lease_expires_at_utc" });

            migrationBuilder.CreateIndex(
                name: "uq_verification_decisions_active_case",
                schema: "administration",
                table: "verification_decisions",
                column: "case_id",
                unique: true,
                filter: "processing_status IN ('PendingPromotion', 'PromotionFailed', 'PendingDraftReopen', 'DraftReopenFailed', 'RetryingUnderAdminOverride')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_verification_decisions_retry_queue",
                schema: "administration",
                table: "verification_decisions");

            migrationBuilder.DropIndex(
                name: "uq_verification_decisions_active_case",
                schema: "administration",
                table: "verification_decisions");

            migrationBuilder.DropColumn(
                name: "last_attempt_at_utc",
                schema: "administration",
                table: "verification_decisions");

            migrationBuilder.DropColumn(
                name: "lease_expires_at_utc",
                schema: "administration",
                table: "verification_decisions");

            migrationBuilder.DropColumn(
                name: "lease_owner",
                schema: "administration",
                table: "verification_decisions");

            migrationBuilder.DropColumn(
                name: "lease_token",
                schema: "administration",
                table: "verification_decisions");

            migrationBuilder.DropColumn(
                name: "target_activity_kind",
                schema: "administration",
                table: "verification_decisions");

            migrationBuilder.DropColumn(
                name: "target_draft_id",
                schema: "administration",
                table: "verification_decisions");

            migrationBuilder.DropColumn(
                name: "xmin",
                schema: "administration",
                table: "verification_decisions");
        }
    }
}
