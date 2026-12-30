using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AllowDriverUnderReviewInPortalTypeConsistency : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "chk_user_portal_accounts_portal_type_consistency",
                schema: "identity",
                table: "user_portal_accounts");

            migrationBuilder.AddCheckConstraint(
                name: "chk_user_portal_accounts_portal_type_consistency",
                schema: "identity",
                table: "user_portal_accounts",
                sql: "(portal_code IN ('SHIPPER_APP', 'SHIPPER_WEB') AND account_type IN ('SHIPPER_INDIVIDUAL', 'SHIPPER_BUSINESS')) OR (portal_code = 'DRIVER_APP' AND ((account_type = 'DRIVER' AND verification_status IN ('UNVERIFIED', 'UNDER_REVIEW', 'REJECTED')) OR account_type IN ('DRIVER_INDEPENDENT', 'DRIVER_FLEET'))) OR (portal_code = 'PARTNER_WEB' AND account_type = 'TRANSPORT_PARTNER')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "chk_user_portal_accounts_portal_type_consistency",
                schema: "identity",
                table: "user_portal_accounts");

            migrationBuilder.AddCheckConstraint(
                name: "chk_user_portal_accounts_portal_type_consistency",
                schema: "identity",
                table: "user_portal_accounts",
                sql: "(portal_code IN ('SHIPPER_APP', 'SHIPPER_WEB') AND account_type IN ('SHIPPER_INDIVIDUAL', 'SHIPPER_BUSINESS')) OR (portal_code = 'DRIVER_APP' AND ((account_type = 'DRIVER' AND verification_status IN ('UNVERIFIED', 'REJECTED')) OR account_type IN ('DRIVER_INDEPENDENT', 'DRIVER_FLEET'))) OR (portal_code = 'PARTNER_WEB' AND account_type = 'TRANSPORT_PARTNER')");
        }
    }
}
