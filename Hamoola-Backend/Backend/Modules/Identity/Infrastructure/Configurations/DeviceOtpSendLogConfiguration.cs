using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class DeviceOtpSendLogConfiguration : IEntityTypeConfiguration<DeviceOtpSendLog>
{
    public void Configure(EntityTypeBuilder<DeviceOtpSendLog> builder)
    {
        builder.ToTable("device_otp_send_logs", "identity", t =>
        {
            t.HasCheckConstraint(
                "chk_device_otp_send_logs_status",
                "status IN ('Reserved', 'Succeeded', 'FailedReleased')");

            t.HasCheckConstraint(
                "chk_device_otp_send_logs_status_timestamps",
                "(status = 'Reserved' AND reservation_expires_at_utc IS NOT NULL AND completed_at_utc IS NULL) OR (status IN ('Succeeded', 'FailedReleased') AND reservation_expires_at_utc IS NULL AND completed_at_utc IS NOT NULL)");
        });

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id)
            .HasColumnName("id");

        builder.Property(x => x.ChallengeId)
            .HasColumnName("challenge_id")
            .IsRequired();

        builder.HasOne(x => x.Challenge)
            .WithMany()
            .HasForeignKey(x => x.ChallengeId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(x => x.UserId)
            .HasColumnName("user_id")
            .IsRequired();

        builder.Property(x => x.PhoneNumberE164)
            .HasColumnName("phone_number_e164")
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(x => x.Purpose)
            .HasColumnName("purpose")
            .HasMaxLength(40)
            .IsRequired();

        builder.Property(x => x.Status)
            .HasColumnName("status")
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(x => x.SentAtUtc)
            .HasColumnName("sent_at_utc")
            .IsRequired();

        builder.Property(x => x.ReservationExpiresAtUtc)
            .HasColumnName("reservation_expires_at_utc")
            .IsRequired(false);

        builder.Property(x => x.CompletedAtUtc)
            .HasColumnName("completed_at_utc")
            .IsRequired(false);

        builder.HasIndex(x => new { x.PhoneNumberE164, x.Purpose, x.SentAtUtc })
            .HasDatabaseName("ix_device_otp_send_logs_phone_purpose_sent");

        builder.HasIndex(x => new { x.PhoneNumberE164, x.Purpose, x.ReservationExpiresAtUtc })
            .HasDatabaseName("ix_device_otp_send_logs_reserved_expiry")
            .HasFilter("status = 'Reserved'");

        builder.HasIndex(x => new { x.ChallengeId, x.SentAtUtc })
            .HasDatabaseName("ix_device_otp_send_logs_challenge_sent");
    }
}
