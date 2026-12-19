using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class GeoSourceConfiguration : IEntityTypeConfiguration<GeoSource>
{
    public void Configure(EntityTypeBuilder<GeoSource> builder)
    {
        builder.ToTable("geo_sources");
        builder.HasKey(x => x.SourceId);

        builder.Property(x => x.SourceId).HasColumnName("source_id").ValueGeneratedNever();
        builder.Property(x => x.SourceCode).HasColumnName("source_code").IsRequired();
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.ProducerName).HasColumnName("producer_name").IsRequired();
        builder.Property(x => x.OfficialUrl).HasColumnName("official_url").IsRequired();
        builder.Property(x => x.AdapterKey).HasColumnName("adapter_key").IsRequired();
        builder.Property(x => x.DataCategory).HasColumnName("data_category").IsRequired();
        builder.Property(x => x.DefaultLicenseCode).HasColumnName("default_license_code").IsRequired();
        builder.Property(x => x.LicenseUrl).HasColumnName("license_url");
        builder.Property(x => x.AllowsCommercialUse).HasColumnName("allows_commercial_use").IsRequired();
        builder.Property(x => x.HasShareAlike).HasColumnName("has_share_alike").IsRequired();
        builder.Property(x => x.AttributionTemplate).HasColumnName("attribution_template").IsRequired();
        builder.Property(x => x.TrustTier).HasColumnName("trust_tier").IsRequired();
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.HasIndex(x => x.SourceCode).IsUnique();
    }
}
