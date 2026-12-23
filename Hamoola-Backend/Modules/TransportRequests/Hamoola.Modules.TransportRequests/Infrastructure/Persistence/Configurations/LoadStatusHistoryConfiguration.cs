using Hamoola.Modules.TransportRequests.Domain.Loads;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.TransportRequests.Infrastructure.Persistence.Configurations;

internal sealed class LoadStatusHistoryConfiguration : IEntityTypeConfiguration<LoadStatusHistory>
{
    public void Configure(EntityTypeBuilder<LoadStatusHistory> builder)
    {
        builder.ToTable("load_status_history");
        builder.HasKey(x => x.HistoryId);

        builder.Property(x => x.HistoryId).HasColumnName("history_id").ValueGeneratedNever();
        builder.Property(x => x.LoadId).HasColumnName("load_id").IsRequired();
        builder.Property(x => x.FromStatus).HasColumnName("from_status");
        builder.Property(x => x.ToStatus).HasColumnName("to_status").IsRequired();
        builder.Property(x => x.ChangedByAccountId).HasColumnName("changed_by_account_id");
        builder.Property(x => x.ChangedByActorUserId).HasColumnName("changed_by_actor_user_id");
        builder.Property(x => x.ActorRole).HasColumnName("actor_role").IsRequired();
        builder.Property(x => x.ReasonCode).HasColumnName("reason_code");
        builder.Property(x => x.ReasonNotes).HasColumnName("reason_notes");
        builder.Property(x => x.OccurredAtUtc).HasColumnName("occurred_at_utc").IsRequired();

        builder.HasIndex(x => new { x.LoadId, x.OccurredAtUtc });

        builder.HasOne<Load>()
            .WithMany()
            .HasForeignKey(x => x.LoadId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
