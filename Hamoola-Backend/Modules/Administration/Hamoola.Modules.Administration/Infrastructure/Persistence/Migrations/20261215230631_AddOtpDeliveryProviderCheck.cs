using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddOtpDeliveryProviderCheck : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddCheckConstraint(
                name: "chk_system_settings_otp_delivery_provider",
                schema: "administration",
                table: "system_settings",
                sql: "key <> 'identity.otp.delivery_provider' OR value_text IN ('DEV_PREVIEW', 'ANDROID_SMS_GATEWAY')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "chk_system_settings_otp_delivery_provider",
                schema: "administration",
                table: "system_settings");
        }
    }
}
