using Hamoola.Modules.Finance.Domain.SecurityDeposits;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class SecurityDepositPolicyConfiguration : IEntityTypeConfiguration<SecurityDepositPolicy>
{
    public void Configure(EntityTypeBuilder<SecurityDepositPolicy> builder)
    {
        builder.ToTable("security_deposit_policies");
        builder.HasKey(p => p.PolicyId);

        builder.Property(p => p.PolicyId).ValueGeneratedNever();
        builder.Property(p => p.ActorRoleCode).HasMaxLength(32).IsRequired();
        builder.Property(p => p.CurrencyCode).HasColumnType("char(3)").HasMaxLength(3).IsRequired();
        builder.Property(p => p.EnforcementMode).HasMaxLength(32).IsRequired();
        builder.Property(p => p.RequiredAmount).HasPrecision(20, 4);
        builder.Property(p => p.ReserveRatePerSettlement).HasPrecision(6, 4);
        builder.Property(p => p.ReplenishGraceHours);
        builder.Property(p => p.CooldownReleaseHours);
        builder.Property(p => p.UncoveredClaimReviewDays).HasDefaultValue(14).IsRequired();
        builder.Property(p => p.SlashMakerCheckerThreshold).HasPrecision(20, 4).IsRequired();
        builder.Property(p => p.PolicyVersion).IsRequired();
        builder.Property(p => p.EffectiveFromUtc).IsRequired();
        builder.Property(p => p.EffectiveToUtc);
        builder.Property(p => p.IsActive).IsRequired();
        builder.Property(p => p.AuditReason).IsRequired();
        builder.Property(p => p.CreatedByActorUserId).IsRequired();
        builder.Property(p => p.CreatedAtUtc).IsRequired();
        builder.Property(p => p.UpdatedByActorUserId);
        builder.Property(p => p.UpdatedAtUtc).IsRequired();
        builder.Property(p => p.ConcurrencyVersion).IsConcurrencyToken().IsRequired();

        builder.HasIndex(p => new { p.ActorRoleCode, p.CurrencyCode, p.PolicyVersion })
            .IsUnique()
            .HasDatabaseName("uq_sdp_role_currency_version");

        builder.HasIndex(p => new { p.ActorRoleCode, p.CurrencyCode })
            .IsUnique()
            .HasFilter("is_active = true")
            .HasDatabaseName("uq_sdp_active_role_currency");
    }
}
