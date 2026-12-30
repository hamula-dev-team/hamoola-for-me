using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Configurations;

internal sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("users", IdentityDbContext.Schema, t =>
        {
            t.HasCheckConstraint("chk_users_country_code_format", "country_code ~ '^\\+[0-9]{1,4}$'");
            t.HasCheckConstraint("chk_users_customer_code_format", "customer_code ~ '^HML-CUS-[0-9]{5,}$'");
            t.HasCheckConstraint(
                "chk_users_email_format",
                "email IS NULL OR (email = btrim(lower(email)) AND length(email) >= 5 AND length(email) <= 254 AND email ~ '^[^@\\s]+@[^@\\s.]+\\.[^@\\s]+$')");
            t.HasCheckConstraint("chk_users_email_verified_consistency", "email_verified_at IS NULL OR (email IS NOT NULL AND email_verified_at >= created_at)");
            t.HasCheckConstraint("chk_users_failed_login_attempts_non_negative", "failed_login_attempts >= 0");
            t.HasCheckConstraint("chk_users_global_status", "global_status IN ('ACTIVE', 'LOCKED', 'BANNED', 'PENDING_DELETION', 'DELETED')");
            t.HasCheckConstraint("chk_users_last_login_after_created", "last_login_at IS NULL OR last_login_at >= created_at");
            t.HasCheckConstraint("chk_users_locked_until_after_created", "locked_until IS NULL OR locked_until >= created_at");
            t.HasCheckConstraint(
                "chk_users_names_non_empty",
                "global_status = 'DELETED' OR (length(btrim(first_name)) >= 2 AND length(btrim(second_name)) >= 2 AND length(btrim(third_name)) >= 2 AND length(btrim(last_name)) >= 2 AND first_name = btrim(first_name) AND second_name = btrim(second_name) AND third_name = btrim(third_name) AND last_name = btrim(last_name))");
            t.HasCheckConstraint(
                "chk_users_phone_number_format",
                "global_status = 'DELETED' OR " +
                "(country_code = '+967' AND phone_number ~ '^(70|71|73|77|78)[0-9]{7}$') OR " +
                "(country_code = '+968' AND phone_number ~ '^[0-9]{8}$') OR " +
                "(country_code IN ('+966', '+971') AND phone_number ~ '^[0-9]{9}$') OR " +
                "(country_code NOT IN ('+967', '+968', '+966', '+971') AND phone_number ~ '^[0-9]{8,12}$')");
            t.HasCheckConstraint("chk_users_preferred_language", "preferred_language IN ('ar', 'en')");
            t.HasCheckConstraint("chk_users_primary_role", "primary_role IN ('SHIPPER', 'DRIVER', 'PARTNER')");
            t.HasCheckConstraint("chk_users_token_version_positive", "token_version >= 1");
            t.HasCheckConstraint("chk_users_updated_after_created", "updated_at >= created_at");
        });

        builder.HasKey(x => x.Id).HasName("pk_users");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()").IsRequired();
        builder.Property(x => x.CustomerCode)
            .HasMaxLength(32)
            .HasDefaultValueSql("'HML-CUS-' || lpad(nextval('identity.seq_customer_code')::text, 5, '0')")
            .HasSentinel(string.Empty)
            .ValueGeneratedOnAdd()
            .IsRequired();
        builder.Property(x => x.CountryCode).HasMaxLength(6).HasDefaultValue("+967").IsRequired();
        builder.Property(x => x.PhoneNumber).HasMaxLength(20).IsRequired();
        builder.Property(x => x.PasswordHash).HasColumnType("text");
        builder.Property(x => x.IsPhoneVerified).HasDefaultValue(false).IsRequired();
        builder.Property(x => x.GlobalStatus).HasConversion(new IdentityEnumConverter<UserGlobalStatus>()).HasMaxLength(20).HasDefaultValue(UserGlobalStatus.Active).HasSentinel((UserGlobalStatus)0).IsRequired();
        builder.Property(x => x.PreferredLanguage).HasMaxLength(5).HasDefaultValue("ar").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.Email).HasMaxLength(254);
        builder.Property(x => x.EmailVerifiedAt).HasColumnType("timestamp with time zone");
        builder.Property(x => x.PrimaryRole).HasConversion(new IdentityEnumConverter<UserRole>()).HasMaxLength(20).IsRequired();
        builder.Property(x => x.FirstName).HasMaxLength(50).IsRequired();
        builder.Property(x => x.SecondName).HasMaxLength(50).IsRequired();
        builder.Property(x => x.ThirdName).HasMaxLength(50).IsRequired();
        builder.Property(x => x.LastName).HasMaxLength(50).IsRequired();
        builder.Property(x => x.FailedLoginAttempts).HasColumnType("smallint").HasDefaultValue((short)0).IsRequired();
        builder.Property(x => x.LockedUntil).HasColumnType("timestamp with time zone");
        builder.Property(x => x.LastLoginAt).HasColumnType("timestamp with time zone");
        builder.Property(x => x.OtpRateLimitResetAt).HasColumnType("timestamp with time zone");
        builder.Property(x => x.TokenVersion).HasColumnName("token_version").HasDefaultValue(1L).IsRequired();
        builder.Property(x => x.RowVersion).HasColumnName("xmin").HasColumnType("xid").IsRowVersion();

        builder.HasIndex(x => x.CustomerCode).IsUnique().HasDatabaseName("ux_users_customer_code");
        builder.HasIndex(x => new { x.CountryCode, x.PhoneNumber }).IsUnique().HasFilter("global_status <> 'DELETED'").HasDatabaseName("uq_users_country_phone");
        builder.HasIndex(x => x.Email).IsUnique().HasFilter("email IS NOT NULL").HasDatabaseName("uq_users_email_lower");
    }
}
