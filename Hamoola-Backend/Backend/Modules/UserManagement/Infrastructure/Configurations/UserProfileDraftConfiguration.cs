using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class UserProfileDraftConfiguration : IEntityTypeConfiguration<UserProfileDraft>
{
    public void Configure(EntityTypeBuilder<UserProfileDraft> builder)
    {
        builder.ToTable("user_profile_drafts", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id").IsRequired();
        builder.HasIndex(x => x.UserProfileId).IsUnique().HasDatabaseName("ix_user_profile_drafts_user_profile_id");

        builder.Property(x => x.FullName).HasColumnName("full_name").HasMaxLength(200).IsRequired();
        builder.Property(x => x.DraftStatus).HasColumnName("draft_status").HasMaxLength(50).IsRequired().HasDefaultValue("Draft");
        builder.Property(x => x.CommonIdentityPayload).HasColumnName("common_identity_payload").HasColumnType("jsonb");
        builder.Property(x => x.SpecializedPayload).HasColumnName("specialized_payload").HasColumnType("jsonb");
        builder.Property(x => x.EditVersion).HasColumnName("edit_version").IsConcurrencyToken().IsRequired().HasDefaultValue(1);
        builder.Property(x => x.LastActivityAtUtc).HasColumnName("last_activity_at_utc").IsRequired();
        builder.Property(x => x.FrozenAtUtc).HasColumnName("frozen_at_utc");
        builder.Property(x => x.ResumedAtUtc).HasColumnName("resumed_at_utc");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}

