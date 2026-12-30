using Hamoola.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Configurations;

internal sealed class IdentityRefreshTokenConfiguration : IEntityTypeConfiguration<IdentityRefreshToken>
{
    public void Configure(EntityTypeBuilder<IdentityRefreshToken> builder)
    {
        builder.ToTable("refresh_tokens", IdentityDbContext.Schema, t =>
        {
            t.HasCheckConstraint(
                "chk_identity_refresh_tokens_token_hash_non_empty",
                "length(btrim(token_hash)) = 64");
            t.HasCheckConstraint(
                "chk_identity_refresh_tokens_client_platform",
                "client_platform IN ('WEB', 'MOBILE', 'MOBILE_ANDROID', 'MOBILE_IOS')");
            t.HasCheckConstraint(
                "chk_identity_refresh_tokens_expires_after_created",
                "expires_at > created_at");
            t.HasCheckConstraint(
                "chk_identity_refresh_tokens_absolute_deadline",
                "absolute_expires_at > created_at AND expires_at <= absolute_expires_at");
            t.HasCheckConstraint(
                "chk_identity_refresh_tokens_revoked_after_created",
                "revoked_at IS NULL OR revoked_at >= created_at");
        });

        builder.HasKey(x => x.Id).HasName("pk_identity_refresh_tokens");

        builder.Property(x => x.Id).ValueGeneratedNever().IsRequired();
        builder.Property(x => x.UserId).IsRequired();
        builder.Property(x => x.PortalAccountId).IsRequired();
        builder.Property(x => x.TokenFamilyId).IsRequired();
        builder.Property(x => x.TokenHash).HasMaxLength(128).IsRequired();
        builder.Property(x => x.ClientPlatform).HasMaxLength(24).HasDefaultValue("WEB").IsRequired();
        builder.Property(x => x.DeviceId).HasMaxLength(128);
        builder.Property(x => x.TrustedDeviceId);
        builder.Property(x => x.DeviceName).HasMaxLength(120);
        builder.Property(x => x.ExpiresAt).HasColumnType("timestamp with time zone").IsRequired();
        builder.Property(x => x.AbsoluteExpiresAt).HasColumnType("timestamp with time zone").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.RevokedAt).HasColumnType("timestamp with time zone");
        builder.Property(x => x.ReplacedByTokenId);
        builder.Property(x => x.RevokeReason).HasMaxLength(64);
        builder.Property(x => x.ClientIp).HasMaxLength(64);
        builder.Property(x => x.UserAgent).HasMaxLength(512);

        builder.HasIndex(x => x.TokenHash)
            .IsUnique()
            .HasDatabaseName("uq_identity_refresh_tokens_hash");
        builder.HasIndex(x => new { x.UserId, x.ExpiresAt })
            .HasFilter("revoked_at IS NULL")
            .HasDatabaseName("idx_identity_refresh_tokens_active_user");
        builder.HasIndex(x => x.TokenFamilyId)
            .HasDatabaseName("idx_identity_refresh_tokens_family");
        builder.HasIndex(x => new { x.TrustedDeviceId, x.RevokedAt, x.ExpiresAt })
            .HasDatabaseName("idx_identity_refresh_tokens_trusted_device");
        builder.HasIndex(x => new { x.UserId, x.PortalAccountId, x.TrustedDeviceId })
            .IsUnique()
            .HasFilter("revoked_at IS NULL AND trusted_device_id IS NOT NULL")
            .HasDatabaseName("uq_identity_refresh_tokens_one_active_per_trusted_device");
        builder.HasIndex(x => new { x.UserId, x.PortalAccountId, x.DeviceId })
            .IsUnique()
            .HasFilter("revoked_at IS NULL AND trusted_device_id IS NULL AND device_id IS NOT NULL")
            .HasDatabaseName("uq_identity_refresh_tokens_one_active_per_untrusted_device");

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .HasConstraintName("fk_identity_refresh_tokens_user")
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<UserPortalAccount>()
            .WithMany()
            .HasForeignKey(x => x.PortalAccountId)
            .HasConstraintName("fk_identity_refresh_tokens_account")
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<TrustedDevice>()
            .WithMany()
            .HasForeignKey(x => x.TrustedDeviceId)
            .HasConstraintName("fk_identity_refresh_tokens_trusted_device")
            .OnDelete(DeleteBehavior.SetNull);
    }
}
