using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence.Configurations;

internal sealed class LoadPublishingCycleConfiguration : IEntityTypeConfiguration<LoadPublishingCycle>
{
    public void Configure(EntityTypeBuilder<LoadPublishingCycle> builder)
    {
        builder.ToTable("load_publishing_cycles");
        builder.HasKey(x => x.PublishingCycleId);

        builder.Property(x => x.PublishingCycleId).HasColumnName("publishing_cycle_id").ValueGeneratedNever();
        builder.Property(x => x.LoadId).HasColumnName("load_id").IsRequired();
        builder.Property(x => x.OwnerAccountId).HasColumnName("owner_account_id").IsRequired();
        builder.Property(x => x.PublishedByActorUserId).HasColumnName("published_by_actor_user_id").IsRequired();
        builder.Property(x => x.CycleNumber).HasColumnName("cycle_number").IsRequired();
        builder.Property(x => x.CycleVersion).HasColumnName("cycle_version").IsConcurrencyToken().IsRequired();
        builder.Property(x => x.CycleStatus).HasColumnName("cycle_status").IsRequired();

        builder.Property(x => x.PricingMode).HasColumnName("pricing_mode").IsRequired();
        builder.Property(x => x.Audience).HasColumnName("audience").IsRequired();
        builder.Property(x => x.DistributionScope).HasColumnName("distribution_scope").IsRequired();
        builder.Property(x => x.CurrentDistributionPhase).HasColumnName("current_distribution_phase").IsRequired();
        builder.Property(x => x.SettingsVersionSnapshot).HasColumnName("settings_version_snapshot").IsRequired();
        builder.Property(x => x.OwnerCommissionRateSnapshot).HasColumnName("owner_commission_rate_snapshot").HasPrecision(5, 4).IsRequired();
        builder.Property(x => x.ProviderCommissionRateSnapshot).HasColumnName("provider_commission_rate_snapshot").HasPrecision(5, 4).IsRequired();
        builder.Property(x => x.PreHoldOperationId).HasColumnName("pre_hold_operation_id");

        builder.Property(x => x.NetworkOwnerAccountId).HasColumnName("network_owner_account_id");
        builder.Property(x => x.NetworkPhaseDurationMinutes).HasColumnName("network_phase_duration_minutes");
        builder.Property(x => x.NetworkPhaseDeadlineUtc).HasColumnName("network_phase_deadline_utc");
        builder.Property(x => x.TransitionedToOpenMarketAtUtc).HasColumnName("transitioned_to_open_market_at_utc");
        builder.Property(x => x.OriginalBiddingDeadlineUtc).HasColumnName("original_bidding_deadline_utc");
        builder.Property(x => x.BiddingDeadlineUtc).HasColumnName("bidding_deadline_utc");
        builder.Property(x => x.BiddingExtensionCount).HasColumnName("bidding_extension_count").IsRequired();

        builder.Property(x => x.PublishedAtUtc).HasColumnName("published_at_utc").IsRequired();
        builder.Property(x => x.SuspendedAtUtc).HasColumnName("suspended_at_utc");
        builder.Property(x => x.SuspendedByActorUserId).HasColumnName("suspended_by_actor_user_id");
        builder.Property(x => x.SuspensionReasonCode).HasColumnName("suspension_reason_code");
        builder.Property(x => x.SuspensionNotes).HasColumnName("suspension_notes");
        builder.Property(x => x.ResumedAtUtc).HasColumnName("resumed_at_utc");
        builder.Property(x => x.ResumedByActorUserId).HasColumnName("resumed_by_actor_user_id");
        builder.Property(x => x.ResumeNotes).HasColumnName("resume_notes");
        builder.Property(x => x.ClosedAtUtc).HasColumnName("closed_at_utc");
        builder.Property(x => x.ClosedByActorUserId).HasColumnName("closed_by_actor_user_id");
        builder.Property(x => x.ClosedByActorRole).HasColumnName("closed_by_actor_role");
        builder.Property(x => x.CloseReasonCode).HasColumnName("close_reason_code");
        builder.Property(x => x.CloseNotes).HasColumnName("close_notes");
        builder.Property(x => x.IdempotencyKey).HasColumnName("idempotency_key");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}
