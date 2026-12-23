using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RenameDeletionRequestTimestampsToUtc : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "chk_account_deletion_requests_reviewed_after_requested",
                schema: "identity",
                table: "account_deletion_requests");

            migrationBuilder.RenameColumn(
                name: "reviewed_at",
                schema: "identity",
                table: "account_deletion_requests",
                newName: "reviewed_at_utc");

            migrationBuilder.RenameColumn(
                name: "requested_at",
                schema: "identity",
                table: "account_deletion_requests",
                newName: "requested_at_utc");

            migrationBuilder.AddCheckConstraint(
                name: "chk_account_deletion_requests_reviewed_after_requested",
                schema: "identity",
                table: "account_deletion_requests",
                sql: "reviewed_at_utc IS NULL OR reviewed_at_utc >= requested_at_utc");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "chk_account_deletion_requests_reviewed_after_requested",
                schema: "identity",
                table: "account_deletion_requests");

            migrationBuilder.RenameColumn(
                name: "reviewed_at_utc",
                schema: "identity",
                table: "account_deletion_requests",
                newName: "reviewed_at");

            migrationBuilder.RenameColumn(
                name: "requested_at_utc",
                schema: "identity",
                table: "account_deletion_requests",
                newName: "requested_at");

            migrationBuilder.AddCheckConstraint(
                name: "chk_account_deletion_requests_reviewed_after_requested",
                schema: "identity",
                table: "account_deletion_requests",
                sql: "reviewed_at IS NULL OR reviewed_at >= requested_at");
        }
    }
}
