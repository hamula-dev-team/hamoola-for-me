using Hamoola.Modules.Staff.Domain.Entities;
using Hamoola.Modules.Staff.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence.Configurations;

internal sealed class SystemSettingConfiguration : IEntityTypeConfiguration<SystemSetting>
{
    private static readonly ValueConverter<SettingValueType, string> ValueTypeConverter = new(
        v => SettingValueTypeCodec.ToDatabaseValue(v),
        v => SettingValueTypeCodec.ParseFromDatabase(v));

    public void Configure(EntityTypeBuilder<SystemSetting> builder)
    {
        builder.ToTable("entries", StaffDbContext.SettingsSchema, t =>
        {
            t.HasCheckConstraint(
                "chk_system_settings_key_format",
                "key = btrim(lower(key)) AND key ~ '^[a-z0-9_]+(\\.[a-z0-9_]+){1,2}$'");
            t.HasCheckConstraint(
                "chk_system_settings_category_format",
                "category = btrim(upper(category)) AND category ~ '^[A-Z0-9_]{2,40}$'");
            t.HasCheckConstraint(
                "chk_system_settings_value_type",
                "value_type IN ('INTEGER', 'DECIMAL', 'BOOLEAN', 'STRING')");
            t.HasCheckConstraint(
                "chk_system_settings_value_non_empty",
                "length(btrim(value_text)) > 0 AND length(btrim(default_value_text)) > 0");
            t.HasCheckConstraint(
                "chk_system_settings_names_non_empty",
                "length(btrim(name_ar)) > 0 AND length(btrim(name_en)) > 0");
            t.HasCheckConstraint(
                "chk_system_settings_bounds_valid",
                "min_numeric_value IS NULL OR max_numeric_value IS NULL OR max_numeric_value >= min_numeric_value");
            t.HasCheckConstraint(
                "chk_system_settings_integer_bounds",
                "value_type <> 'INTEGER' OR (value_text ~ '^-?[0-9]+$' AND default_value_text ~ '^-?[0-9]+$' AND (min_numeric_value IS NULL OR value_text::numeric >= min_numeric_value) AND (max_numeric_value IS NULL OR value_text::numeric <= max_numeric_value) AND (min_numeric_value IS NULL OR default_value_text::numeric >= min_numeric_value) AND (max_numeric_value IS NULL OR default_value_text::numeric <= max_numeric_value))");
            t.HasCheckConstraint("chk_system_settings_version_positive", "version >= 1");
            t.HasCheckConstraint("chk_system_settings_updated_after_created", "updated_at >= created_at");
            t.HasCheckConstraint(
                "chk_system_settings_otp_delivery_provider",
                "key <> 'identity.otp.delivery_provider' OR value_text IN ('DEV_PREVIEW', 'ANDROID_SMS_GATEWAY')");
            t.HasCheckConstraint(
                "chk_system_settings_boolean_values",
                "value_type <> 'BOOLEAN' OR (value_text IN ('true', 'false') AND default_value_text IN ('true', 'false'))");
            t.HasCheckConstraint(
                "chk_system_settings_sms_template_has_code",
                "key NOT IN ('identity.otp.sms_template_ar', 'identity.otp.sms_template_en') OR position('{code}' in value_text) > 0");
            t.HasCheckConstraint(
                "chk_system_settings_sms_gateway_url",
                "key <> 'identity.sms_gateway.base_url' OR value_text ~* '^https?://[^\\s/$.?#].[^\\s]*$'");
            t.HasCheckConstraint(
                "chk_system_settings_queue_hex_color",
                "key NOT IN ('verification.queue.available_color', 'verification.queue.in_review_color', 'verification.queue.rejected_color') OR value_text ~ '^#[0-9A-Fa-f]{6}$'");
        });

        builder.HasKey(x => x.Key).HasName("pk_system_settings");

        builder.Property(x => x.Key).HasMaxLength(100).IsRequired();
        builder.Property(x => x.Category).HasMaxLength(40).IsRequired();
        builder.Property(x => x.ValueType).HasConversion(ValueTypeConverter).HasMaxLength(20).IsRequired();
        builder.Property(x => x.ValueText).HasColumnType("text").IsRequired();
        builder.Property(x => x.DefaultValueText).HasColumnType("text").IsRequired();
        builder.Property(x => x.MinNumericValue).HasColumnType("numeric(18,4)");
        builder.Property(x => x.MaxNumericValue).HasColumnType("numeric(18,4)");
        builder.Property(x => x.NameAr).HasMaxLength(120).IsRequired();
        builder.Property(x => x.NameEn).HasMaxLength(120).IsRequired();
        builder.Property(x => x.DescriptionAr).HasColumnType("text");
        builder.Property(x => x.DescriptionEn).HasColumnType("text");
        builder.Property(x => x.UnitAr).HasMaxLength(30);
        builder.Property(x => x.UnitEn).HasMaxLength(30);
        builder.Property(x => x.IsEditable).HasDefaultValue(true).IsRequired();
        builder.Property(x => x.IsSensitive).HasDefaultValue(false).IsRequired();
        builder.Property(x => x.Version).HasDefaultValue(1).IsConcurrencyToken().IsRequired();
        builder.Property(x => x.UpdatedByStaffId);
        builder.Property(x => x.CreatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.RowVersion).HasColumnName("xmin").HasColumnType("xid").IsRowVersion();

        builder.HasIndex(x => new { x.Category, x.Key }).HasDatabaseName("idx_system_settings_category");
        builder.HasIndex(x => x.UpdatedByStaffId).HasFilter("updated_by_staff_id IS NOT NULL").HasDatabaseName("idx_system_settings_updated_by_staff");
    }
}
