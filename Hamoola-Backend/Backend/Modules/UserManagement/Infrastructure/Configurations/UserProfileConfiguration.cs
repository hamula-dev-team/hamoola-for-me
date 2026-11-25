using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class UserProfileConfiguration : IEntityTypeConfiguration<UserProfile>
{
    public void Configure(EntityTypeBuilder<UserProfile> builder)
    {
        builder.ToTable("user_profiles", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.HasIndex(x => x.UserId).IsUnique().HasDatabaseName("ix_user_profiles_user_id");

        builder.Property(x => x.FullName).HasColumnName("full_name").HasMaxLength(200).IsRequired();
        builder.Property(x => x.AccountType).HasColumnName("account_type").HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.ProfileType).HasColumnName("profile_type").HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.VerificationStatus).HasColumnName("verification_status").HasMaxLength(50).IsRequired().HasDefaultValue("Unverified");
        builder.Property(x => x.VerifiedVersion).HasColumnName("verified_version").IsRequired().HasDefaultValue(0);
        builder.Property(x => x.OfficialIdentityPayload).HasColumnName("official_identity_payload").HasColumnType("jsonb");
        builder.Property(x => x.OfficialIdentityVersion).HasColumnName("official_identity_version").IsRequired().HasDefaultValue(0);
        builder.Property(x => x.IsIdentityApproved).HasColumnName("is_identity_approved").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.ApprovedIdentitySnapshotId).HasColumnName("approved_identity_snapshot_id");
        builder.Property(x => x.ApprovedAtUtc).HasColumnName("approved_at_utc");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Ignore(x => x.IdentityData);

        builder.HasOne(x => x.Draft)
            .WithOne(x => x.UserProfile)
            .HasForeignKey<UserProfileDraft>(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.IndividualProfile)
            .WithOne(x => x.UserProfile)
            .HasForeignKey<IndividualProfile>(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.IndividualMerchantProfile)
            .WithOne(x => x.UserProfile)
            .HasForeignKey<IndividualMerchantProfile>(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.CompanyMerchantProfile)
            .WithOne(x => x.UserProfile)
            .HasForeignKey<CompanyMerchantProfile>(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.DriverProfile)
            .WithOne(x => x.UserProfile)
            .HasForeignKey<DriverProfile>(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.TransportOfficeProfile)
            .WithOne(x => x.UserProfile)
            .HasForeignKey<TransportOfficeProfile>(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.TransportCompanyProfile)
            .WithOne(x => x.UserProfile)
            .HasForeignKey<TransportCompanyProfile>(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.Documents)
            .WithOne(x => x.UserProfile)
            .HasForeignKey(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.VerificationRequests)
            .WithOne(x => x.UserProfile)
            .HasForeignKey(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.Snapshots)
            .WithOne(x => x.UserProfile)
            .HasForeignKey(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

