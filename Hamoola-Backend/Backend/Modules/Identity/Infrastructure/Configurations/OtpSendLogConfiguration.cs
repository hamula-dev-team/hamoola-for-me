using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class OtpSendLogConfiguration : IEntityTypeConfiguration<OtpSendLog>
{
    public void Configure(EntityTypeBuilder<OtpSendLog> builder)
    {
        builder.ToTable("otp_send_logs", "identity", t =>
        {
            t.HasCheckConstraint(
                "ck_otp_send_logs_valid_status",
                "status IN ('Reserved', 'Succeeded', 'FailedReleased')");
        });

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id)
            .HasColumnName("id");

        builder.Property(x => x.PhoneNumber)
            .HasColumnName("phone_number")
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(x => x.SentAtUtc)
            .HasColumnName("sent_at_utc")
            .IsRequired();

        builder.Property(x => x.Status)
            .HasColumnName("status")
            .HasMaxLength(20)
            .HasDefaultValue("Succeeded")
            .IsRequired();

        builder.Property(x => x.ReservationExpiresAtUtc)
            .HasColumnName("reservation_expires_at_utc")
            .IsRequired(false);

        builder.HasIndex(x => new { x.PhoneNumber, x.SentAtUtc })
            .HasDatabaseName("ix_otp_send_logs_phone_number_sent_at_utc");

        builder.HasIndex(x => new { x.PhoneNumber, x.Status, x.SentAtUtc })
            .HasDatabaseName("ix_otp_send_logs_phone_number_status_sent_at_utc");
    }
}

