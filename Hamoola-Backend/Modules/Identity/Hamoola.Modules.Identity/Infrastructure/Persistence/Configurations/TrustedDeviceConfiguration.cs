using Hamoola.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Configurations;

internal sealed class TrustedDeviceConfiguration : IEntityTypeConfiguration<TrustedDevice>
{
    public void Configure(EntityTypeBuilder<TrustedDevice> builder)
    {
        builder.ToTable("trusted_devices", IdentityDbContext.Schema, t =>
        {
            t.HasCheckConstraint(
                "chk_identity_trusted_devices_device_id_non_empty",
                "length(btrim((device_id)::text)) > 0");
            t.HasCheckConstraint(
                "chk_identity_trusted_devices_device_name_non_empty",
                "length(btrim((device_name)::text)) > 0");
            t.HasCheckConstraint(
                "chk_identity_trusted_devices_client_platform",
                "(client_platform)::text = ANY (ARRAY['MOBILE_ANDROID'::text, 'MOBILE_IOS'::text, 'WEB'::text])");
            t.HasCheckConstraint(
                "chk_identity_trusted_devices_trust_source",
                "(trust_source)::text = ANY (ARRAY['INITIAL_REGISTRATION'::text, 'DEVICE_OTP'::text, 'ADMIN_RESET'::text])");
            t.HasCheckConstraint(
                "chk_identity_trusted_devices_revoked_after_trusted",
                "revoked_at IS NULL OR revoked_at >= first_trusted_at");
            t.HasCheckConstraint(
                "chk_identity_trusted_devices_primary_no_expiry",
                "NOT is_primary OR trust_expires_at IS NULL");
        });

        builder.HasKey(x => x.Id).HasName("pk_identity_trusted_devices");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()").IsRequired();
        builder.Property(x => x.UserId).IsRequired();
        builder.Property(x => x.DeviceId).HasMaxLength(128).IsRequired();
        builder.Property(x => x.DeviceName).HasMaxLength(120).IsRequired();
        builder.Property(x => x.DeviceModel).HasMaxLength(120);
        builder.Property(x => x.OsName).HasMaxLength(60);
        builder.Property(x => x.ClientPlatform).HasMaxLength(30).IsRequired();
        builder.Property(x => x.IsPrimary).HasDefaultValue(false).IsRequired();
        builder.Property(x => x.TrustSource).HasMaxLength(32).IsRequired();
        builder.Property(x => x.TrustExpiresAt).HasColumnType("timestamp with time zone");
        builder.Property(x => x.FirstTrustedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.LastLoginAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.LastSeenIp).HasMaxLength(64);
        builder.Property(x => x.RevokedAt).HasColumnType("timestamp with time zone");
        builder.Property(x => x.RevokeReason).HasMaxLength(64);
        builder.Property(x => x.CreatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();

        builder.HasIndex(x => new { x.UserId, x.DeviceId })
            .IsUnique()
            .HasFilter("revoked_at IS NULL")
            .HasDatabaseName("uq_identity_trusted_devices_active_device");

        builder.HasIndex(x => x.UserId)
            .IsUnique()
            .HasFilter("is_primary = true AND revoked_at IS NULL")
            .HasDatabaseName("uq_identity_trusted_devices_single_primary");

        builder.HasIndex(x => new { x.UserId, x.RevokedAt, x.IsPrimary, x.LastLoginAt })
            .IsDescending(false, false, true, true)
            .HasDatabaseName("idx_identity_trusted_devices_user_list");

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .HasConstraintName("fk_identity_trusted_devices_user")
            .OnDelete(DeleteBehavior.Cascade);
    }
}
