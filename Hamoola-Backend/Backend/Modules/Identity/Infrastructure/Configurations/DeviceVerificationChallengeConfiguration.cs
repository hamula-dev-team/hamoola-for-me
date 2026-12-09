using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class DeviceVerificationChallengeConfiguration : IEntityTypeConfiguration<DeviceVerificationChallenge>
{
    public void Configure(EntityTypeBuilder<DeviceVerificationChallenge> builder)
    {
        builder.ToTable("device_verification_challenges", "identity", t =>
        {
            t.HasCheckConstraint(
                "chk_device_verification_challenges_counters",
                "failed_attempts >= 0 AND resend_count >= 0");

            t.HasCheckConstraint(
                "chk_device_verification_challenges_consumed_sync",
                "(is_consumed = FALSE AND consumed_at_utc IS NULL) OR (is_consumed = TRUE AND consumed_at_utc IS NOT NULL)");

            t.HasCheckConstraint(
                "chk_device_verification_challenges_send_timestamps_sync",
                "(last_sent_at_utc IS NULL AND resend_available_at_utc IS NULL AND expires_at_utc IS NULL) OR (last_sent_at_utc IS NOT NULL AND resend_available_at_utc IS NOT NULL AND expires_at_utc IS NOT NULL)");

            t.HasCheckConstraint(
                "chk_device_verification_challenges_purpose",
                "purpose IN ('NewDeviceLogin', 'TrustExpiredRelogin', 'AccountRecoveryKeepPhone', 'ChangePasswordVerification')");

            t.HasCheckConstraint(
                "chk_device_verification_challenges_context_consistency",
                "NOT (login_attempt_id IS NOT NULL AND user_session_id IS NOT NULL) AND ((purpose = 'NewDeviceLogin' AND login_attempt_id IS NOT NULL AND user_session_id IS NULL) OR (purpose = 'TrustExpiredRelogin' AND login_attempt_id IS NOT NULL AND trusted_device_id IS NOT NULL AND user_session_id IS NULL) OR (purpose = 'AccountRecoveryKeepPhone' AND login_attempt_id IS NULL AND user_session_id IS NULL) OR (purpose = 'ChangePasswordVerification' AND login_attempt_id IS NULL AND user_session_id IS NOT NULL))");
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

        builder.Property(x => x.LoginAttemptId)
            .HasColumnName("login_attempt_id")
            .IsRequired(false);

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

        builder.Property(x => x.Platform)
            .HasColumnName("platform")
            .HasMaxLength(50)
            .IsRequired(false);

        builder.Property(x => x.ClientChannel)
            .HasColumnName("client_channel")
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(x => x.ApplicationScope)
            .HasColumnName("application_scope")
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.Purpose)
            .HasColumnName("purpose")
            .HasMaxLength(40)
            .IsRequired();

        builder.Property(x => x.PhoneNumberE164)
            .HasColumnName("phone_number_e164")
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(x => x.OtpDigest)
            .HasColumnName("otp_digest")
            .IsRequired();

        builder.Property(x => x.HmacKeyVersion)
            .HasColumnName("hmac_key_version")
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.CanVerifyOtp)
            .HasColumnName("can_verify_otp")
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(x => x.FailedAttempts)
            .HasColumnName("failed_attempts")
            .HasDefaultValue(0)
            .IsRequired();

        builder.Property(x => x.ResendCount)
            .HasColumnName("resend_count")
            .HasDefaultValue(0)
            .IsRequired();

        builder.Property(x => x.LastSentAtUtc)
            .HasColumnName("last_sent_at_utc")
            .IsRequired(false);

        builder.Property(x => x.ResendAvailableAtUtc)
            .HasColumnName("resend_available_at_utc")
            .IsRequired(false);

        builder.Property(x => x.ExpiresAtUtc)
            .HasColumnName("expires_at_utc")
            .IsRequired(false);

        builder.Property(x => x.IsConsumed)
            .HasColumnName("is_consumed")
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(x => x.ConsumedAtUtc)
            .HasColumnName("consumed_at_utc")
            .IsRequired(false);

        builder.Property(x => x.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(x => x.UserSessionId)
            .HasColumnName("user_session_id")
            .IsRequired(false);

        builder.HasOne(x => x.UserSession)
            .WithMany()
            .HasForeignKey(x => x.UserSessionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => new { x.UserId, x.Purpose, x.ApplicationScope, x.DeviceUuid })
            .HasDatabaseName("ux_device_verification_challenges_active_context")
            .IsUnique()
            .HasFilter("can_verify_otp = TRUE AND is_consumed = FALSE");

        builder.HasIndex(x => new { x.UserId, x.CreatedAtUtc })
            .HasDatabaseName("ix_device_verification_challenges_user_created");

        builder.HasIndex(x => x.LoginAttemptId)
            .HasDatabaseName("ix_device_verification_challenges_login_attempt_id")
            .HasFilter("login_attempt_id IS NOT NULL");

        builder.HasIndex(x => x.TrustedDeviceId)
            .HasDatabaseName("ix_device_verification_challenges_trusted_device_id")
            .HasFilter("trusted_device_id IS NOT NULL");

        builder.HasIndex(x => x.UserSessionId)
            .HasDatabaseName("ix_device_verification_challenges_user_session_id")
            .HasFilter("user_session_id IS NOT NULL");

        builder.HasIndex(x => x.ExpiresAtUtc)
            .HasDatabaseName("ix_device_verification_challenges_expires_at_utc");
    }
}
