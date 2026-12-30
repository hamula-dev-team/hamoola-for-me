namespace Hamoola.Modules.Marketplace.Domain.Outbox;

/// <summary>
/// Transactional outbox message mapped to <c>marketplace.outbox_messages</c> (P0-2A).
/// Guarantees crash-safe post-award / dispute / cancel status synchronization across modules.
/// </summary>
public sealed class MarketplaceOutboxMessage
{
    private MarketplaceOutboxMessage() { }

    public Guid OutboxMessageId { get; private set; }
    public string EventType { get; private set; } = string.Empty;
    public string AggregateType { get; private set; } = string.Empty;
    public Guid AggregateId { get; private set; }
    public string? IdempotencyKey { get; private set; }
    public string PayloadJson { get; private set; } = "{}";
    public string MessageStatus { get; private set; } = "Pending";
    public int AttemptCount { get; private set; }
    public int MaxAttempts { get; private set; } = 5;
    public DateTimeOffset? NextRetryAtUtc { get; private set; }
    public DateTimeOffset? LastAttemptAtUtc { get; private set; }
    public DateTimeOffset? PublishedAtUtc { get; private set; }
    public DateTimeOffset? DeadLetteredAtUtc { get; private set; }
    public string? LastErrorCode { get; private set; }
    public string? LastErrorMessage { get; private set; }
    public int ConcurrencyVersion { get; private set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static MarketplaceOutboxMessage CreatePending(
        string eventType,
        string aggregateType,
        Guid aggregateId,
        string payloadJson,
        DateTimeOffset nowUtc,
        string? idempotencyKey = null,
        int maxAttempts = 5) => new()
        {
            OutboxMessageId = Guid.CreateVersion7(),
            EventType = eventType.Trim(),
            AggregateType = aggregateType.Trim(),
            AggregateId = aggregateId,
            IdempotencyKey = string.IsNullOrWhiteSpace(idempotencyKey) ? null : idempotencyKey.Trim(),
            PayloadJson = string.IsNullOrWhiteSpace(payloadJson) ? "{}" : payloadJson,
            MessageStatus = "Pending",
            AttemptCount = 0,
            MaxAttempts = Math.Max(1, maxAttempts),
            ConcurrencyVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };

    public void MarkPublished(DateTimeOffset nowUtc)
    {
        AttemptCount++;
        MessageStatus = "Published";
        LastAttemptAtUtc = nowUtc;
        PublishedAtUtc = nowUtc;
        NextRetryAtUtc = null;
        DeadLetteredAtUtc = null;
        LastErrorCode = null;
        LastErrorMessage = null;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void MarkRetryOrDeadLetter(string errorCode, string? errorMessage, DateTimeOffset nowUtc)
    {
        AttemptCount++;
        LastAttemptAtUtc = nowUtc;
        LastErrorCode = string.IsNullOrWhiteSpace(errorCode) ? "OUTBOX_DISPATCH_FAILED" : errorCode.Trim();
        LastErrorMessage = string.IsNullOrWhiteSpace(errorMessage) ? null : errorMessage.Trim();

        if (AttemptCount < MaxAttempts)
        {
            MessageStatus = "RetryScheduled";
            var backoffSeconds = Math.Min(300, (int)Math.Pow(2, AttemptCount) * 15);
            NextRetryAtUtc = nowUtc.AddSeconds(backoffSeconds);
            DeadLetteredAtUtc = null;
        }
        else
        {
            MessageStatus = "DeadLetter";
            NextRetryAtUtc = null;
            DeadLetteredAtUtc = nowUtc;
        }

        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }
}
