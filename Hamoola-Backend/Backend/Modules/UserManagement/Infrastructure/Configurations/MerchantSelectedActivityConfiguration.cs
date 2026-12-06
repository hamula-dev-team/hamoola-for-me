using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class MerchantSelectedActivityConfiguration : IEntityTypeConfiguration<MerchantSelectedActivity>
{
    public void Configure(EntityTypeBuilder<MerchantSelectedActivity> builder)
    {
        builder.ToTable("merchant_selected_activities", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id").IsRequired();
        builder.Property(x => x.ActivityCatalogId).HasColumnName("activity_catalog_id").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();

        builder.HasIndex(x => new { x.UserProfileId, x.ActivityCatalogId })
            .IsUnique()
            .HasDatabaseName("ix_merchant_selected_activities_profile_activity");

        builder.HasOne(x => x.UserProfile)
            .WithMany()
            .HasForeignKey(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.ActivityCatalog)
            .WithMany()
            .HasForeignKey(x => x.ActivityCatalogId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

