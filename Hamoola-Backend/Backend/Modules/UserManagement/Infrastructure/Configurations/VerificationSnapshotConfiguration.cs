using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class VerificationSnapshotConfiguration : IEntityTypeConfiguration<VerificationSnapshot>
{
    public void Configure(EntityTypeBuilder<VerificationSnapshot> builder)
    {
        builder.ToTable("verification_snapshots", "user_management", t =>
            t.HasCheckConstraint(
                "ck_verification_snapshots_valid_draft_subject_type",
                "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial', 'TransportOfficeFoundation', 'TransportOfficeCargoOfficeLicense', 'TransportOfficeCargoAgencyLicense', 'TransportCompanyFoundation', 'TransportCompanyLicense')"));

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id").IsRequired();
        builder.HasIndex(x => x.UserProfileId).HasDatabaseName("ix_verification_snapshots_user_profile_id");

        builder.Property(x => x.SubmissionNumber).HasColumnName("submission_number").IsRequired();
        builder.Property(x => x.AccountType).HasColumnName("account_type").HasMaxLength(50).IsRequired();
        builder.Property(x => x.DraftSubjectType).HasColumnName("draft_subject_type").HasConversion<string>().HasMaxLength(50).IsRequired(false);
        builder.Property(x => x.SnapshotDataPayload).HasColumnName("snapshot_data_payload").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.SnapshotSha256).HasColumnName("snapshot_sha256").HasMaxLength(64).IsRequired();
        builder.Property(x => x.CapturedAtUtc).HasColumnName("captured_at_utc").IsRequired();

        builder.HasOne(x => x.VerificationRequest)
            .WithOne(x => x.Snapshot)
            .HasForeignKey<VerificationRequest>(x => x.SnapshotId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

