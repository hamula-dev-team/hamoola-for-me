using Hamoola.Modules.Marketplace.Domain.Awarding;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence.Configurations;

internal sealed class LoadReversalRequestConfiguration : IEntityTypeConfiguration<LoadReversalRequest>
{
    public void Configure(EntityTypeBuilder<LoadReversalRequest> builder)
    {
        builder.ToTable("load_reversal_requests", MarketplaceDbContext.SchemaName);
        builder.HasKey(x => x.ReversalRequestId);

        builder.Property(x => x.RequestedByRole).IsRequired();
        builder.Property(x => x.AwardStatusAtRequest).IsRequired();
        builder.Property(x => x.ReasonCode).IsRequired();
        builder.Property(x => x.ReasonDetails).IsRequired();
        builder.Property(x => x.RequestStatus).IsRequired();
        builder.Property(x => x.SuggestedCompensationRateSnapshot).HasPrecision(5, 4).IsRequired();
        builder.Property(x => x.CompensationAmount).HasPrecision(12, 2);
        builder.Property(x => x.CancellationFeeAmount).HasPrecision(12, 2);
        builder.Property(x => x.DecisionCurrency).HasColumnType("char(3)");
        builder.Property(x => x.RequestVersion).IsConcurrencyToken();
    }
}
