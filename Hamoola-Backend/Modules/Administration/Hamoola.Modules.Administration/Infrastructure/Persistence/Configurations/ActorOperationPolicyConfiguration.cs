using Hamoola.Modules.Administration.Domain.Governance;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class ActorOperationPolicyConfiguration : IEntityTypeConfiguration<ActorOperationPolicy>
{
    public void Configure(EntityTypeBuilder<ActorOperationPolicy> builder)
    {
        builder.ToTable("actor_operation_policies");
        builder.HasKey(x => x.ActorRoleCode);

        builder.Property(x => x.ActorRoleCode).HasColumnName("actor_role_code").IsRequired();
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.OwnerCommissionRate).HasColumnName("owner_commission_rate").HasPrecision(5, 4).IsRequired();
        builder.Property(x => x.ProviderCommissionRate).HasColumnName("provider_commission_rate").HasPrecision(5, 4).IsRequired();
        builder.Property(x => x.CanCreateAndPublishLoads).HasColumnName("can_create_and_publish_loads").IsRequired();
        builder.Property(x => x.CanUsePrivateNetwork).HasColumnName("can_use_private_network").IsRequired();
        builder.Property(x => x.CanPlaceBids).HasColumnName("can_place_bids").IsRequired();
        builder.Property(x => x.CanInstantBook).HasColumnName("can_instant_book").IsRequired();
        builder.Property(x => x.CanRequestReversal).HasColumnName("can_request_reversal").IsRequired();
        builder.Property(x => x.CanTopupWallet).HasColumnName("can_topup_wallet").IsRequired();
        builder.Property(x => x.CanWithdrawPayout).HasColumnName("can_withdraw_payout").IsRequired();
        builder.Property(x => x.MaxPublishedLoadsOverride).HasColumnName("max_published_loads_override");
        builder.Property(x => x.MaxPendingBidsMode).HasColumnName("max_pending_bids_mode").IsRequired();
        builder.Property(x => x.MaxPendingBidsOverride).HasColumnName("max_pending_bids_override");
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
