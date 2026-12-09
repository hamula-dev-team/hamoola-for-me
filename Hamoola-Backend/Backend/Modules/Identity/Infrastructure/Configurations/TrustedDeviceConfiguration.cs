using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class TrustedDeviceConfiguration : IEntityTypeConfiguration<TrustedDevice>
{
    public void Configure(EntityTypeBuilder<TrustedDevice> builder)
    {
        builder.ToTable("trusted_devices", "identity", t =>
        {
            t.HasCheckConstraint(
                "chk_trusted_devices_revocation_consistency",
                "(is_revoked = FALSE AND revoked_at_utc IS NULL) OR (is_revoked = TRUE AND revoked_at_utc IS NOT NULL)");

            t.HasCheckConstraint(
                "chk_trusted_devices_primary_not_revoked",
                "NOT (is_primary = TRUE AND is_revoked = TRUE)");

            t.HasCheckConstraint(
                "chk_trusted_devices_trust_window",
                "trust_expires_at_utc > trusted_at_utc");

            t.HasCheckConstraint(
                "chk_trusted_devices_client_channel",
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
            .OnDelete(DeleteBehavior.Cascade);

        builder.Property(x => x.DeviceUuid)
            .HasColumnName("device_uuid")
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(x => x.DeviceSecretTokenHash)
            .HasColumnName("device_secret_token_hash")
            .IsRequired();

        builder.Property(x => x.PreviousDeviceSecretTokenHash)
            .HasColumnName("previous_device_secret_token_hash")
            .IsRequired(false);

        builder.Property(x => x.PreviousSecretGraceUntilUtc)
            .HasColumnName("previous_secret_grace_until_utc")
            .IsRequired(false);

        builder.Property(x => x.SecretKeyVersion)
            .HasColumnName("secret_key_version")
            .HasMaxLength(50)
            .HasDefaultValue("v1")
            .IsRequired();

        builder.Property(x => x.DeviceName)
            .HasColumnName("device_name")
            .HasMaxLength(150)
            .IsRequired();

        builder.Property(x => x.Platform)
            .HasColumnName("platform")
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.ClientChannel)
            .HasColumnName("client_channel")
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(x => x.IsPrimary)
            .HasColumnName("is_primary")
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(x => x.TrustedAtUtc)
            .HasColumnName("trusted_at_utc")
            .IsRequired();

        builder.Property(x => x.TrustExpiresAtUtc)
            .HasColumnName("trust_expires_at_utc")
            .IsRequired();

        builder.Property(x => x.LastActiveAtUtc)
            .HasColumnName("last_active_at_utc")
            .IsRequired();

        builder.Property(x => x.IsRevoked)
            .HasColumnName("is_revoked")
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(x => x.RevokedAtUtc)
            .HasColumnName("revoked_at_utc")
            .IsRequired(false);

        builder.Property(x => x.RevokeReason)
            .HasColumnName("revoke_reason")
            .HasMaxLength(100)
            .IsRequired(false);

        builder.Property(x => x.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(x => x.UpdatedAtUtc)
            .HasColumnName("updated_at_utc")
            .IsRequired();

        builder.HasIndex(x => new { x.UserId, x.DeviceUuid })
            .HasDatabaseName("ux_trusted_devices_user_device_uuid_active")
            .IsUnique()
            .HasFilter("is_revoked = FALSE");

        builder.HasIndex(x => x.UserId, "ux_trusted_devices_user_single_primary")
            .IsUnique()
            .HasFilter("is_primary = TRUE AND is_revoked = FALSE");

        builder.HasIndex(x => x.UserId, "ix_trusted_devices_user_id");
    }
}
