using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Configurations;

internal sealed class OtpVerificationConfiguration : IEntityTypeConfiguration<OtpVerification>
{
    public void Configure(EntityTypeBuilder<OtpVerification> builder)
    {
        builder.ToTable("otp_verifications", IdentityDbContext.Schema, t =>
        {
            t.HasCheckConstraint("chk_otp_attempt_count_non_negative", "attempt_count >= 0");
            t.HasCheckConstraint("chk_otp_country_code_format", "country_code ~ '^\\+[0-9]{1,4}$'");
            t.HasCheckConstraint("chk_otp_expires_after_created", "expires_at > created_at");
            t.HasCheckConstraint(
                "chk_otp_phone_number_format",
                "(country_code = '+967' AND phone_number ~ '^(70|71|73|77|78)[0-9]{7}$') OR " +
                "(country_code = '+968' AND phone_number ~ '^[0-9]{8}$') OR " +
                "(country_code IN ('+966', '+971') AND phone_number ~ '^[0-9]{9}$') OR " +
                "(country_code NOT IN ('+967', '+968', '+966', '+971') AND phone_number ~ '^[0-9]{8,12}$')");
            t.HasCheckConstraint("chk_otp_purpose", "purpose IN ('REGISTRATION', 'PASSWORD_RESET', 'PHONE_CHANGE', 'DEVICE_VERIFICATION')");
            t.HasCheckConstraint("chk_otp_verified_after_created", "verified_at IS NULL OR verified_at >= created_at");
            t.HasCheckConstraint("chk_otp_consumed_after_verified", "consumed_at IS NULL OR (verified_at IS NOT NULL AND consumed_at >= verified_at)");
        });

        builder.HasKey(x => x.Id).HasName("pk_otp_verifications");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()").IsRequired();
        builder.Property(x => x.UserId);
        builder.Property(x => x.PortalCode).HasMaxLength(30).IsRequired();
        builder.Property(x => x.CountryCode).HasMaxLength(6).HasDefaultValue("+967").IsRequired();
        builder.Property(x => x.PhoneNumber).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Purpose).HasConversion(new IdentityEnumConverter<OtpPurpose>()).HasMaxLength(30).IsRequired();
        builder.Property(x => x.OtpCodeHash).HasColumnType("text").IsRequired();
        builder.Property(x => x.AttemptCount).HasColumnType("smallint").HasDefaultValue((short)0).IsRequired();
        builder.Property(x => x.ExpiresAt).HasColumnType("timestamp with time zone").IsRequired();
        builder.Property(x => x.VerifiedAt).HasColumnType("timestamp with time zone");
        builder.Property(x => x.ConsumedAt).HasColumnType("timestamp with time zone");
        builder.Property(x => x.CreatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();

        builder.HasIndex(x => x.ExpiresAt).HasFilter("verified_at IS NULL").HasDatabaseName("idx_otp_verifications_expires_at");
        builder.HasIndex(x => new { x.CountryCode, x.PhoneNumber, x.PortalCode, x.CreatedAt })
            .IsDescending(false, false, false, true)
            .HasDatabaseName("idx_otp_verifications_lookup");

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .HasConstraintName("fk_otp_verifications_user")
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Portal)
            .WithMany()
            .HasForeignKey(x => x.PortalCode)
            .HasConstraintName("fk_otp_verifications_portal")
            .OnDelete(DeleteBehavior.Restrict);
    }
}
