using Hamoola.Modules.Profiles.Domain.Entities;
using Hamoola.Modules.Profiles.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Profiles.Infrastructure.Persistence.Configurations;

internal sealed class ShipperProfileConfiguration : IEntityTypeConfiguration<ShipperProfile>
{
    public void Configure(EntityTypeBuilder<ShipperProfile> builder)
    {
        builder.ToTable("shippers", ProfilesDbContext.Schema);
        builder.HasKey(x => x.Id).HasName("pk_shippers");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.PortalAccountId).IsRequired();
        builder.Property(x => x.ShipperType)
            .HasMaxLength(20)
            .HasConversion(
                v => ProfileEnumCodec.ToDatabaseValue(v),
                v => ParseShipperType(v))
            .IsRequired();
        builder.Property(x => x.PersonalIdentityId).IsRequired();
        builder.Property(x => x.SourceRequestId).IsRequired();
        builder.Property(x => x.OperationalStatus)
            .HasMaxLength(20)
            .HasConversion(
                v => ProfileEnumCodec.ToDatabaseValue(v),
                v => ParseOperationalStatus(v))
            .IsRequired();
        builder.Property(x => x.ApprovedByStaffId).IsRequired();
        builder.Property(x => x.ApprovedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("now()").IsRequired();
    }

    private static ShipperType ParseShipperType(string raw)
        => ProfileEnumCodec.TryParse<ShipperType>(raw, out var value)
            ? value
            : throw new InvalidOperationException($"Unsupported shipper_type '{raw}'.");

    private static OperationalStatus ParseOperationalStatus(string raw)
        => ProfileEnumCodec.TryParse<OperationalStatus>(raw, out var value)
            ? value
            : throw new InvalidOperationException($"Unsupported operational_status '{raw}'.");
}
