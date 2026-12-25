using Hamoola.Modules.Finance.Domain.Providers;
using Hamoola.Modules.Finance.Domain.Treasury;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class TreasuryReconciliationSnapshotConfiguration
    : IEntityTypeConfiguration<TreasuryReconciliationSnapshot>
{
    public void Configure(EntityTypeBuilder<TreasuryReconciliationSnapshot> builder)
    {
        builder.ToTable("treasury_reconciliation_snapshots");
        builder.HasKey(s => s.SnapshotId);

        builder.Property(s => s.SnapshotId).ValueGeneratedNever();
        builder.Property(s => s.PlatformAccountId).IsRequired();
        builder.Property(s => s.CurrencyCode).HasColumnType("char(3)").HasMaxLength(3).IsRequired();
        builder.Property(s => s.LedgerBalanceAtCheck).HasPrecision(20, 4).IsRequired();
        builder.Property(s => s.ActualReportedBalance).HasPrecision(20, 4).IsRequired();
        builder.Property(s => s.VarianceAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(s => s.ReconciliationStatus).HasMaxLength(24).IsRequired();
        builder.Property(s => s.StatementReference).HasMaxLength(128);
        builder.Property(s => s.Notes);
        builder.Property(s => s.CheckedByActorUserId).IsRequired();
        builder.Property(s => s.CheckedAtUtc).IsRequired();

        builder.HasOne<PlatformFinancialAccount>()
            .WithMany()
            .HasForeignKey(s => s.PlatformAccountId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(s => new { s.PlatformAccountId, s.CheckedAtUtc })
            .HasDatabaseName("ix_trs_account_checked_at");

        builder.HasIndex(s => new { s.CurrencyCode, s.CheckedAtUtc })
            .HasDatabaseName("ix_trs_currency_checked_at");
    }
}
