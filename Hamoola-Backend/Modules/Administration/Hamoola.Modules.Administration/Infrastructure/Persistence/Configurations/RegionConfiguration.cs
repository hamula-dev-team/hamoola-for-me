using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class RegionConfiguration : IEntityTypeConfiguration<Region>
{
    public void Configure(EntityTypeBuilder<Region> builder)
    {
        builder.ToTable("regions");
        builder.HasKey(x => x.RegionId);

        builder.Property(x => x.RegionId).HasColumnName("region_id").ValueGeneratedNever();
        builder.Property(x => x.CountryId).HasColumnName("country_id").IsRequired();
        builder.Property(x => x.ParentRegionId).HasColumnName("parent_region_id");
        builder.Property(x => x.AdminLevel).HasColumnName("admin_level").IsRequired();
        builder.Property(x => x.ParentAdminLevel).HasColumnName("parent_admin_level");
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.NormalizedSearchText).HasColumnName("normalized_search_text").IsRequired();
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

        builder.HasOne<Country>()
            .WithMany()
            .HasForeignKey(x => x.CountryId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<GeoImportBatch>()
            .WithMany()
            .HasForeignKey(x => x.BoundaryImportBatchId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
