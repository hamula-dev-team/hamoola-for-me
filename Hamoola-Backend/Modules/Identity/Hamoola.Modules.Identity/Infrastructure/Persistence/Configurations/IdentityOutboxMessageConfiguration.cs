using Hamoola.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Configurations;

internal sealed class IdentityOutboxMessageConfiguration : IEntityTypeConfiguration<IdentityOutboxMessage>
{
    public void Configure(EntityTypeBuilder<IdentityOutboxMessage> builder)
    {
        builder.ToTable("outbox_messages", IdentityDbContext.Schema, t =>
        {
            t.HasCheckConstraint(
                "chk_identity_outbox_attempts",
                "attempt_count >= 0 AND max_attempts >= 1 AND attempt_count <= max_attempts");
            t.HasCheckConstraint(
                "chk_identity_outbox_dead_letter_ts",
                "(message_status = 'DeadLetter' AND dead_lettered_at_utc IS NOT NULL) OR (message_status <> 'DeadLetter' AND dead_lettered_at_utc IS NULL)");
            t.HasCheckConstraint(
                "chk_identity_outbox_payload",
                "jsonb_typeof(payload_json) = 'object'");
            t.HasCheckConstraint(
                "chk_identity_outbox_retry_ts",
                "(message_status = 'RetryScheduled' AND next_retry_at_utc IS NOT NULL) OR (message_status <> 'RetryScheduled' AND next_retry_at_utc IS NULL)");
            t.HasCheckConstraint(
                "chk_identity_outbox_status",
                "message_status IN ('Pending', 'Publishing', 'RetryScheduled', 'Published', 'DeadLetter')");
            t.HasCheckConstraint(
                "chk_identity_outbox_version",
                "concurrency_version >= 1");
        });

        builder.HasKey(x => x.OutboxMessageId).HasName("pk_identity_outbox_messages");

        builder.Property(x => x.OutboxMessageId).HasColumnName("outbox_message_id").ValueGeneratedNever().IsRequired();
        builder.Property(x => x.MessageId).HasColumnName("message_id").ValueGeneratedNever().IsRequired();
        builder.Property(x => x.EventType).HasColumnName("event_type").IsRequired();
        builder.Property(x => x.Destination).HasColumnName("destination").HasDefaultValue("Administration").IsRequired();
        builder.Property(x => x.SourceOperationType).HasColumnName("source_operation_type").IsRequired();
        builder.Property(x => x.SourceOperationId).HasColumnName("source_operation_id").IsRequired();
        builder.Property(x => x.PayloadJson).HasColumnName("payload_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.MessageStatus).HasColumnName("message_status").HasDefaultValue("Pending").IsRequired();
        builder.Property(x => x.AttemptCount).HasColumnName("attempt_count").HasDefaultValue(0).IsRequired();
        builder.Property(x => x.MaxAttempts).HasColumnName("max_attempts").HasDefaultValue(5).IsRequired();
        builder.Property(x => x.NextRetryAtUtc).HasColumnName("next_retry_at_utc").HasColumnType("timestamp with time zone");
        builder.Property(x => x.LastAttemptAtUtc).HasColumnName("last_attempt_at_utc").HasColumnType("timestamp with time zone");
        builder.Property(x => x.LeaseToken).HasColumnName("lease_token");
        builder.Property(x => x.LeaseExpiresAtUtc).HasColumnName("lease_expires_at_utc").HasColumnType("timestamp with time zone");
        builder.Property(x => x.WorkerId).HasColumnName("worker_id");
        builder.Property(x => x.PublishedAtUtc).HasColumnName("published_at_utc").HasColumnType("timestamp with time zone");
        builder.Property(x => x.DeadLetteredAtUtc).HasColumnName("dead_lettered_at_utc").HasColumnType("timestamp with time zone");
        builder.Property(x => x.LastErrorCode).HasColumnName("last_error_code");
        builder.Property(x => x.LastErrorMessage).HasColumnName("last_error_message");
        builder.Property(x => x.ConcurrencyVersion).HasColumnName("concurrency_version").HasDefaultValue(1).IsConcurrencyToken().IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();

        builder.HasIndex(x => x.MessageId).IsUnique().HasDatabaseName("uq_identity_outbox_message_id");
    }
}
