using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Identity.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Feat_Cand001_OtpSendLogReservationLifecycle : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "reservation_expires_at_utc",
                schema: "identity",
                table: "otp_send_logs",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "status",
                schema: "identity",
                table: "otp_send_logs",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Succeeded");

            migrationBuilder.CreateIndex(
                name: "ix_otp_send_logs_phone_number_status_sent_at_utc",
                schema: "identity",
                table: "otp_send_logs",
                columns: new[] { "phone_number", "status", "sent_at_utc" });

            migrationBuilder.AddCheckConstraint(
                name: "ck_otp_send_logs_valid_status",
                schema: "identity",
                table: "otp_send_logs",
                sql: "status IN ('Reserved', 'Succeeded', 'FailedReleased')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_otp_send_logs_phone_number_status_sent_at_utc",
                schema: "identity",
                table: "otp_send_logs");

            migrationBuilder.DropCheckConstraint(
                name: "ck_otp_send_logs_valid_status",
                schema: "identity",
                table: "otp_send_logs");

            migrationBuilder.DropColumn(
                name: "reservation_expires_at_utc",
                schema: "identity",
                table: "otp_send_logs");

            migrationBuilder.DropColumn(
                name: "status",
                schema: "identity",
                table: "otp_send_logs");
        }
    }
}
