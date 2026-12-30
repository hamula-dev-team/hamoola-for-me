using Hamoola.Modules.Profiles.Domain.Entities;
using Hamoola.Modules.Profiles.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Profiles.Infrastructure.Persistence.Configurations;

internal sealed class PartnerProfileConfiguration : IEntityTypeConfiguration<PartnerProfile>
{
    public void Configure(EntityTypeBuilder<PartnerProfile> builder)
    {
        builder.ToTable("partners", ProfilesDbContext.Schema);
        builder.HasKey(x => x.Id).HasName("pk_partners");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.PortalAccountId).IsRequired();
        builder.Property(x => x.CommercialEntityId).IsRequired();
        builder.Property(x => x.SourceRequestId).IsRequired();
        builder.Property(x => x.CompanyCode).HasMaxLength(20).IsRequired();
        builder.Property(x => x.TransportLicenseNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.TransportLicenseExpiryDate).HasColumnType("date").IsRequired();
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

    private static OperationalStatus ParseOperationalStatus(string raw)
        => ProfileEnumCodec.TryParse<OperationalStatus>(raw, out var value)
            ? value
            : throw new InvalidOperationException($"Unsupported operational_status '{raw}'.");
}
