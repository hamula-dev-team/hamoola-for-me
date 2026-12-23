using Hamoola.Modules.Finance.Domain.Escrow;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class EscrowDispositionOperationConfiguration : IEntityTypeConfiguration<EscrowDispositionOperation>
{
    public void Configure(EntityTypeBuilder<EscrowDispositionOperation> builder)
    {
        builder.ToTable("escrow_disposition_operations", FinanceDbContext.SchemaName);
        builder.HasKey(x => x.DispositionOperationId);

        builder.Property(x => x.SourceDecisionType).IsRequired();
        builder.Property(x => x.DispositionType).IsRequired();
        builder.Property(x => x.DispositionStatus).IsRequired();
        builder.Property(x => x.CurrencyCode).HasColumnType("char(3)").IsRequired();
        builder.Property(x => x.TotalEscrowAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(x => x.OwnerRefundAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(x => x.ProviderPayoutAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(x => x.PlatformFeeRetainedAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(x => x.DecisionNotes).IsRequired();
        builder.Property(x => x.ConcurrencyVersion).IsConcurrencyToken();

        builder.HasMany(x => x.Allocations)
            .WithOne()
            .HasForeignKey(x => x.DispositionOperationId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class EscrowDispositionAllocationConfiguration : IEntityTypeConfiguration<EscrowDispositionAllocation>
{
    public void Configure(EntityTypeBuilder<EscrowDispositionAllocation> builder)
    {
        builder.ToTable("escrow_disposition_allocations", FinanceDbContext.SchemaName);
        builder.HasKey(x => x.AllocationId);

        builder.Property(x => x.BeneficiaryRole).IsRequired();
        builder.Property(x => x.AllocatedAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(x => x.CurrencyCode).HasColumnType("char(3)").IsRequired();
    }
}
