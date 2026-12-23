using Hamoola.Modules.Administration.Domain.Governance;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal static class GovernanceMatrixConfigurationExtensions
{
    public static void ConfigureSharedMatrixColumns<TEntity>(this EntityTypeBuilder<TEntity> builder)
        where TEntity : PublishingMatrixPolicyBase
    {
        builder.Ignore(x => x.Code);
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.DescriptionAr).HasColumnName("description_ar");
        builder.Property(x => x.DescriptionEn).HasColumnName("description_en");
        builder.Property(x => x.AllowedForIndividualShipper).HasColumnName("allowed_for_individual_shipper").IsRequired();
        builder.Property(x => x.IsDefaultForIndividualShipper).HasColumnName("is_default_for_individual_shipper").IsRequired();
        builder.Property(x => x.AllowedForCommercialShipper).HasColumnName("allowed_for_commercial_shipper").IsRequired();
        builder.Property(x => x.IsDefaultForCommercialShipper).HasColumnName("is_default_for_commercial_shipper").IsRequired();
        builder.Property(x => x.AllowedForOutboundPartner).HasColumnName("allowed_for_outbound_partner").IsRequired();
        builder.Property(x => x.IsDefaultForOutboundPartner).HasColumnName("is_default_for_outbound_partner").IsRequired();
        builder.Property(x => x.IconKey).HasColumnName("icon_key");
        builder.Property(x => x.SortOrder).HasColumnName("sort_order").IsRequired();
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
        builder.Property(x => x.UpdatedByAdminUserId).HasColumnName("updated_by_admin_user_id");
        builder.Property(x => x.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

internal sealed class PublishingAudiencePolicyConfiguration : IEntityTypeConfiguration<PublishingAudiencePolicy>
{
    public void Configure(EntityTypeBuilder<PublishingAudiencePolicy> builder)
    {
        builder.ToTable("publishing_audience_policies");
        builder.HasKey(x => x.AudienceCode);
        builder.Property(x => x.AudienceCode).HasColumnName("audience_code").IsRequired();
        builder.ConfigureSharedMatrixColumns();
    }
}

internal sealed class PublishingDistributionPolicyConfiguration : IEntityTypeConfiguration<PublishingDistributionPolicy>
{
    public void Configure(EntityTypeBuilder<PublishingDistributionPolicy> builder)
    {
        builder.ToTable("publishing_distribution_policies");
        builder.HasKey(x => x.DistributionScopeCode);
        builder.Property(x => x.DistributionScopeCode).HasColumnName("distribution_scope_code").IsRequired();
        builder.ConfigureSharedMatrixColumns();
    }
}

internal sealed class PricingModePolicyConfiguration : IEntityTypeConfiguration<PricingModePolicy>
{
    public void Configure(EntityTypeBuilder<PricingModePolicy> builder)
    {
        builder.ToTable("pricing_mode_policies");
        builder.HasKey(x => x.PricingModeCode);
        builder.Property(x => x.PricingModeCode).HasColumnName("pricing_mode_code").IsRequired();
        builder.ConfigureSharedMatrixColumns();
    }
}
