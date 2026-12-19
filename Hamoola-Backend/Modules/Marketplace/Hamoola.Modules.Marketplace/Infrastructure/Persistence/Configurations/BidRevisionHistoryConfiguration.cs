using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence.Configurations;

internal sealed class BidRevisionHistoryConfiguration : IEntityTypeConfiguration<BidRevisionHistory>
{
    public void Configure(EntityTypeBuilder<BidRevisionHistory> builder)
    {
        builder.ToTable("bid_revision_history");
        builder.HasKey(x => x.RevisionId);

        builder.Property(x => x.RevisionId).HasColumnName("revision_id").ValueGeneratedNever();
        builder.Property(x => x.BidId).HasColumnName("bid_id").IsRequired();
        builder.Property(x => x.PublishingCycleId).HasColumnName("publishing_cycle_id").IsRequired();
        builder.Property(x => x.RevisionNumber).HasColumnName("revision_number").IsRequired();
        builder.Property(x => x.PreviousVersion).HasColumnName("previous_version").IsRequired();
        builder.Property(x => x.NewVersion).HasColumnName("new_version").IsRequired();
        builder.Property(x => x.PreviousAmount).HasColumnName("previous_amount").HasPrecision(12, 2).IsRequired();
        builder.Property(x => x.NewAmount).HasColumnName("new_amount").HasPrecision(12, 2).IsRequired();
        builder.Property(x => x.ChangedFields).HasColumnName("changed_fields").HasColumnType("text[]").IsRequired();
        builder.Property(x => x.PreviousSnapshotJson).HasColumnName("previous_snapshot_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.NewSnapshotJson).HasColumnName("new_snapshot_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.ChangeReason).HasColumnName("change_reason");
        builder.Property(x => x.RevisedByActorUserId).HasColumnName("revised_by_actor_user_id").IsRequired();
        builder.Property(x => x.RevisedAtUtc).HasColumnName("revised_at_utc").IsRequired();

        builder.HasOne<Bid>()
            .WithMany()
            .HasForeignKey(x => x.BidId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
