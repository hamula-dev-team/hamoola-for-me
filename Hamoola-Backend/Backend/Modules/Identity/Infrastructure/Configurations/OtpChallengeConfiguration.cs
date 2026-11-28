using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class OtpChallengeConfiguration : IEntityTypeConfiguration<OtpChallenge>
{
    public void Configure(EntityTypeBuilder<OtpChallenge> builder)
    {
        builder.ToTable("otp_challenges", "identity");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id)
            .HasColumnName("id");

        builder.Property(x => x.PhoneNumber)
            .HasColumnName("phone_number")
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(x => x.RegistrationBindingId)
            .HasColumnName("registration_binding_id")
            .IsRequired();

        builder.HasIndex(x => x.RegistrationBindingId)
            .HasDatabaseName("ix_otp_challenges_registration_binding_id");

        builder.Property(x => x.CodeHash)
            .HasColumnName("code_hash")
            .HasMaxLength(256)
            .IsRequired();

        builder.Property(x => x.HmacKeyVersion)
            .HasColumnName("hmac_key_version")
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.ExpiresAtUtc)
            .HasColumnName("expires_at_utc")
            .IsRequired();

        builder.Property(x => x.ResendAvailableAtUtc)
            .HasColumnName("resend_available_at_utc")
            .IsRequired();

        builder.Property(x => x.AttemptCount)
            .HasColumnName("attempt_count")
            .HasDefaultValue(0)
            .IsRequired();

        builder.Property(x => x.ResendCount)
            .HasColumnName("resend_count")
            .HasDefaultValue(0)
            .IsRequired();

        builder.Property(x => x.State)
            .HasColumnName("state")
            .HasDefaultValue(0)
            .IsRequired();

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

        builder.HasIndex(x => new { x.PhoneNumber, x.ExpiresAtUtc })
            .HasDatabaseName("ix_otp_challenges_phone_number_expires_at");
    }
}

