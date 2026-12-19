using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class CountryConfiguration : IEntityTypeConfiguration<Country>
{
    public void Configure(EntityTypeBuilder<Country> builder)
    {
        builder.ToTable("countries");
        builder.HasKey(x => x.CountryId);

        builder.Property(x => x.CountryId).HasColumnName("country_id").ValueGeneratedNever();
        builder.Property(x => x.IsoAlpha2).HasColumnName("iso_alpha2").HasColumnType("char(2)").IsRequired();
        builder.Property(x => x.IsoAlpha3).HasColumnName("iso_alpha3").HasColumnType("char(3)").IsRequired();
        builder.Property(x => x.DialCode).HasColumnName("dial_code").IsRequired();
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.PrimaryRegionLabelAr).HasColumnName("primary_region_label_ar").IsRequired();
        builder.Property(x => x.PrimaryRegionLabelEn).HasColumnName("primary_region_label_en").IsRequired();
        builder.Property(x => x.SecondaryRegionLabelAr).HasColumnName("secondary_region_label_ar");
        builder.Property(x => x.SecondaryRegionLabelEn).HasColumnName("secondary_region_label_en");
        builder.Property(x => x.BoundaryQuality).HasColumnName("boundary_quality").IsRequired();
        builder.Property(x => x.BoundaryImportBatchId).HasColumnName("boundary_import_batch_id");
        builder.Property(x => x.BoundaryUpdatedAtUtc).HasColumnName("boundary_updated_at_utc");
        builder.Property(x => x.DataSource).HasColumnName("data_source").IsRequired();
        builder.Property(x => x.VerificationStatus).HasColumnName("verification_status").IsRequired();
        builder.Property(x => x.VerificationNotes).HasColumnName("verification_notes");
        builder.Property(x => x.SortOrder).HasColumnName("sort_order").IsRequired();
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();

        builder.HasOne<GeoImportBatch>()
            .WithMany()
            .HasForeignKey(x => x.BoundaryImportBatchId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => x.IsoAlpha2).IsUnique();
        builder.HasIndex(x => x.IsoAlpha3).IsUnique();
    }
}
