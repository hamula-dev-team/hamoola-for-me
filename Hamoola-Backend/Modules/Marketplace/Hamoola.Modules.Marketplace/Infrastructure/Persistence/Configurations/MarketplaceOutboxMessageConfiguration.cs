using Hamoola.Modules.Marketplace.Domain.Outbox;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence.Configurations;

internal sealed class MarketplaceOutboxMessageConfiguration : IEntityTypeConfiguration<MarketplaceOutboxMessage>
{
    public void Configure(EntityTypeBuilder<MarketplaceOutboxMessage> builder)
    {
        builder.ToTable("outbox_messages");
        builder.HasKey(x => x.OutboxMessageId);

        builder.Property(x => x.OutboxMessageId).HasColumnName("outbox_message_id").ValueGeneratedNever();
        builder.Property(x => x.EventType).HasColumnName("event_type").IsRequired();
        builder.Property(x => x.AggregateType).HasColumnName("aggregate_type").IsRequired();
        builder.Property(x => x.AggregateId).HasColumnName("aggregate_id").IsRequired();
        builder.Property(x => x.IdempotencyKey).HasColumnName("idempotency_key");
        builder.Property(x => x.PayloadJson).HasColumnName("payload_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.MessageStatus).HasColumnName("message_status").IsRequired();
        builder.Property(x => x.AttemptCount).HasColumnName("attempt_count").IsRequired();
        builder.Property(x => x.MaxAttempts).HasColumnName("max_attempts").IsRequired();
        builder.Property(x => x.NextRetryAtUtc).HasColumnName("next_retry_at_utc");
        builder.Property(x => x.LastAttemptAtUtc).HasColumnName("last_attempt_at_utc");
        builder.Property(x => x.PublishedAtUtc).HasColumnName("published_at_utc");
        builder.Property(x => x.DeadLetteredAtUtc).HasColumnName("dead_lettered_at_utc");
        builder.Property(x => x.LastErrorCode).HasColumnName("last_error_code");
        builder.Property(x => x.LastErrorMessage).HasColumnName("last_error_message");
        builder.Property(x => x.ConcurrencyVersion).HasColumnName("concurrency_version").IsConcurrencyToken();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}
