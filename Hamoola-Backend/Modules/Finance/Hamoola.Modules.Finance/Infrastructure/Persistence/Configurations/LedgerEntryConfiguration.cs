using Hamoola.Modules.Finance.Domain.Ledger;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class LedgerEntryConfiguration : IEntityTypeConfiguration<LedgerEntry>
{
    public void Configure(EntityTypeBuilder<LedgerEntry> builder)
    {
        builder.ToTable("ledger_entries");
        builder.HasKey(e => e.LedgerEntryId);

        builder.Property(e => e.LedgerEntryId).ValueGeneratedNever();
        builder.Property(e => e.LedgerCommitId).IsRequired();
        builder.Property(e => e.LineNumber).IsRequired();
        builder.Property(e => e.LedgerAccountId).IsRequired();
        builder.Property(e => e.WalletId);
        builder.Property(e => e.BalanceBucket).HasMaxLength(32).IsRequired();
        builder.Property(e => e.EntrySide).HasMaxLength(16).IsRequired();
        builder.Property(e => e.Amount).HasPrecision(20, 4).IsRequired();
        builder.Property(e => e.CurrencyCode).HasColumnType("char(3)").HasMaxLength(3).IsRequired();
        builder.Property(e => e.LedgerSequence).IsRequired();
        builder.Property(e => e.EntryMemo);
        builder.Property(e => e.CreatedAtUtc).IsRequired();

        builder.HasOne<LedgerAccount>()
            .WithMany()
            .HasForeignKey(e => e.LedgerAccountId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(e => new { e.LedgerCommitId, e.LineNumber })
            .IsUnique()
            .HasDatabaseName("uq_le_commit_line");
    }
}
