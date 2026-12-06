using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class DriverLicenseDraftConfiguration : IEntityTypeConfiguration<DriverLicenseDraft>
{
    public void Configure(EntityTypeBuilder<DriverLicenseDraft> builder)
    {
        builder.ToTable("driver_license_drafts", "user_management", t =>
        {
            t.HasCheckConstraint(
                "ck_driver_license_drafts_valid_license_type",
                "license_type IS NULL OR license_type IN ('HeavyTransport', 'PublicWorksVehicles', 'LightTransport')");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id").IsRequired();
        builder.HasIndex(x => x.UserProfileId)
            .IsUnique()
            .HasDatabaseName("ix_driver_license_drafts_user_profile_id");

        builder.Property(x => x.DraftStatus)
            .HasColumnName("draft_status")
            .HasMaxLength(50)
            .IsRequired()
            .HasDefaultValue("Draft");

        builder.Property(x => x.LicenseNumber).HasColumnName("license_number").HasMaxLength(64);
        builder.Property(x => x.LicenseType)
            .HasColumnName("license_type")
            .HasConversion<string>()
            .HasMaxLength(50);
        builder.Property(x => x.IssueDate).HasColumnName("issue_date");
        builder.Property(x => x.ExpiryDate).HasColumnName("expiry_date");
        builder.Property(x => x.IssuingAuthority).HasColumnName("issuing_authority").HasMaxLength(150);
        builder.Property(x => x.EditVersion).HasColumnName("edit_version").IsRequired().HasDefaultValue(1);
        builder.Property(x => x.LastActivityAtUtc).HasColumnName("last_activity_at_utc").IsRequired();
        builder.Property(x => x.FrozenAtUtc).HasColumnName("frozen_at_utc");
        builder.Property(x => x.ResumedAtUtc).HasColumnName("resumed_at_utc");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
        builder.Property(x => x.ConcurrencyVersion).HasColumnName("concurrency_version").IsConcurrencyToken().IsRequired().HasDefaultValue(1);

        builder.HasOne(x => x.UserProfile)
            .WithMany()
            .HasForeignKey(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
