using Hamoola.Modules.Finance.Domain.Ledger;
using Hamoola.Modules.Finance.Domain.Providers;
using Hamoola.Modules.Finance.Domain.Transfers;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class WalletTopUpRequestConfiguration : IEntityTypeConfiguration<WalletTopUpRequest>
{
    public void Configure(EntityTypeBuilder<WalletTopUpRequest> builder)
    {
        builder.ToTable("wallet_topup_requests");
        builder.HasKey(r => r.TopupRequestId);

        builder.Property(r => r.TopupRequestId).ValueGeneratedNever();
        builder.Property(r => r.WalletId).IsRequired();
        builder.Property(r => r.OwnerAccountId).IsRequired();
        builder.Property(r => r.RequestedByActorUserId).IsRequired();
        builder.Property(r => r.UserFinancialAccountId);
        builder.Property(r => r.PlatformFinancialAccountId).IsRequired();
        builder.Property(r => r.FinancialProviderId).IsRequired();
        builder.Property(r => r.ProviderConfigId);
        builder.Property(r => r.TopupMethod).HasMaxLength(32).IsRequired();
        builder.Property(r => r.CurrencyCode).HasColumnType("char(3)").HasMaxLength(3).IsRequired();
        builder.Property(r => r.Amount).HasPrecision(20, 4).IsRequired();
        builder.Property(r => r.ExternalReferenceNumber);
        builder.Property(r => r.ReceiptAttachmentKey);
        builder.Property(r => r.SenderReferenceHint);
        builder.Property(r => r.UserNotes);
        builder.Property(r => r.TopupStatus).HasMaxLength(32).IsRequired();
        builder.Property(r => r.ReviewedByFinanceAdminUserId);
        builder.Property(r => r.ReviewedAtUtc);
        builder.Property(r => r.ReviewNotes);
        builder.Property(r => r.CreditLedgerCommitId);
        builder.Property(r => r.IdempotencyKey).IsRequired();
        builder.Property(r => r.RequestVersion).IsConcurrencyToken().IsRequired();
        builder.Property(r => r.CreatedAtUtc).IsRequired();
        builder.Property(r => r.UpdatedAtUtc).IsRequired();
        builder.Property(r => r.CreditedAtUtc);

        builder.HasOne<Wallet>()
            .WithMany()
            .HasForeignKey(r => r.WalletId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<UserFinancialAccount>()
            .WithMany()
            .HasForeignKey(r => r.UserFinancialAccountId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<PlatformFinancialAccount>()
            .WithMany()
            .HasForeignKey(r => r.PlatformFinancialAccountId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<FinancialProvider>()
            .WithMany()
            .HasForeignKey(r => r.FinancialProviderId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<FinancialProviderConfiguration>()
            .WithMany()
            .HasForeignKey(r => r.ProviderConfigId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<LedgerCommit>()
            .WithMany()
            .HasForeignKey(r => r.CreditLedgerCommitId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
