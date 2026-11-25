using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.UserManagement.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Phase3DraftManagementSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "file_name",
                schema: "user_management",
                table: "verification_snapshot_documents",
                type: "character varying(255)",
                maxLength: 255,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<long>(
                name: "file_size_bytes",
                schema: "user_management",
                table: "verification_snapshot_documents",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<string>(
                name: "mime_type",
                schema: "user_management",
                table: "verification_snapshot_documents",
                type: "character varying(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "application/octet-stream");

            migrationBuilder.CreateIndex(
                name: "ix_profile_documents_user_profile_id_document_type_active",
                schema: "user_management",
                table: "profile_documents",
                columns: new[] { "user_profile_id", "document_type" },
                unique: true,
                filter: "document_status != 'Superseded'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_profile_documents_user_profile_id_document_type_active",
                schema: "user_management",
                table: "profile_documents");

            migrationBuilder.DropColumn(
                name: "file_name",
                schema: "user_management",
                table: "verification_snapshot_documents");

            migrationBuilder.DropColumn(
                name: "file_size_bytes",
                schema: "user_management",
                table: "verification_snapshot_documents");

            migrationBuilder.DropColumn(
                name: "mime_type",
                schema: "user_management",
                table: "verification_snapshot_documents");
        }
    }
}
