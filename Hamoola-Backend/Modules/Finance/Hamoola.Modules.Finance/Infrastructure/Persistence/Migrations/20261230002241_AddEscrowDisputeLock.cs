using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddEscrowDisputeLock : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "dispute_lock_reason",
                schema: "finance",
                table: "escrow_operations",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "dispute_locked_at_utc",
                schema: "finance",
                table: "escrow_operations",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "dispute_locked_by_actor_user_id",
                schema: "finance",
                table: "escrow_operations",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "is_dispute_locked",
                schema: "finance",
                table: "escrow_operations",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "dispute_lock_reason",
                schema: "finance",
                table: "escrow_operations");

            migrationBuilder.DropColumn(
                name: "dispute_locked_at_utc",
                schema: "finance",
                table: "escrow_operations");

            migrationBuilder.DropColumn(
                name: "dispute_locked_by_actor_user_id",
                schema: "finance",
                table: "escrow_operations");

            migrationBuilder.DropColumn(
                name: "is_dispute_locked",
                schema: "finance",
                table: "escrow_operations");
        }
    }
}
