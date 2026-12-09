using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class UserSessionConfiguration : IEntityTypeConfiguration<UserSession>
{
    public void Configure(EntityTypeBuilder<UserSession> builder)
    {
        builder.ToTable("user_sessions", "identity", t =>
        {
            t.HasCheckConstraint(
                "chk_user_sessions_active_revoked_sync",
                "is_active = FALSE OR revoked_at_utc IS NULL");

            t.HasCheckConstraint(
                "chk_user_sessions_max_cap",
                "is_administrative_session = TRUE OR (max_session_expires_at_utc IS NOT NULL AND max_session_expires_at_utc >= created_at_utc AND refresh_token_expires_at_utc <= max_session_expires_at_utc)");

            t.HasCheckConstraint(
                "chk_user_sessions_device_binding",
                "(is_administrative_session = TRUE AND trusted_device_id IS NULL) OR (is_administrative_session = FALSE AND (is_active = FALSE OR trusted_device_id IS NOT NULL))");

            t.HasCheckConstraint(
                "chk_user_sessions_replacement_consistency",
                "(replaced_by_device_name IS NULL AND replaced_at_utc IS NULL) OR (replaced_by_device_name IS NOT NULL AND replaced_at_utc IS NOT NULL)");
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

        builder.Property(x => x.TrustedDeviceId)
            .HasColumnName("trusted_device_id")
            .IsRequired(false);

        builder.HasOne(x => x.TrustedDevice)
            .WithMany()
            .HasForeignKey(x => x.TrustedDeviceId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => x.TrustedDeviceId)
            .HasDatabaseName("ix_user_sessions_trusted_device_id")
            .HasFilter("trusted_device_id IS NOT NULL");

        builder.Property(x => x.ApplicationScope)
            .HasColumnName("application_scope")
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.ClientChannel)
            .HasColumnName("client_channel")
            .HasMaxLength(30)
            .IsRequired();

        builder.HasIndex(x => new { x.UserId, x.ApplicationScope })
            .HasDatabaseName("ux_user_sessions_user_application_scope_single_active_external")
            .IsUnique()
            .HasFilter("is_active = TRUE AND is_administrative_session = FALSE");

        builder.Property(x => x.DeviceId)
            .HasColumnName("device_id")
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(x => x.DeviceName)
            .HasColumnName("device_name")
            .HasMaxLength(150)
            .IsRequired(false);

        builder.Property(x => x.IpAddress)
            .HasColumnName("ip_address")
            .HasMaxLength(50)
            .IsRequired(false);

        builder.Property(x => x.UserAgent)
            .HasColumnName("user_agent")
            .HasMaxLength(500)
            .IsRequired(false);

        builder.Property(x => x.IsActive)
            .HasColumnName("is_active")
            .HasDefaultValue(true)
            .IsRequired();

        builder.Property(x => x.IsAdministrativeSession)
            .HasColumnName("is_administrative_session")
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(x => x.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(x => x.LastActivityAtUtc)
            .HasColumnName("last_activity_at_utc")
            .IsRequired();

        builder.Property(x => x.ExpiresAtUtc)
            .HasColumnName("expires_at_utc")
            .IsRequired();

        builder.Property(x => x.RefreshTokenExpiresAtUtc)
            .HasColumnName("refresh_token_expires_at_utc")
            .IsRequired();

        builder.Property(x => x.MaxSessionExpiresAtUtc)
            .HasColumnName("max_session_expires_at_utc")
            .IsRequired(false);

        builder.Property(x => x.RevokedAtUtc)
            .HasColumnName("revoked_at_utc")
            .IsRequired(false);

        builder.Property(x => x.RevokeReason)
            .HasColumnName("revoke_reason")
            .HasMaxLength(250)
            .IsRequired(false);

        builder.Property(x => x.RevokeReasonCode)
            .HasColumnName("revoke_reason_code")
            .HasMaxLength(64)
            .IsRequired(false);

        builder.Property(x => x.ReplacedByDeviceName)
            .HasColumnName("replaced_by_device_name")
            .HasMaxLength(150)
            .IsRequired(false);

        builder.Property(x => x.ReplacedAtUtc)
            .HasColumnName("replaced_at_utc")
            .IsRequired(false);

        builder.HasMany(x => x.RefreshTokens)
            .WithOne(x => x.Session)
            .HasForeignKey(x => x.SessionId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
