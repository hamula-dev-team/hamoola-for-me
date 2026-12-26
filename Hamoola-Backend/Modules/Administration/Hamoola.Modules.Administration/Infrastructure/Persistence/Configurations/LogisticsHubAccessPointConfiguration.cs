using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class LogisticsHubAccessPointConfiguration : IEntityTypeConfiguration<LogisticsHubAccessPoint>
{
    public void Configure(EntityTypeBuilder<LogisticsHubAccessPoint> builder)
    {
        builder.ToTable("logistics_hub_access_points", tb => tb.HasTrigger("trg_lhap_sync_point"));
        builder.HasKey(x => x.AccessPointId);

        builder.Property(x => x.AccessPointId).HasColumnName("access_point_id").ValueGeneratedNever();
        builder.Property(x => x.HubId).HasColumnName("hub_id").IsRequired();
        builder.Property(x => x.AccessPointKind).HasColumnName("access_point_kind").IsRequired();
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.NormalizedSearchText).HasColumnName("normalized_search_text").IsRequired();
        builder.Property(x => x.Latitude).HasColumnName("latitude").HasPrecision(9, 6).IsRequired();
        builder.Property(x => x.Longitude).HasColumnName("longitude").HasPrecision(9, 6).IsRequired();
        builder.Property(x => x.IsPrimary).HasColumnName("is_primary").IsRequired();
        builder.Property(x => x.TruckAccessNotes).HasColumnName("truck_access_notes");
        builder.Property(x => x.SortOrder).HasColumnName("sort_order").IsRequired();
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired();
        builder.Property(x => x.VerificationStatus).HasColumnName("verification_status").IsRequired();
        builder.Property(x => x.VerificationNotes).HasColumnName("verification_notes");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();

        builder.HasOne<LogisticsHub>()
            .WithMany()
            .HasForeignKey(x => x.HubId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
