using Hamoola.Modules.Finance.Domain.SecurityDeposits;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class SecurityDepositCaseConfiguration : IEntityTypeConfiguration<SecurityDepositCase>
{
    public void Configure(EntityTypeBuilder<SecurityDepositCase> builder)
    {
        builder.ToTable("security_deposit_cases");
        builder.HasKey(c => c.CaseId);

        builder.Property(c => c.CaseId).ValueGeneratedNever();
        builder.Property(c => c.CaseReference).HasMaxLength(64).IsRequired();
        builder.Property(c => c.ViolatorOwnerAccountId).IsRequired();
        builder.Property(c => c.HarmedOwnerAccountId);
        builder.Property(c => c.LoadId);
        builder.Property(c => c.LoadCode).HasMaxLength(64);
        builder.Property(c => c.CurrencyCode).HasColumnType("char(3)").HasMaxLength(3).IsRequired();
        builder.Property(c => c.PolicySnapshotJson).HasColumnType("jsonb").IsRequired();
        builder.Property(c => c.LockedAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(c => c.CompensationAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(c => c.PenaltyAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(c => c.ShortfallAmount).HasPrecision(20, 4).IsRequired();
        builder.Property(c => c.CaseStatus).HasMaxLength(32).IsRequired();
        builder.Property(c => c.DecisionType).HasMaxLength(32);
        builder.Property(c => c.Reason).IsRequired();
        builder.Property(c => c.DecisionReason);
        builder.Property(c => c.EvidenceRef).HasMaxLength(512);
        builder.Property(c => c.ProposedByActorUserId);
        builder.Property(c => c.ProposedAtUtc);
        builder.Property(c => c.ResolvedByActorUserId);
        builder.Property(c => c.ResolvedAtUtc);
        builder.Property(c => c.CreatedByActorUserId).IsRequired();
        builder.Property(c => c.CreatedAtUtc).IsRequired();
        builder.Property(c => c.UpdatedAtUtc).IsRequired();
        builder.Property(c => c.LedgerCommitId);
        builder.Property(c => c.EdgeAlertSentAtUtc);
        builder.Property(c => c.ReplenishDueAtUtc);
        builder.Property(c => c.UncoveredClaimReviewStatus).HasMaxLength(32);
        builder.Property(c => c.UncoveredClaimReviewDueAtUtc);
        builder.Property(c => c.UncoveredClaimReviewNotes);
        builder.Property(c => c.ConcurrencyVersion).IsConcurrencyToken().IsRequired();

        builder.HasIndex(c => c.CaseReference)
            .IsUnique()
            .HasDatabaseName("uq_sdc_case_reference");

        builder.HasIndex(c => new { c.ViolatorOwnerAccountId, c.CaseStatus, c.CreatedAtUtc })
            .HasDatabaseName("ix_sdc_violator_status");

        builder.HasIndex(c => new { c.CaseStatus, c.CurrencyCode, c.CreatedAtUtc })
            .HasDatabaseName("ix_sdc_status_currency");

        builder.HasIndex(c => new { c.ViolatorOwnerAccountId, c.CurrencyCode, c.UncoveredClaimReviewDueAtUtc })
            .HasFilter("shortfall_amount > 0 AND uncovered_claim_review_status = 'PendingReview'")
            .HasDatabaseName("ix_sdc_uncovered_pending");
    }
}
