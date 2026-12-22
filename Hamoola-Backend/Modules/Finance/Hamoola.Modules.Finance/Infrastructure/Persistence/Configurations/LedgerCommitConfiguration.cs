using Hamoola.Modules.Finance.Domain.Ledger;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class LedgerCommitConfiguration : IEntityTypeConfiguration<LedgerCommit>
{
    public void Configure(EntityTypeBuilder<LedgerCommit> builder)
    {
        builder.ToTable("ledger_commits");
        builder.HasKey(c => c.LedgerCommitId);

        builder.Property(c => c.LedgerCommitId).ValueGeneratedNever();
        builder.Property(c => c.CommitReference).IsRequired();
        builder.Property(c => c.IdempotencyScope).IsRequired();
        builder.Property(c => c.IdempotencyKey).IsRequired();
        builder.Property(c => c.RequestHash).HasColumnType("bytea").IsRequired();
        builder.Property(c => c.RequestHashVersion).IsRequired();
        builder.Property(c => c.SourceOperationType).IsRequired();
        builder.Property(c => c.SourceOperationId).IsRequired();
        builder.Property(c => c.CommitType).IsRequired();
        builder.Property(c => c.CurrencyCode).HasColumnType("char(3)").HasMaxLength(3).IsRequired();
        builder.Property(c => c.TotalDebitAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(c => c.TotalCreditAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(c => c.CommitStatus).HasMaxLength(32).IsRequired();
        builder.Property(c => c.PostedSequence).IsRequired();
        builder.Property(c => c.ReversesLedgerCommitId);
        builder.Property(c => c.CreatedByActorUserId).IsRequired();
        builder.Property(c => c.CreatedAtUtc).IsRequired();
        builder.Property(c => c.PostedAtUtc).IsRequired();
        builder.Property(c => c.Notes);

        builder.HasMany(c => c.Entries)
            .WithOne()
            .HasForeignKey(e => e.LedgerCommitId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Navigation(c => c.Entries)
            .UsePropertyAccessMode(PropertyAccessMode.Field);

        builder.HasIndex(c => c.CommitReference)
            .IsUnique()
            .HasDatabaseName("uq_lc_commit_reference");

        builder.HasIndex(c => new { c.IdempotencyScope, c.IdempotencyKey })
            .IsUnique()
            .HasDatabaseName("uq_lc_idempotency");
    }
}
