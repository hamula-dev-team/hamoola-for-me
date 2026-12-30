using Hamoola.Modules.TransportRequests.Domain.Loads;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.TransportRequests.Infrastructure.Persistence.Configurations;

internal sealed class LoadCreationBatchConfiguration : IEntityTypeConfiguration<LoadCreationBatch>
{
    public void Configure(EntityTypeBuilder<LoadCreationBatch> builder)
    {
        builder.ToTable("load_creation_batches");
        builder.HasKey(x => x.CreationBatchId);

        builder.Property(x => x.CreationBatchId).HasColumnName("creation_batch_id").ValueGeneratedNever();
        builder.Property(x => x.OwnerAccountId).HasColumnName("owner_account_id").IsRequired();
        builder.Property(x => x.CreatedByActorUserId).HasColumnName("created_by_actor_user_id").IsRequired();
        builder.Property(x => x.IdempotencyKey).HasColumnName("idempotency_key").IsRequired();
        builder.Property(x => x.PayloadHashSha256).HasColumnName("payload_hash_sha256").IsRequired();
        builder.Property(x => x.RequestedCount).HasColumnName("requested_count").IsRequired();
        builder.Property(x => x.CreatedCount).HasColumnName("created_count").IsRequired();
        builder.Property(x => x.TotalPlannedWeightKg).HasColumnName("total_planned_weight_kg").HasPrecision(14, 3);
        builder.Property(x => x.BatchLabel).HasColumnName("batch_label");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
    }
}
