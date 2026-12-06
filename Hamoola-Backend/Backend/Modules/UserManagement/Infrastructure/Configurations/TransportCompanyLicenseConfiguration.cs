using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportCompanyLicenseConfiguration : IEntityTypeConfiguration<TransportCompanyLicense>
{
    public void Configure(EntityTypeBuilder<TransportCompanyLicense> builder)
    {
        builder.ToTable("transport_company_licenses", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.TransportCompanyProfileId).HasColumnName("transport_company_profile_id").IsRequired();

        builder.Property(x => x.ActivityKind)
            .HasColumnName("activity_kind")
            .HasConversion<int>()
            .IsRequired();

        builder.Property(x => x.AuthorizationStatus)
            .HasColumnName("authorization_status")
            .HasConversion<int>()
            .HasDefaultValue(TransportCompanyAuthorizationStatus.NotApproved)
            .IsRequired();

        builder.Property(x => x.IsCurrent).HasColumnName("is_current").HasDefaultValue(true).IsRequired();

        builder.Property(x => x.ActiveEffectiveVersionId).HasColumnName("active_effective_version_id");
        builder.Property(x => x.LatestApprovedVersionId).HasColumnName("latest_approved_version_id");

        builder.Property(x => x.SuspendedReason).HasColumnName("suspended_reason");
        builder.Property(x => x.RevokedReason).HasColumnName("revoked_reason");

        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.xmin).HasColumnName("xmin").IsRowVersion();

        // Unique partial index: only one current license per profile + activity kind
        builder.HasIndex(x => new { x.TransportCompanyProfileId, x.ActivityKind })
            .HasDatabaseName("uq_single_current_activity_license")
            .IsUnique()
            .HasFilter("is_current = true");

        builder.HasIndex(x => x.AuthorizationStatus)
            .HasDatabaseName("ix_transport_company_licenses_status");

        builder.HasOne(x => x.Profile)
            .WithMany(p => p.Licenses)
            .HasForeignKey(x => x.TransportCompanyProfileId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.ActiveEffectiveVersion)
            .WithMany()
            .HasForeignKey(x => x.ActiveEffectiveVersionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.LatestApprovedVersion)
            .WithMany()
            .HasForeignKey(x => x.LatestApprovedVersionId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

