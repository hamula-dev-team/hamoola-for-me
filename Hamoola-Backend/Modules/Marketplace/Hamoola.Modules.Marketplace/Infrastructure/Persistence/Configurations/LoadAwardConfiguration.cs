using Hamoola.Modules.Marketplace.Domain.Awarding;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence.Configurations;

internal sealed class LoadAwardConfiguration : IEntityTypeConfiguration<LoadAward>
{
    public void Configure(EntityTypeBuilder<LoadAward> builder)
    {
        builder.ToTable("load_awards", MarketplaceDbContext.SchemaName);
        builder.HasKey(x => x.AwardId);

        builder.Property(x => x.AwardSource).IsRequired();
        builder.Property(x => x.WinningProviderType).IsRequired();
        builder.Property(x => x.AwardStatus).IsRequired();
        builder.Property(x => x.AgreedFreightAmount).HasPrecision(12, 2).IsRequired();
        builder.Property(x => x.LoadCurrency).HasColumnType("char(3)").IsRequired();
        builder.Property(x => x.OwnerCommissionRateSnapshot).HasPrecision(5, 4).IsRequired();
        builder.Property(x => x.OwnerFeeAmount).HasPrecision(12, 2).IsRequired();
        builder.Property(x => x.TotalOwnerEscrowAmount).HasPrecision(12, 2).IsRequired();
        builder.Property(x => x.ProviderCommissionRateSnapshot).HasPrecision(5, 4).IsRequired();
        builder.Property(x => x.EstimatedProviderCommissionAmount).HasPrecision(12, 2).IsRequired();
        builder.Property(x => x.EstimatedNetPayoutAmount).HasPrecision(12, 2).IsRequired();
        builder.Property(x => x.OperationalCommitmentSnapshotJson).HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.DisclosureAcknowledged).HasColumnName("disclosure_acknowledged").IsRequired();
        builder.Property(x => x.DisclosureAcknowledgedAtUtc).HasColumnName("disclosure_acknowledged_at_utc");
        builder.Property(x => x.DisclosureSnapshotHash).HasColumnName("disclosure_snapshot_hash");
        builder.Property(x => x.AwardVersion).IsConcurrencyToken();
    }
}
