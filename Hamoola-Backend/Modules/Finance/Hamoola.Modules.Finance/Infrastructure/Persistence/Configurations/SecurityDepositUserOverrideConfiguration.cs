using Hamoola.Modules.Finance.Domain.SecurityDeposits;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class SecurityDepositUserOverrideConfiguration : IEntityTypeConfiguration<SecurityDepositUserOverride>
{
    public void Configure(EntityTypeBuilder<SecurityDepositUserOverride> builder)
    {
        builder.ToTable("security_deposit_user_overrides");
        builder.HasKey(o => o.OverrideId);

        builder.Property(o => o.OverrideId).ValueGeneratedNever();
        builder.Property(o => o.OwnerAccountId).IsRequired();
        builder.Property(o => o.CurrencyCode).HasColumnType("char(3)").HasMaxLength(3).IsRequired();
        builder.Property(o => o.EnforcementMode).HasMaxLength(32);
        builder.Property(o => o.RequiredAmount).HasPrecision(20, 4);
        builder.Property(o => o.ReserveRatePerSettlement).HasPrecision(6, 4);
        builder.Property(o => o.ReplenishGraceHours);
        builder.Property(o => o.CooldownReleaseHours);
        builder.Property(o => o.SlashMakerCheckerThreshold).HasPrecision(20, 4);
        builder.Property(o => o.Reason).IsRequired();
        builder.Property(o => o.EffectiveFromUtc).IsRequired();
        builder.Property(o => o.EffectiveToUtc);
        builder.Property(o => o.IsActive).IsRequired();
        builder.Property(o => o.ApprovedByActorUserId).IsRequired();
        builder.Property(o => o.CreatedAtUtc).IsRequired();
        builder.Property(o => o.UpdatedAtUtc).IsRequired();
        builder.Property(o => o.ConcurrencyVersion).IsConcurrencyToken().IsRequired();

        builder.HasIndex(o => new { o.OwnerAccountId, o.CurrencyCode })
            .IsUnique()
            .HasFilter("is_active = true")
            .HasDatabaseName("uq_sduo_active_owner_currency");
    }
}
