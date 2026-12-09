using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class RestrictedAccessRecordConfiguration : IEntityTypeConfiguration<RestrictedAccessRecord>
{
    public void Configure(EntityTypeBuilder<RestrictedAccessRecord> builder)
    {
        builder.ToTable("restricted_access_records", "identity", t =>
        {
            t.HasCheckConstraint(
                "chk_restricted_access_records_issuance_status",
                "issuance_status IN ('Pending', 'Active', 'Failed', 'Revoked', 'Expired')");

            t.HasCheckConstraint(
                "chk_restricted_access_records_support_review_status",
                "support_review_status IN ('NotRequired', 'RequiresSupportReview', 'Resolved')");

            t.HasCheckConstraint(
                "chk_restricted_access_records_issuance_consistency",
                "(issuance_status IN ('Pending', 'Failed') AND issued_at_utc IS NULL AND expires_at_utc IS NULL AND credential_hash IS NULL) OR (issuance_status IN ('Active', 'Revoked', 'Expired') AND issued_at_utc IS NOT NULL AND expires_at_utc IS NOT NULL AND credential_hash IS NOT NULL AND expires_at_utc > issued_at_utc)");

            t.HasCheckConstraint(
                "chk_restricted_access_records_support_review_consistency",
                "(support_review_status = 'NotRequired' AND support_review_required_at_utc IS NULL) OR (support_review_status IN ('RequiresSupportReview', 'Resolved') AND support_review_required_at_utc IS NOT NULL)");

            t.HasCheckConstraint(
                "chk_restricted_access_records_client_channel",
                "client_channel IN ('Mobile', 'WebPlatform', 'PartnerWeb')");
        });

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id)
            .HasColumnName("id");

        builder.Property(x => x.UserId)
            .HasColumnName("user_id")
            .IsRequired();

        builder.HasOne<ApplicationUser>()
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(x => x.IssuanceAttemptId)
            .HasColumnName("issuance_attempt_id")
            .IsRequired();

        builder.Property(x => x.LoginAttemptId)
            .HasColumnName("login_attempt_id")
            .IsRequired();

        builder.Property(x => x.TrustedDeviceId)
            .HasColumnName("trusted_device_id")
            .IsRequired(false);

        builder.HasOne(x => x.TrustedDevice)
            .WithMany()
            .HasForeignKey(x => x.TrustedDeviceId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(x => x.DeviceUuid)
            .HasColumnName("device_uuid")
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(x => x.DeviceName)
            .HasColumnName("device_name")
            .HasMaxLength(150)
            .IsRequired(false);

        builder.Property(x => x.ClientChannel)
            .HasColumnName("client_channel")
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(x => x.ApplicationScope)
            .HasColumnName("application_scope")
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.CredentialHash)
            .HasColumnName("credential_hash")
            .IsRequired(false);

        builder.Property(x => x.CredentialKeyVersion)
            .HasColumnName("credential_key_version")
            .HasMaxLength(50)
            .IsRequired(false);

        builder.Property(x => x.IssuanceStatus)
            .HasColumnName("issuance_status")
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(x => x.SupportReviewStatus)
            .HasColumnName("support_review_status")
            .HasMaxLength(30)
            .HasDefaultValue("NotRequired")
            .IsRequired();

        builder.Property(x => x.IssuanceStartedAtUtc)
            .HasColumnName("issuance_started_at_utc")
            .IsRequired();

        builder.Property(x => x.IssuedAtUtc)
            .HasColumnName("issued_at_utc")
            .IsRequired(false);

        builder.Property(x => x.ExpiresAtUtc)
            .HasColumnName("expires_at_utc")
            .IsRequired(false);

        builder.Property(x => x.LastStatusCheckedAtUtc)
            .HasColumnName("last_status_checked_at_utc")
            .IsRequired(false);

        builder.Property(x => x.SupportReviewRequiredAtUtc)
            .HasColumnName("support_review_required_at_utc")
            .IsRequired(false);

        builder.Property(x => x.ReplacesRecordId)
            .HasColumnName("replaces_record_id")
            .IsRequired(false);

        builder.HasOne(x => x.ReplacesRecord)
            .WithMany()
            .HasForeignKey(x => x.ReplacesRecordId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(x => x.ReplacedAtUtc)
            .HasColumnName("replaced_at_utc")
            .IsRequired(false);

        builder.Property(x => x.RevokedAtUtc)
            .HasColumnName("revoked_at_utc")
            .IsRequired(false);

        builder.Property(x => x.RevokeReasonCode)
            .HasColumnName("revoke_reason_code")
            .HasMaxLength(64)
            .IsRequired(false);

        builder.Property(x => x.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(x => x.UpdatedAtUtc)
            .HasColumnName("updated_at_utc")
            .IsRequired();

        builder.HasIndex(x => new { x.UserId, x.ApplicationScope })
            .HasDatabaseName("ux_restricted_access_records_user_application_scope_active")
            .IsUnique()
            .HasFilter("issuance_status IN ('Pending', 'Active')");

        builder.HasIndex(x => new { x.UserId, x.ApplicationScope, x.IssuanceStatus })
            .HasDatabaseName("ix_restricted_access_records_user_scope_status");

        builder.HasIndex(x => x.ExpiresAtUtc)
            .HasDatabaseName("ix_restricted_access_records_expires_at_utc")
            .HasFilter("expires_at_utc IS NOT NULL");

        builder.HasIndex(x => x.IssuanceAttemptId)
            .HasDatabaseName("ix_restricted_access_records_issuance_attempt_id");

        builder.HasIndex(x => x.TrustedDeviceId)
            .HasDatabaseName("ix_restricted_access_records_trusted_device_id")
            .HasFilter("trusted_device_id IS NOT NULL");

        builder.HasIndex(x => x.ReplacesRecordId)
            .HasDatabaseName("ix_restricted_access_records_replaces_record_id")
            .HasFilter("replaces_record_id IS NOT NULL");
    }
}
