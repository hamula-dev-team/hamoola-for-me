using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class PasswordRecoverySendLogConfiguration : IEntityTypeConfiguration<PasswordRecoverySendLog>
{
    public void Configure(EntityTypeBuilder<PasswordRecoverySendLog> builder)
    {
        builder.ToTable("password_recovery_send_logs", "identity");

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
            .HasDatabaseName("ix_password_recovery_send_logs_phone_sent_at");
    }
}

