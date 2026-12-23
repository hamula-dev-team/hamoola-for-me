using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddNationalityDialCodesAndPhoneBounds : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "country_name_ar",
                schema: "identity",
                table: "nationalities",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "country_name_en",
                schema: "identity",
                table: "nationalities",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "dial_code",
                schema: "identity",
                table: "nationalities",
                type: "character varying(8)",
                maxLength: 8,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "display_order",
                schema: "identity",
                table: "nationalities",
                type: "integer",
                nullable: false,
                defaultValue: 100);

            migrationBuilder.AddColumn<int>(
                name: "phone_max_length",
                schema: "identity",
                table: "nationalities",
                type: "integer",
                nullable: false,
                defaultValue: 12);

            migrationBuilder.AddColumn<int>(
                name: "phone_min_length",
                schema: "identity",
                table: "nationalities",
                type: "integer",
                nullable: false,
                defaultValue: 8);

            migrationBuilder.CreateIndex(
                name: "uq_arab_nationalities_dial_code",
                schema: "identity",
                table: "nationalities",
                column: "dial_code",
                unique: true,
                filter: "dial_code IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "chk_arab_nationalities_dial_code_format",
                schema: "identity",
                table: "nationalities",
                sql: "dial_code IS NULL OR dial_code ~ '^\\+[0-9]{1,4}$'");

            migrationBuilder.AddCheckConstraint(
                name: "chk_arab_nationalities_phone_length",
                schema: "identity",
                table: "nationalities",
                sql: "phone_min_length >= 6 AND phone_max_length >= phone_min_length AND phone_max_length <= 15");

            migrationBuilder.Sql("""
                UPDATE identity.nationalities SET dial_code = v.dial_code, country_name_ar = v.country_name_ar, country_name_en = v.country_name_en, phone_min_length = v.min_len, phone_max_length = v.max_len, display_order = v.ord
                FROM (VALUES
                    ('YE', '+967', 'اليمن', 'Yemen', 9, 9, 1),
                    ('SA', '+966', 'السعودية', 'Saudi Arabia', 9, 9, 2),
                    ('AE', '+971', 'الإمارات', 'United Arab Emirates', 9, 9, 3),
                    ('OM', '+968', 'عُمان', 'Oman', 8, 8, 4),
                    ('KW', '+965', 'الكويت', 'Kuwait', 8, 8, 5),
                    ('QA', '+974', 'قطر', 'Qatar', 8, 8, 6),
                    ('BH', '+973', 'البحرين', 'Bahrain', 8, 8, 7),
                    ('EG', '+20',  'مصر', 'Egypt', 10, 10, 8),
                    ('JO', '+962', 'الأردن', 'Jordan', 9, 9, 9),
                    ('IQ', '+964', 'العراق', 'Iraq', 10, 10, 10),
                    ('SY', '+963', 'سوريا', 'Syria', 9, 9, 11),
                    ('LB', '+961', 'لبنان', 'Lebanon', 7, 8, 12),
                    ('PS', '+970', 'فلسطين', 'Palestine', 9, 9, 13),
                    ('SD', '+249', 'السودان', 'Sudan', 9, 9, 14),
                    ('LY', '+218', 'ليبيا', 'Libya', 9, 9, 15),
                    ('TN', '+216', 'تونس', 'Tunisia', 8, 8, 16),
                    ('DZ', '+213', 'الجزائر', 'Algeria', 9, 9, 17),
                    ('MA', '+212', 'المغرب', 'Morocco', 9, 9, 18),
                    ('MR', '+222', 'موريتانيا', 'Mauritania', 8, 8, 19),
                    ('SO', '+252', 'الصومال', 'Somalia', 8, 9, 20),
                    ('DJ', '+253', 'جيبوتي', 'Djibouti', 8, 8, 21),
                    ('KM', '+269', 'جزر القمر', 'Comoros', 7, 7, 22)
                ) AS v(code, dial_code, country_name_ar, country_name_en, min_len, max_len, ord)
                WHERE identity.nationalities.code = v.code;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "uq_arab_nationalities_dial_code",
                schema: "identity",
                table: "nationalities");

            migrationBuilder.DropCheckConstraint(
                name: "chk_arab_nationalities_dial_code_format",
                schema: "identity",
                table: "nationalities");

            migrationBuilder.DropCheckConstraint(
                name: "chk_arab_nationalities_phone_length",
                schema: "identity",
                table: "nationalities");

            migrationBuilder.DropColumn(
                name: "country_name_ar",
                schema: "identity",
                table: "nationalities");

            migrationBuilder.DropColumn(
                name: "country_name_en",
                schema: "identity",
                table: "nationalities");

            migrationBuilder.DropColumn(
                name: "dial_code",
                schema: "identity",
                table: "nationalities");

            migrationBuilder.DropColumn(
                name: "display_order",
                schema: "identity",
                table: "nationalities");

            migrationBuilder.DropColumn(
                name: "phone_max_length",
                schema: "identity",
                table: "nationalities");

            migrationBuilder.DropColumn(
                name: "phone_min_length",
                schema: "identity",
                table: "nationalities");
        }
    }
}
