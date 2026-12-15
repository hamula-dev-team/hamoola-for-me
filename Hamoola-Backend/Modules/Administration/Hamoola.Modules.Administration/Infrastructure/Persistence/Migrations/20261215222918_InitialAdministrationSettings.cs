using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialAdministrationSettings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "administration");

            migrationBuilder.CreateTable(
                name: "system_settings",
                schema: "administration",
                columns: table => new
                {
                    key = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    category = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    value_type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    value_text = table.Column<string>(type: "text", nullable: false),
                    default_value_text = table.Column<string>(type: "text", nullable: false),
                    min_numeric_value = table.Column<decimal>(type: "numeric(18,4)", nullable: true),
                    max_numeric_value = table.Column<decimal>(type: "numeric(18,4)", nullable: true),
                    name_ar = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    name_en = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    description_ar = table.Column<string>(type: "text", nullable: true),
                    description_en = table.Column<string>(type: "text", nullable: true),
                    unit_ar = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    unit_en = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    is_editable = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    is_sensitive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    version = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    updated_by_staff_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_system_settings", x => x.key);
                    table.CheckConstraint("chk_system_settings_bounds_valid", "min_numeric_value IS NULL OR max_numeric_value IS NULL OR max_numeric_value >= min_numeric_value");
                    table.CheckConstraint("chk_system_settings_category_format", "category = btrim(upper(category)) AND category ~ '^[A-Z0-9_]{2,40}$'");
                    table.CheckConstraint("chk_system_settings_integer_bounds", "value_type <> 'INTEGER' OR (value_text ~ '^-?[0-9]+$' AND default_value_text ~ '^-?[0-9]+$' AND (min_numeric_value IS NULL OR value_text::numeric >= min_numeric_value) AND (max_numeric_value IS NULL OR value_text::numeric <= max_numeric_value) AND (min_numeric_value IS NULL OR default_value_text::numeric >= min_numeric_value) AND (max_numeric_value IS NULL OR default_value_text::numeric <= max_numeric_value))");
                    table.CheckConstraint("chk_system_settings_key_format", "key = btrim(lower(key)) AND key ~ '^[a-z0-9_]+\\.[a-z0-9_]+\\.[a-z0-9_]+$'");
                    table.CheckConstraint("chk_system_settings_names_non_empty", "length(btrim(name_ar)) > 0 AND length(btrim(name_en)) > 0");
                    table.CheckConstraint("chk_system_settings_updated_after_created", "updated_at >= created_at");
                    table.CheckConstraint("chk_system_settings_value_non_empty", "length(btrim(value_text)) > 0 AND length(btrim(default_value_text)) > 0");
                    table.CheckConstraint("chk_system_settings_value_type", "value_type IN ('INTEGER', 'DECIMAL', 'BOOLEAN', 'STRING')");
                    table.CheckConstraint("chk_system_settings_version_positive", "version >= 1");
                });

            migrationBuilder.CreateIndex(
                name: "idx_system_settings_category",
                schema: "administration",
                table: "system_settings",
                columns: new[] { "category", "key" });

            migrationBuilder.CreateIndex(
                name: "idx_system_settings_updated_by_staff",
                schema: "administration",
                table: "system_settings",
                column: "updated_by_staff_id",
                filter: "updated_by_staff_id IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "system_settings",
                schema: "administration");
        }
    }
}
