using Hamoola.Modules.Staff.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence.Configurations;

internal sealed class StaffRefreshTokenConfiguration : IEntityTypeConfiguration<StaffRefreshToken>
{
    public void Configure(EntityTypeBuilder<StaffRefreshToken> builder)
    {
        builder.ToTable("refresh_tokens", StaffDbContext.Schema, t =>
        {
            t.HasCheckConstraint(
                "chk_staff_refresh_tokens_token_hash_non_empty",
                "length(btrim(token_hash)) = 64");
            t.HasCheckConstraint(
                "chk_staff_refresh_tokens_client_platform",
                "client_platform IN ('WEB', 'MOBILE', 'MOBILE_ANDROID', 'MOBILE_IOS')");
            t.HasCheckConstraint(
                "chk_staff_refresh_tokens_expires_after_created",
                "expires_at > created_at");
            t.HasCheckConstraint(
                "chk_staff_refresh_tokens_revoked_after_created",
                "revoked_at IS NULL OR revoked_at >= created_at");
        });

        builder.HasKey(x => x.Id).HasName("pk_staff_refresh_tokens");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()").IsRequired();
        builder.Property(x => x.StaffId).IsRequired();
        builder.Property(x => x.TokenFamilyId).IsRequired();
        builder.Property(x => x.TokenHash).HasMaxLength(128).IsRequired();
        builder.Property(x => x.ClientPlatform).HasMaxLength(24).HasDefaultValue("WEB").IsRequired();
        builder.Property(x => x.DeviceId).HasMaxLength(128);
        builder.Property(x => x.ExpiresAt).HasColumnType("timestamp with time zone").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.RevokedAt).HasColumnType("timestamp with time zone");
        builder.Property(x => x.ReplacedByTokenId);
        builder.Property(x => x.RevokeReason).HasMaxLength(64);
        builder.Property(x => x.ClientIp).HasMaxLength(64);
        builder.Property(x => x.UserAgent).HasMaxLength(256);

        builder.HasIndex(x => x.TokenHash)
            .IsUnique()
            .HasDatabaseName("uq_staff_refresh_tokens_hash");
        builder.HasIndex(x => new { x.StaffId, x.ExpiresAt })
            .HasFilter("revoked_at IS NULL")
            .HasDatabaseName("idx_staff_refresh_tokens_active_staff");
        builder.HasIndex(x => x.TokenFamilyId)
            .HasDatabaseName("idx_staff_refresh_tokens_family");

        builder.HasOne<AdminStaff>()
            .WithMany()
            .HasForeignKey(x => x.StaffId)
            .HasConstraintName("fk_staff_refresh_tokens_staff")
            .OnDelete(DeleteBehavior.Cascade);
    }
}
