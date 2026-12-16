using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Catalog.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialCatalogSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "catalog");

            migrationBuilder.CreateTable(
                name: "arab_nationalities",
                schema: "catalog",
                columns: table => new
                {
                    code = table.Column<string>(type: "character(2)", fixedLength: true, maxLength: 2, nullable: false),
                    name_ar = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    name_en = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_arab_nationalities", x => x.code);
                    table.CheckConstraint("chk_arab_nationalities_code_format", "code ~ '^[A-Z]{2}$'");
                });

            migrationBuilder.CreateTable(
                name: "vehicle_body_types",
                schema: "catalog",
                columns: table => new
                {
                    code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    name_ar = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    name_en = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_vehicle_body_types", x => x.code);
                    table.CheckConstraint("chk_vehicle_body_types_code_format", "code ~ '^[A-Z0-9_]+$'");
                    table.CheckConstraint("chk_vehicle_body_types_names_non_empty", "length(btrim(name_ar)) > 0 AND length(btrim(name_en)) > 0");
                });

            migrationBuilder.CreateTable(
                name: "vehicle_unit_types",
                schema: "catalog",
                columns: table => new
                {
                    code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    name_ar = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    name_en = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_vehicle_unit_types", x => x.code);
                    table.CheckConstraint("chk_vehicle_unit_types_code_format", "code ~ '^[A-Z0-9_]+$'");
                    table.CheckConstraint("chk_vehicle_unit_types_names_non_empty", "length(btrim(name_ar)) > 0 AND length(btrim(name_en)) > 0");
                });

            migrationBuilder.CreateTable(
                name: "license_vehicle_compatibilities",
                schema: "catalog",
                columns: table => new
                {
                    license_category = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    transport_unit_type = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    notes_ar = table.Column<string>(type: "text", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_license_vehicle_compatibilities", x => new { x.license_category, x.transport_unit_type });
                    table.CheckConstraint("chk_lvc_license_category", "license_category IN ('HEAVY_TRANSPORT', 'PUBLIC_WORKS', 'MEDIUM_TRANSPORT')");
                    table.CheckConstraint("chk_lvc_notes_ar_non_empty", "notes_ar IS NULL OR length(btrim(notes_ar)) > 0");
                    table.CheckConstraint("chk_lvc_updated_after_created", "updated_at >= created_at");
                    table.ForeignKey(
                        name: "fk_lvc_transport_unit_type",
                        column: x => x.transport_unit_type,
                        principalSchema: "catalog",
                        principalTable: "vehicle_unit_types",
                        principalColumn: "code",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "uq_arab_nationalities_name_ar",
                schema: "catalog",
                table: "arab_nationalities",
                column: "name_ar",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_arab_nationalities_name_en",
                schema: "catalog",
                table: "arab_nationalities",
                column: "name_en",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_license_vehicle_compatibilities_transport_unit_type",
                schema: "catalog",
                table: "license_vehicle_compatibilities",
                column: "transport_unit_type");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "arab_nationalities",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "license_vehicle_compatibilities",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "vehicle_body_types",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "vehicle_unit_types",
                schema: "catalog");
        }
    }
}
