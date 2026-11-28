using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportOfficeLicenseDraftConfiguration : IEntityTypeConfiguration<TransportOfficeLicenseDraft>
{
    public void Configure(EntityTypeBuilder<TransportOfficeLicenseDraft> builder)
    {
        builder.ToTable("transport_office_license_drafts", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id").IsRequired();
        builder.Property(x => x.ActivityKind).HasColumnName("activity_kind").HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.HasIndex(x => new { x.UserProfileId, x.ActivityKind })
            .IsUnique()
            .HasDatabaseName("ix_transport_office_license_drafts_profile_activity");

        builder.Property(x => x.DraftStatus).HasColumnName("draft_status").HasMaxLength(50).IsRequired().HasDefaultValue("Draft");
        builder.Property(x => x.EditVersion).HasColumnName("edit_version").IsConcurrencyToken().IsRequired().HasDefaultValue(1);
        builder.Property(x => x.SubmissionCycleId).HasColumnName("submission_cycle_id").IsRequired();
        builder.Property(x => x.LicensePayload).HasColumnName("license_payload").HasColumnType("jsonb");
        builder.Property(x => x.LastActivityAtUtc).HasColumnName("last_activity_at_utc");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.HasOne(x => x.UserProfile)
            .WithMany()
            .HasForeignKey(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

