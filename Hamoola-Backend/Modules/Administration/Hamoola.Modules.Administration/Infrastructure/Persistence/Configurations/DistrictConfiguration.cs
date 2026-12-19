using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class DistrictConfiguration : IEntityTypeConfiguration<District>
{
    public void Configure(EntityTypeBuilder<District> builder)
    {
        builder.ToTable("districts");
        builder.HasKey(x => x.DistrictId);

        builder.Property(x => x.DistrictId).HasColumnName("district_id").ValueGeneratedNever();
        builder.Property(x => x.CityId).HasColumnName("city_id").IsRequired();
        builder.Property(x => x.LocalUnitKind).HasColumnName("local_unit_kind").IsRequired();
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.NormalizedSearchText).HasColumnName("normalized_search_text").IsRequired();
        builder.Property(x => x.CenterLatitude).HasColumnName("center_latitude").HasPrecision(9, 6);
        builder.Property(x => x.CenterLongitude).HasColumnName("center_longitude").HasPrecision(9, 6);
        builder.Property(x => x.GeofenceRadiusKm).HasColumnName("geofence_radius_km").HasPrecision(6, 2);
        builder.Property(x => x.IsOtherOption).HasColumnName("is_other_option").IsRequired();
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

        builder.HasOne<City>()
            .WithMany()
            .HasForeignKey(x => x.CityId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
