using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class VerificationRequestConfiguration : IEntityTypeConfiguration<VerificationRequest>
{
    public void Configure(EntityTypeBuilder<VerificationRequest> builder)
    {
        builder.ToTable("verification_requests", "user_management", t =>
            t.HasCheckConstraint(
                "ck_verification_requests_valid_draft_subject_type",
                "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial', 'TransportOfficeFoundation', 'TransportOfficeCargoOfficeLicense', 'TransportOfficeCargoAgencyLicense', 'TransportCompanyFoundation', 'TransportCompanyLicense')"));

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id").IsRequired();
        builder.Property(x => x.SnapshotId).HasColumnName("snapshot_id").IsRequired();
        builder.HasIndex(x => x.SnapshotId).IsUnique().HasDatabaseName("ix_verification_requests_snapshot_id");
        builder.HasIndex(x => x.UserProfileId).HasDatabaseName("ix_verification_requests_user_profile_id");

        builder.Property(x => x.SubmissionNumber).HasColumnName("submission_number").IsRequired();
        builder.Property(x => x.DraftSubjectType).HasColumnName("draft_subject_type").HasConversion<string>().HasMaxLength(50).IsRequired(false);
        builder.Property(x => x.RequestStatus).HasColumnName("request_status").HasMaxLength(50).IsRequired().HasDefaultValue("Pending");
        builder.Property(x => x.ReviewerAdminId).HasColumnName("reviewer_admin_id");
        builder.Property(x => x.SubmittedAtUtc).HasColumnName("submitted_at_utc").IsRequired();
        builder.Property(x => x.ClaimedAtUtc).HasColumnName("claimed_at_utc");
        builder.Property(x => x.DecidedAtUtc).HasColumnName("decided_at_utc");
        builder.Property(x => x.RejectionReasonSummary).HasColumnName("rejection_reason_summary").HasMaxLength(1000);

        builder.Property(x => x.IngestionStatus)
            .HasColumnName("ingestion_status")
            .HasConversion<string>()
            .HasMaxLength(50)
            .IsRequired()
            .HasDefaultValue(CaseIngestionStatus.NotAttempted);
        builder.HasIndex(x => x.IngestionStatus).HasDatabaseName("ix_verification_requests_ingestion_status");

        builder.Property(x => x.IngestionCaseId).HasColumnName("ingestion_case_id");
        builder.Property(x => x.IngestionAttemptCount).HasColumnName("ingestion_attempt_count").IsRequired().HasDefaultValue(0);
        builder.Property(x => x.LastIngestionAttemptAtUtc).HasColumnName("last_ingestion_attempt_at_utc");
        builder.Property(x => x.NextIngestionRetryAtUtc).HasColumnName("next_ingestion_retry_at_utc");
        builder.HasIndex(x => x.NextIngestionRetryAtUtc).HasDatabaseName("ix_verification_requests_next_ingestion_retry_at_utc");

        builder.Property(x => x.LastIngestionError).HasColumnName("last_ingestion_error").HasMaxLength(2000);
        builder.Property(x => x.IngestionDeliveredAtUtc).HasColumnName("ingestion_delivered_at_utc");
        builder.Property(x => x.IngestionLeaseOwner).HasColumnName("ingestion_lease_owner").HasMaxLength(100);
        builder.Property(x => x.IngestionLeaseExpiresAtUtc).HasColumnName("ingestion_lease_expires_at_utc");
        builder.HasIndex(x => x.IngestionLeaseExpiresAtUtc).HasDatabaseName("ix_verification_requests_ingestion_lease_expires_at_utc");

        builder.Property(x => x.ConcurrencyVersion)
            .HasColumnName("concurrency_version")
            .IsConcurrencyToken()
            .IsRequired()
            .HasDefaultValue(1);

        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}

