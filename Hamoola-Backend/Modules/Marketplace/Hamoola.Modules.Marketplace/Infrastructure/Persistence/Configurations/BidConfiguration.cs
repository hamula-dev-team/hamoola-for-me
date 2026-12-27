using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence.Configurations;

internal sealed class BidConfiguration : IEntityTypeConfiguration<Bid>
{
    public void Configure(EntityTypeBuilder<Bid> builder)
    {
        builder.ToTable("bids");
        builder.HasKey(x => x.BidId);

        builder.Property(x => x.BidId).HasColumnName("bid_id").ValueGeneratedNever();
        builder.Property(x => x.PublishingCycleId).HasColumnName("publishing_cycle_id").IsRequired();
        builder.Property(x => x.LoadId).HasColumnName("load_id").IsRequired();
        builder.Property(x => x.BidderAccountId).HasColumnName("bidder_account_id").IsRequired();
        builder.Property(x => x.SubmittedByActorUserId).HasColumnName("submitted_by_actor_user_id").IsRequired();
        builder.Property(x => x.BidderType).HasColumnName("bidder_type").IsRequired();
        builder.Property(x => x.SubmittedInPhase).HasColumnName("submitted_in_phase").IsRequired();
        builder.Property(x => x.IsNetworkMemberAtSubmission).HasColumnName("is_network_member_at_submission").IsRequired();

        builder.Property(x => x.BidStatus).HasColumnName("bid_status").IsRequired();
        builder.Property(x => x.BidVersion).HasColumnName("bid_version").IsConcurrencyToken().IsRequired();
        builder.Property(x => x.OfferedAmount).HasColumnName("offered_amount").HasPrecision(12, 2).IsRequired();
        builder.Property(x => x.LoadCurrency).HasColumnName("load_currency").HasColumnType("character(3)").IsRequired();

        builder.Property(x => x.ProposedVehicleId).HasColumnName("proposed_vehicle_id");
        builder.Property(x => x.ProposedTruckTypeId).HasColumnName("proposed_truck_type_id");
        builder.Property(x => x.ProposedBodyTypeId).HasColumnName("proposed_body_type_id");
        builder.Property(x => x.ProposedTrailerTypeId).HasColumnName("proposed_trailer_type_id");
        builder.Property(x => x.ProposedVehicleSummary).HasColumnName("proposed_vehicle_summary");
        builder.Property(x => x.DriverNotes).HasColumnName("driver_notes");

        builder.Property(x => x.IsEdited).HasColumnName("is_edited").IsRequired();
        builder.Property(x => x.LastRevisedAtUtc).HasColumnName("last_revised_at_utc");
        builder.Property(x => x.WithdrawnAtUtc).HasColumnName("withdrawn_at_utc");
        builder.Property(x => x.WithdrawalReason).HasColumnName("withdrawal_reason");
        builder.Property(x => x.DecidedAtUtc).HasColumnName("decided_at_utc");
        builder.Property(x => x.DecidedByActorUserId).HasColumnName("decided_by_actor_user_id");
        builder.Property(x => x.ModerationReason).HasColumnName("moderation_reason");
        builder.Property(x => x.IdempotencyKey).HasColumnName("idempotency_key");
        builder.Property(x => x.DisclosureAcknowledged).HasColumnName("disclosure_acknowledged").IsRequired();
        builder.Property(x => x.DisclosureAcknowledgedAtUtc).HasColumnName("disclosure_acknowledged_at_utc");
        builder.Property(x => x.DisclosureSnapshotHash).HasColumnName("disclosure_snapshot_hash");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.HasOne<LoadPublishingCycle>()
            .WithMany()
            .HasForeignKey(x => x.PublishingCycleId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
