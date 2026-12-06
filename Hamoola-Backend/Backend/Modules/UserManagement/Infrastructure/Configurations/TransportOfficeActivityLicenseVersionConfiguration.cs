using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportOfficeActivityLicenseVersionConfiguration : IEntityTypeConfiguration<TransportOfficeActivityLicenseVersion>
{
    public void Configure(EntityTypeBuilder<TransportOfficeActivityLicenseVersion> builder)
    {
        builder.ToTable("transport_office_activity_license_versions", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.ActivityAuthorizationId).HasColumnName("activity_authorization_id").IsRequired();
        builder.Property(x => x.VersionNumber).HasColumnName("version_number").IsRequired();
        builder.HasIndex(x => new { x.ActivityAuthorizationId, x.VersionNumber })
            .IsUnique()
            .HasDatabaseName("ix_transport_office_license_versions_auth_version");

        builder.Property(x => x.LicenseSnapshotId).HasColumnName("license_snapshot_id").IsRequired();
        builder.Property(x => x.VerificationRequestId).HasColumnName("verification_request_id").IsRequired();
        builder.Property(x => x.ApprovedLicenseDocumentId).HasColumnName("approved_license_document_id").IsRequired();

        builder.Property(x => x.TransportLicenseNumber).HasColumnName("transport_license_number").HasMaxLength(80).IsRequired();
        builder.Property(x => x.IssuingAuthorityId).HasColumnName("issuing_authority_id");
        builder.Property(x => x.CustomIssuingAuthorityName).HasColumnName("custom_issuing_authority_name").HasMaxLength(200);
        builder.Property(x => x.LicenseGovernorateCode).HasColumnName("license_governorate_code").HasMaxLength(60).IsRequired();
        builder.Property(x => x.LicenseBranchName).HasColumnName("license_branch_name").HasMaxLength(150);
        builder.Property(x => x.LicensedEntityName).HasColumnName("licensed_entity_name").HasMaxLength(250).IsRequired();
        builder.Property(x => x.LicensedActivityText).HasColumnName("licensed_activity_text").HasMaxLength(300).IsRequired();
        builder.Property(x => x.TransportCategory).HasColumnName("transport_category").HasMaxLength(100);
        builder.Property(x => x.LicenseIssueDate).HasColumnName("license_issue_date").IsRequired();
        builder.Property(x => x.LicenseExpiryDate).HasColumnName("license_expiry_date");

        builder.Property(x => x.SubmittedAgainstFoundationSnapshotId).HasColumnName("submitted_against_foundation_snapshot_id").IsRequired();
        builder.Property(x => x.SubmittedAgainstFoundationVersion).HasColumnName("submitted_against_foundation_version").IsRequired();
        builder.Property(x => x.LastReviewedFoundationSnapshotId).HasColumnName("last_reviewed_foundation_snapshot_id").IsRequired();
        builder.Property(x => x.LastReviewedFoundationVersion).HasColumnName("last_reviewed_foundation_version").IsRequired();

        builder.Property(x => x.ApprovedByAdminId).HasColumnName("approved_by_admin_id").IsRequired();
        builder.Property(x => x.ApprovedAtUtc).HasColumnName("approved_at_utc").IsRequired();

        builder.HasOne(x => x.ActivityAuthorization)
            .WithMany(a => a.Versions)
            .HasForeignKey(x => x.ActivityAuthorizationId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

