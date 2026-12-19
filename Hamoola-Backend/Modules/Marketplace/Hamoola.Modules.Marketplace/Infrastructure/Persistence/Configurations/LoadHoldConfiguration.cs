using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence.Configurations;

internal sealed class LoadHoldConfiguration : IEntityTypeConfiguration<LoadHold>
{
    public void Configure(EntityTypeBuilder<LoadHold> builder)
    {
        builder.ToTable("load_holds");
        builder.HasKey(x => x.HoldId);

        builder.Property(x => x.HoldId).HasColumnName("hold_id").ValueGeneratedNever();
        builder.Property(x => x.LoadId).HasColumnName("load_id").IsRequired();
        builder.Property(x => x.PublishingCycleId).HasColumnName("publishing_cycle_id");
        builder.Property(x => x.HoldCategory).HasColumnName("hold_category").IsRequired();
        builder.Property(x => x.ReasonCode).HasColumnName("reason_code").IsRequired();
        builder.Property(x => x.ReasonNotes).HasColumnName("reason_notes").IsRequired();
        builder.Property(x => x.SourceSystem).HasColumnName("source_system").IsRequired();
        builder.Property(x => x.ExternalReferenceId).HasColumnName("external_reference_id");
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired();
        builder.Property(x => x.PlacedByActorUserId).HasColumnName("placed_by_actor_user_id").IsRequired();
        builder.Property(x => x.PlacedByRole).HasColumnName("placed_by_role").IsRequired();
        builder.Property(x => x.PlacedAtUtc).HasColumnName("placed_at_utc").IsRequired();
        builder.Property(x => x.LiftedByActorUserId).HasColumnName("lifted_by_actor_user_id");
        builder.Property(x => x.LiftedByRole).HasColumnName("lifted_by_role");
        builder.Property(x => x.LiftedAtUtc).HasColumnName("lifted_at_utc");
        builder.Property(x => x.LiftNotes).HasColumnName("lift_notes");
        builder.Property(x => x.ConcurrencyVersion).HasColumnName("concurrency_version").IsConcurrencyToken().IsRequired();

        builder.HasOne<LoadPublishingCycle>()
            .WithMany()
            .HasForeignKey(x => x.PublishingCycleId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
