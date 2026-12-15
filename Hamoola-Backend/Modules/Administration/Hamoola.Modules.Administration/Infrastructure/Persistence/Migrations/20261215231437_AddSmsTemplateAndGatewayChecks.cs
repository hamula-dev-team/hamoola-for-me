using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSmsTemplateAndGatewayChecks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddCheckConstraint(
                name: "chk_system_settings_boolean_values",
                schema: "administration",
                table: "system_settings",
                sql: "value_type <> 'BOOLEAN' OR (value_text IN ('true', 'false') AND default_value_text IN ('true', 'false'))");

            migrationBuilder.AddCheckConstraint(
                name: "chk_system_settings_sms_gateway_url",
                schema: "administration",
                table: "system_settings",
                sql: "key <> 'identity.sms_gateway.base_url' OR value_text ~* '^https?://[^\\s/$.?#].[^\\s]*$'");

            migrationBuilder.AddCheckConstraint(
                name: "chk_system_settings_sms_template_has_code",
                schema: "administration",
                table: "system_settings",
                sql: "key NOT IN ('identity.otp.sms_template_ar', 'identity.otp.sms_template_en') OR position('{code}' in value_text) > 0");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "chk_system_settings_boolean_values",
                schema: "administration",
                table: "system_settings");

            migrationBuilder.DropCheckConstraint(
                name: "chk_system_settings_sms_gateway_url",
                schema: "administration",
                table: "system_settings");

            migrationBuilder.DropCheckConstraint(
                name: "chk_system_settings_sms_template_has_code",
                schema: "administration",
                table: "system_settings");
        }
    }
}
