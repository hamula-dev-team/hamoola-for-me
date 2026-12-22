using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Staff.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddAdminEmployeeCodeSequence : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateSequence(
                name: "seq_admin_staff_employee_code",
                schema: "staff",
                startValue: 2L);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropSequence(
                name: "seq_admin_staff_employee_code",
                schema: "staff");
        }
    }
}
