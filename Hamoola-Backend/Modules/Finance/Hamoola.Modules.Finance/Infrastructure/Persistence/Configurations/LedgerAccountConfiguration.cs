using Hamoola.Modules.Finance.Domain.Ledger;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class LedgerAccountConfiguration : IEntityTypeConfiguration<LedgerAccount>
{
    public void Configure(EntityTypeBuilder<LedgerAccount> builder)
    {
        builder.ToTable("ledger_accounts");
        builder.HasKey(a => a.LedgerAccountId);

        builder.Property(a => a.LedgerAccountId).ValueGeneratedNever();
        builder.Property(a => a.AccountCode).IsRequired();
        builder.Property(a => a.AccountName).IsRequired();
        builder.Property(a => a.AccountType).HasMaxLength(32).IsRequired();
        builder.Property(a => a.WalletId);
        builder.Property(a => a.CurrencyCode).HasColumnType("char(3)").HasMaxLength(3).IsRequired();
        builder.Property(a => a.NormalBalance).HasMaxLength(16).IsRequired();
        builder.Property(a => a.AccountStatus).HasMaxLength(32).IsRequired();
        builder.Property(a => a.CreatedAtUtc).IsRequired();
        builder.Property(a => a.UpdatedAtUtc).IsRequired();
        builder.Property(a => a.CreatedByActorUserId);
        builder.Property(a => a.ConcurrencyVersion).IsConcurrencyToken().IsRequired();

        builder.HasOne<Wallet>()
            .WithMany()
            .HasForeignKey(a => a.WalletId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(a => new { a.AccountCode, a.CurrencyCode })
            .IsUnique()
            .HasDatabaseName("uq_la_account_code_currency");

        builder.HasIndex(a => a.WalletId)
            .IsUnique()
            .HasFilter("wallet_id IS NOT NULL")
            .HasDatabaseName("uq_la_wallet_id");
    }
}
