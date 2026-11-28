using Hamoola.Administration.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Administration.Infrastructure.Configurations;

public sealed class VerificationClaimConfiguration : IEntityTypeConfiguration<VerificationClaim>
{
    public void Configure(EntityTypeBuilder<VerificationClaim> builder)
    {
        builder.ToTable("verification_claims", "administration");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");

        builder.Property(x => x.CaseId).HasColumnName("case_id").IsRequired();
        builder.HasIndex(x => x.CaseId).HasDatabaseName("ix_verification_claims_case_id");

        builder.Property(x => x.ReviewerId).HasColumnName("reviewer_id").IsRequired();
        builder.HasIndex(x => x.ReviewerId).HasDatabaseName("ix_verification_claims_reviewer_id");

        builder.Property(x => x.ReviewerName).HasColumnName("reviewer_name").HasMaxLength(200).IsRequired();
        builder.Property(x => x.ClaimedAtUtc).HasColumnName("claimed_at_utc").IsRequired();
        builder.Property(x => x.ExpiresAtUtc).HasColumnName("expires_at_utc").IsRequired();
        builder.HasIndex(x => x.ExpiresAtUtc).HasDatabaseName("ix_verification_claims_expires_at_utc");

        builder.Property(x => x.ReleasedAtUtc).HasColumnName("released_at_utc");

        builder.Property(x => x.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(50)
            .IsRequired();
        builder.HasIndex(x => x.Status).HasDatabaseName("ix_verification_claims_status");

        builder.Property(x => x.ExtensionCount).HasColumnName("extension_count").IsRequired();
        builder.Property(x => x.ReleaseReason).HasColumnName("release_reason").HasMaxLength(500);

        builder.Property(x => x.ConcurrencyVersion)
            .HasColumnName("concurrency_version")
            .IsConcurrencyToken()
            .IsRequired();
    }
}

