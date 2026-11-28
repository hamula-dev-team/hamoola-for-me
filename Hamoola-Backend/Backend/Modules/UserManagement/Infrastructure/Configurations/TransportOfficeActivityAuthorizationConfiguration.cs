using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportOfficeActivityAuthorizationConfiguration : IEntityTypeConfiguration<TransportOfficeActivityAuthorization>
{
    public void Configure(EntityTypeBuilder<TransportOfficeActivityAuthorization> builder)
    {
        builder.ToTable("transport_office_activity_authorizations", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.TransportOfficeProfileId).HasColumnName("transport_office_profile_id").IsRequired();
        builder.Property(x => x.ActivityKind).HasColumnName("activity_kind").HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.HasIndex(x => new { x.TransportOfficeProfileId, x.ActivityKind })
            .IsUnique()
            .HasDatabaseName("ix_transport_office_activity_auth_profile_activity");

        builder.Property(x => x.AuthorizationStatus)
            .HasColumnName("authorization_status")
            .HasConversion<string>()
            .HasMaxLength(30)
            .IsRequired()
            .HasDefaultValue(TransportOfficeAuthorizationStatus.NotApproved);

        builder.Property(x => x.CurrentApprovedVersionId).HasColumnName("current_approved_version_id");
        builder.Property(x => x.CurrentVersionNumber).HasColumnName("current_version_number").IsRequired().HasDefaultValue(0);
        builder.Property(x => x.ApprovedLicenseDocumentId).HasColumnName("approved_license_document_id");
        builder.Property(x => x.LicenseExpiryDate).HasColumnName("license_expiry_date");
        builder.Property(x => x.LastReviewedFoundationSnapshotId).HasColumnName("last_reviewed_foundation_snapshot_id");
        builder.Property(x => x.LastReviewedFoundationVersion).HasColumnName("last_reviewed_foundation_version");
        builder.Property(x => x.FoundationChangeReviewRecommended).HasColumnName("foundation_change_review_recommended").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.GovernanceReason).HasColumnName("governance_reason").HasMaxLength(1000);
        builder.Property(x => x.GovernanceAdminId).HasColumnName("governance_admin_id");
        builder.Property(x => x.GovernanceUpdatedAtUtc).HasColumnName("governance_updated_at_utc");
        builder.Property(x => x.ConcurrencyVersion).HasColumnName("concurrency_version").IsConcurrencyToken().IsRequired().HasDefaultValue(1);
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Ignore(x => x.IsApproved);

        builder.HasOne(x => x.TransportOfficeProfile)
            .WithMany(p => p.ActivityAuthorizations)
            .HasForeignKey(x => x.TransportOfficeProfileId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

