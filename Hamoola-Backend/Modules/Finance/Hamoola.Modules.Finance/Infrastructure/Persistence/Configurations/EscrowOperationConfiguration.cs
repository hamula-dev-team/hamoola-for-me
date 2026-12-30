using Hamoola.Modules.Finance.Domain.Escrow;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class EscrowOperationConfiguration : IEntityTypeConfiguration<EscrowOperation>
{
    public void Configure(EntityTypeBuilder<EscrowOperation> builder)
    {
        builder.ToTable("escrow_operations", FinanceDbContext.SchemaName);
        builder.HasKey(x => x.EscrowOperationId);

        builder.Property(x => x.OperationStage).IsRequired();
        builder.Property(x => x.FreightAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(x => x.OwnerFeeAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(x => x.ProviderCommissionAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(x => x.TotalHoldAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(x => x.CurrencyCode).HasColumnType("char(3)").IsRequired();
        builder.Property(x => x.OwnerCommissionRateSnapshot).HasPrecision(5, 4).IsRequired();
        builder.Property(x => x.ProviderCommissionRateSnapshot).HasPrecision(5, 4).IsRequired();
        builder.Property(x => x.IdempotencyKey).IsRequired();
        builder.Property(x => x.IsDisputeLocked).HasDefaultValue(false).IsRequired();
        builder.Property(x => x.DisputeLockedAtUtc);
        builder.Property(x => x.DisputeLockedByActorUserId);
        builder.Property(x => x.DisputeLockReason).HasMaxLength(500);
        builder.Property(x => x.ConcurrencyVersion).IsConcurrencyToken();
    }
}
