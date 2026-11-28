using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class OtpSendLogConfiguration : IEntityTypeConfiguration<OtpSendLog>
{
    public void Configure(EntityTypeBuilder<OtpSendLog> builder)
    {
        builder.ToTable("otp_send_logs", "identity");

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

        builder.HasIndex(x => new { x.PhoneNumber, x.SentAtUtc })
            .HasDatabaseName("ix_otp_send_logs_phone_number_sent_at_utc");
    }
}

