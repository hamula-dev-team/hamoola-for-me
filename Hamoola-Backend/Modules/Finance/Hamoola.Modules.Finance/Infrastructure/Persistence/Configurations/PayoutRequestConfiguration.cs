using Hamoola.Modules.Finance.Domain.Ledger;
using Hamoola.Modules.Finance.Domain.Providers;
using Hamoola.Modules.Finance.Domain.Transfers;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class PayoutRequestConfiguration : IEntityTypeConfiguration<PayoutRequest>
{
    public void Configure(EntityTypeBuilder<PayoutRequest> builder)
    {
        builder.ToTable("payout_requests");
        builder.HasKey(r => r.PayoutRequestId);

        builder.Property(r => r.PayoutRequestId).ValueGeneratedNever();
        builder.Property(r => r.WalletId).IsRequired();
        builder.Property(r => r.OwnerAccountId).IsRequired();
        builder.Property(r => r.RequestedByActorUserId).IsRequired();
        builder.Property(r => r.UserFinancialAccountId).IsRequired();
        builder.Property(r => r.PlatformFinancialAccountId);
        builder.Property(r => r.FinancialProviderId).IsRequired();
        builder.Property(r => r.ProviderConfigId);
        builder.Property(r => r.PayoutMethod).HasMaxLength(32).IsRequired();
        builder.Property(r => r.CurrencyCode).HasColumnType("char(3)").HasMaxLength(3).IsRequired();
        builder.Property(r => r.RequestedAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(r => r.ProviderFeeAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(r => r.NetDisbursementAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(r => r.PayoutStatus).HasMaxLength(32).IsRequired();
        builder.Property(r => r.HoldLedgerCommitId).IsRequired();
        builder.Property(r => r.SettlementLedgerCommitId);
        builder.Property(r => r.ReversalLedgerCommitId);
        builder.Property(r => r.ExternalPayoutReference);
        builder.Property(r => r.PayoutReceiptAttachmentKey);
        builder.Property(r => r.ReviewedByFinanceAdminUserId);
        builder.Property(r => r.ReviewedAtUtc);
        builder.Property(r => r.ReviewNotes);
        builder.Property(r => r.DisbursedAtUtc);
        builder.Property(r => r.IdempotencyKey).IsRequired();
        builder.Property(r => r.RequestVersion).IsConcurrencyToken().IsRequired();
        builder.Property(r => r.CreatedAtUtc).IsRequired();
        builder.Property(r => r.UpdatedAtUtc).IsRequired();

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
            .HasForeignKey(r => r.HoldLedgerCommitId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<LedgerCommit>()
            .WithMany()
            .HasForeignKey(r => r.SettlementLedgerCommitId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<LedgerCommit>()
            .WithMany()
            .HasForeignKey(r => r.ReversalLedgerCommitId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
