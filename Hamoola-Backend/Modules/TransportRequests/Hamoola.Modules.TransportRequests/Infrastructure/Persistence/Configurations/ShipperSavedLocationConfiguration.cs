using Hamoola.Modules.TransportRequests.Domain.SavedLocations;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.TransportRequests.Infrastructure.Persistence.Configurations;

internal sealed class ShipperSavedLocationConfiguration : IEntityTypeConfiguration<ShipperSavedLocation>
{
    public void Configure(EntityTypeBuilder<ShipperSavedLocation> b)
    {
        b.ToTable("shipper_saved_locations", TransportRequestsDbContext.SchemaName);
        b.HasKey(x => x.SavedLocationId);
        b.Property(x => x.Label).IsRequired().HasMaxLength(120);
        b.Property(x => x.LocationRole).IsRequired().HasMaxLength(20);
        b.Property(x => x.AppointmentMode).IsRequired().HasMaxLength(40);
        b.Property(x => x.Latitude).HasPrecision(9, 6);
        b.Property(x => x.Longitude).HasPrecision(9, 6);
        b.Property(x => x.Is24Hours).HasColumnName("is_24_hours");
        b.Property(x => x.GateTags).HasColumnType("text[]");
        b.Property(x => x.ConcurrencyVersion).IsConcurrencyToken();
    }
}
