using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> builder)
    {
        builder.ToTable("refresh_tokens", "identity");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id)
            .HasColumnName("id");

        builder.Property(x => x.SessionId)
            .HasColumnName("session_id")
            .IsRequired();

        builder.HasIndex(x => x.SessionId)
            .HasDatabaseName("ix_refresh_tokens_session_id");

        builder.Property(x => x.TokenHash)
            .HasColumnName("token_hash")
            .IsRequired();

        builder.HasIndex(x => x.TokenHash)
            .IsUnique()
            .HasDatabaseName("ix_refresh_tokens_token_hash");

        builder.Property(x => x.TokenFamilyId)
            .HasColumnName("token_family_id")
            .IsRequired();

        builder.HasIndex(x => x.TokenFamilyId)
            .HasDatabaseName("ix_refresh_tokens_token_family_id");

        builder.Property(x => x.ReplacedByTokenId)
            .HasColumnName("replaced_by_token_id")
            .IsRequired(false);

        builder.Property(x => x.RotatedAtUtc)
            .HasColumnName("rotated_at_utc")
            .IsRequired(false);

        builder.Property(x => x.IsRevoked)
            .HasColumnName("is_revoked")
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(x => x.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(x => x.ExpiresAtUtc)
            .HasColumnName("expires_at_utc")
            .IsRequired();

        builder.Property(x => x.RevokedAtUtc)
            .HasColumnName("revoked_at_utc")
            .IsRequired(false);
    }
}

