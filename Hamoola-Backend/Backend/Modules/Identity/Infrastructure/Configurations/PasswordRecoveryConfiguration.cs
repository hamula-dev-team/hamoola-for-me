using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class PasswordRecoveryConfiguration : IEntityTypeConfiguration<PasswordRecovery>
{
    public void Configure(EntityTypeBuilder<PasswordRecovery> builder)
    {
        builder.ToTable("password_recoveries", "identity");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id)
            .HasColumnName("id");

        builder.Property(x => x.UserId)
            .HasColumnName("user_id")
            .IsRequired(false);

        builder.HasOne<ApplicationUser>()
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade)
            .IsRequired(false);

        builder.Property(x => x.PhoneNumber)
            .HasColumnName("phone_number")
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(x => x.OtpHash)
            .HasColumnName("otp_hash")
            .IsRequired(false);

        builder.Property(x => x.RecoveryTokenHash)
            .HasColumnName("recovery_token_hash")
            .IsRequired(false);

        builder.HasIndex(x => x.RecoveryTokenHash)
            .IsUnique()
            .HasFilter("recovery_token_hash IS NOT NULL")
            .HasDatabaseName("ix_password_recoveries_recovery_token_hash");

        builder.Property(x => x.CanVerifyOtp)
            .HasColumnName("can_verify_otp")
            .HasDefaultValue(true)
            .IsRequired();

        builder.Property(x => x.FailedAttempts)
            .HasColumnName("failed_attempts")
            .HasDefaultValue(0)
            .IsRequired();

        builder.Property(x => x.IsCompleted)
            .HasColumnName("is_completed")
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(x => x.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(x => x.ExpiresAtUtc)
            .HasColumnName("expires_at_utc")
            .IsRequired();

        builder.Property(x => x.ResendAvailableAtUtc)
            .HasColumnName("resend_available_at_utc")
            .IsRequired();

        builder.Property(x => x.RecoveryTokenExpiresAtUtc)
            .HasColumnName("recovery_token_expires_at_utc")
            .IsRequired(false);

        builder.HasIndex(x => new { x.PhoneNumber, x.ExpiresAtUtc })
            .HasDatabaseName("ix_password_recoveries_phone_expires");
    }
}
