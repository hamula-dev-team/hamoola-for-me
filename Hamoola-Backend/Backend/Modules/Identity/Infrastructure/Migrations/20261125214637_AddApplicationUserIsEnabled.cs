using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Identity.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddApplicationUserIsEnabled : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                ALTER TABLE identity.""AspNetUsers""
                ADD COLUMN IF NOT EXISTS ""IsEnabled"" boolean NOT NULL DEFAULT TRUE;
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                ALTER TABLE identity.""AspNetUsers""
                DROP COLUMN IF EXISTS ""IsEnabled"";
            ");
        }
    }
}
