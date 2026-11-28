using Hamoola.Administration.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Administration.Infrastructure.Configurations;

public sealed class VerificationDecisionConfiguration : IEntityTypeConfiguration<VerificationDecision>
{
    public void Configure(EntityTypeBuilder<VerificationDecision> builder)
    {
        builder.ToTable("verification_decisions", "administration");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");

        builder.Property(x => x.CaseId).HasColumnName("case_id").IsRequired();
        builder.HasIndex(x => x.CaseId, "ix_verification_decisions_case_id");

        builder.Property(x => x.ReviewerId).HasColumnName("reviewer_id").IsRequired();
        builder.HasIndex(x => x.ReviewerId).HasDatabaseName("ix_verification_decisions_reviewer_id");

        builder.Property(x => x.ReviewerName).HasColumnName("reviewer_name").HasMaxLength(200).IsRequired();

        builder.Property(x => x.DecisionType)
            .HasColumnName("decision_type")
            .HasConversion<string>()
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.ProcessingStatus)
            .HasColumnName("processing_status")
            .HasConversion<string>()
            .HasMaxLength(50)
            .IsRequired();
        builder.HasIndex(x => x.ProcessingStatus).HasDatabaseName("ix_verification_decisions_processing_status");

        builder.Property(x => x.ReviewNotes).HasColumnName("review_notes").HasMaxLength(2000);
        builder.Property(x => x.DecidedAtUtc).HasColumnName("decided_at_utc").IsRequired();
        builder.Property(x => x.CompletedAtUtc).HasColumnName("completed_at_utc");
        builder.Property(x => x.RetryCount).HasColumnName("retry_count").IsRequired();
        builder.Property(x => x.LastFailureError).HasColumnName("last_failure_error").HasMaxLength(2000);

        builder.Property(x => x.NextRetryAtUtc).HasColumnName("next_retry_at_utc");
        builder.HasIndex(x => x.NextRetryAtUtc).HasDatabaseName("ix_verification_decisions_next_retry_at_utc");

        builder.Property(x => x.IsExhausted).HasColumnName("is_exhausted").IsRequired();

        builder.Property(x => x.LeaseOwner).HasColumnName("lease_owner").HasMaxLength(100);
        builder.Property(x => x.LeaseToken).HasColumnName("lease_token");
        builder.Property(x => x.LeaseExpiresAtUtc).HasColumnName("lease_expires_at_utc");
        builder.Property(x => x.LastAttemptAtUtc).HasColumnName("last_attempt_at_utc");
        builder.Property(x => x.TargetDraftId).HasColumnName("target_draft_id");
        builder.Property(x => x.TargetActivityKind).HasColumnName("target_activity_kind").HasMaxLength(50);

        // PostgreSQL native row concurrency via xmin (without duplicating ConcurrencyVersion)
        builder.Property(x => x.xmin).HasColumnName("xmin").IsRowVersion();

        // Enforce at most one non-completed (in-flight) decision per VerificationCase while preserving historical Completed rows across ReopenCase cycles
        builder.HasIndex(x => x.CaseId, "uq_verification_decisions_active_case")
            .IsUnique()
            .HasFilter("processing_status IN ('PendingPromotion', 'PromotionFailed', 'PendingDraftReopen', 'DraftReopenFailed', 'RetryingUnderAdminOverride')");

        builder.HasIndex(x => new { x.ProcessingStatus, x.IsExhausted, x.NextRetryAtUtc, x.LeaseExpiresAtUtc })
            .HasDatabaseName("ix_verification_decisions_retry_queue");

        builder.HasMany(x => x.RejectionReasons)
            .WithOne(r => r.Decision)
            .HasForeignKey(r => r.DecisionId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

