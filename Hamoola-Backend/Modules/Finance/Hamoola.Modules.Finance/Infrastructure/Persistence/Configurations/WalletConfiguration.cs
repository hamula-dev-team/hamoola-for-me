using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class WalletConfiguration : IEntityTypeConfiguration<Wallet>
{
    public void Configure(EntityTypeBuilder<Wallet> builder)
    {
        builder.ToTable("wallets");
        builder.HasKey(w => w.WalletId);

        builder.Property(w => w.WalletId).ValueGeneratedNever();
        builder.Property(w => w.OwnerAccountId).IsRequired();
        builder.Property(w => w.CurrencyCode).HasColumnType("char(3)").HasMaxLength(3).IsRequired();
        builder.Property(w => w.AvailableBalance).HasPrecision(20, 4).IsRequired();
        builder.Property(w => w.HeldBalance).HasPrecision(20, 4).IsRequired();
        builder.Property(w => w.SecurityDepositBalance).HasPrecision(20, 4).HasDefaultValue(0m).IsRequired();
        builder.Property(w => w.SecurityDepositLockedAmount).HasPrecision(20, 4).HasDefaultValue(0m).IsRequired();
        builder.Property(w => w.SecurityDepositShortfallAmount).HasPrecision(20, 4).HasDefaultValue(0m).IsRequired();
        builder.Property(w => w.ReplenishmentStartedAtUtc);
        builder.Property(w => w.ReplenishmentDueAtUtc);
        builder.Ignore(w => w.SecurityDepositFreeBalance);
        builder.Property(w => w.WalletStatus).HasMaxLength(32).IsRequired();
        builder.Property(w => w.FreezeReason);
        builder.Property(w => w.CloseReason);
        builder.Property(w => w.LastAppliedLedgerSequence).IsRequired();
        builder.Property(w => w.CreatedAtUtc).IsRequired();
        builder.Property(w => w.UpdatedAtUtc).IsRequired();
        builder.Property(w => w.ConcurrencyVersion).IsConcurrencyToken().IsRequired();
        builder.Property(w => w.BalanceUpdatedAtUtc).IsRequired();

        builder.HasIndex(w => new { w.OwnerAccountId, w.CurrencyCode })
            .IsUnique()
            .HasDatabaseName("uq_wallets_owner_currency");

        builder.HasIndex(w => new { w.WalletStatus, w.CurrencyCode })
            .HasDatabaseName("ix_wallets_status");
    }
}
