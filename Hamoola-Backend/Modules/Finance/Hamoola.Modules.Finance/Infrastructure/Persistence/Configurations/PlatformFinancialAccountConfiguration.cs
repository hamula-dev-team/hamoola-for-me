using Hamoola.Modules.Finance.Domain.Ledger;
using Hamoola.Modules.Finance.Domain.Providers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class PlatformFinancialAccountConfiguration : IEntityTypeConfiguration<PlatformFinancialAccount>
{
    public void Configure(EntityTypeBuilder<PlatformFinancialAccount> builder)
    {
        builder.ToTable("platform_financial_accounts");
        builder.HasKey(a => a.PlatformAccountId);

        builder.Property(a => a.PlatformAccountId).ValueGeneratedNever();
        builder.Property(a => a.FinancialProviderId).IsRequired();
        builder.Property(a => a.LinkedLedgerAccountId).IsRequired();
        builder.Property(a => a.CurrencyCode).HasColumnType("char(3)").HasMaxLength(3).IsRequired();
        builder.Property(a => a.IdentifierType).HasMaxLength(32).IsRequired();
        builder.Property(a => a.AccountDisplayNameAr).IsRequired();
        builder.Property(a => a.AccountDisplayNameEn).IsRequired();
        builder.Property(a => a.AccountHolderName).IsRequired();
        builder.Property(a => a.AccountNumberOrIdentifier).IsRequired();
        builder.Property(a => a.BranchOrRoutingNotes);
        builder.Property(a => a.IsAllowedForTopup).IsRequired();
        builder.Property(a => a.IsAllowedForPayoutSource).IsRequired();
        builder.Property(a => a.DailyCollectionLimit).HasPrecision(20, 4);
        builder.Property(a => a.SortOrder).IsRequired();
        builder.Property(a => a.IsActive).IsRequired();
        builder.Property(a => a.CreatedAtUtc).IsRequired();
        builder.Property(a => a.UpdatedAtUtc).IsRequired();
        builder.Property(a => a.ManagedByFinanceAdminUserId);

        builder.HasOne<FinancialProvider>()
            .WithMany()
            .HasForeignKey(a => a.FinancialProviderId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<LedgerAccount>()
            .WithMany()
            .HasForeignKey(a => a.LinkedLedgerAccountId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
