using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Identity.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PhaseETransportCompanyAccountStatus : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "account_status",
                schema: "identity",
                table: "AspNetUsers",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.CreateIndex(
                name: "ix_aspnetusers_account_status",
                schema: "identity",
                table: "AspNetUsers",
                column: "account_status");

            migrationBuilder.AddCheckConstraint(
                name: "chk_aspnetusers_account_status_is_enabled_sync",
                schema: "identity",
                table: "AspNetUsers",
                sql: "(account_status = 3 AND \"IsEnabled\" = false) OR (account_status IN (1, 2) AND \"IsEnabled\" = true)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_aspnetusers_account_status",
                schema: "identity",
                table: "AspNetUsers");

            migrationBuilder.DropCheckConstraint(
                name: "chk_aspnetusers_account_status_is_enabled_sync",
                schema: "identity",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "account_status",
                schema: "identity",
                table: "AspNetUsers");
        }
    }
}
