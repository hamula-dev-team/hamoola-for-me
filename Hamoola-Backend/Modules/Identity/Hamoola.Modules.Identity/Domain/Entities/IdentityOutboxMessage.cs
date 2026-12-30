namespace Hamoola.Modules.Identity.Domain.Entities;

/// <summary>Transactional Outbox record stored inside <c>identity.outbox_messages</c>.</summary>
public sealed class IdentityOutboxMessage
{
    private IdentityOutboxMessage() { }

    public Guid OutboxMessageId { get; private set; }
    public Guid MessageId { get; private set; }
    public string EventType { get; private set; } = string.Empty;
    public string Destination { get; private set; } = "Administration";
    public string SourceOperationType { get; private set; } = string.Empty;
    public Guid SourceOperationId { get; private set; }
    public string PayloadJson { get; private set; } = "{}";
    public string MessageStatus { get; private set; } = "Pending";
    public int AttemptCount { get; private set; }
    public int MaxAttempts { get; private set; } = 5;
    public DateTimeOffset? NextRetryAtUtc { get; private set; }
    public DateTimeOffset? LastAttemptAtUtc { get; private set; }
    public Guid? LeaseToken { get; private set; }
    public DateTimeOffset? LeaseExpiresAtUtc { get; private set; }
    public string? WorkerId { get; private set; }
    public DateTimeOffset? PublishedAtUtc { get; private set; }
    public DateTimeOffset? DeadLetteredAtUtc { get; private set; }
    public string? LastErrorCode { get; private set; }
    public string? LastErrorMessage { get; private set; }
    public int ConcurrencyVersion { get; private set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    /// <summary>Creates a pending outbox message with .NET-generated UUIDv7 identifiers.</summary>
    public static IdentityOutboxMessage CreatePending(
        string eventType,
        string destination,
        string sourceOperationType,
        Guid sourceOperationId,
        string payloadJson,
        DateTimeOffset nowUtc,
        int maxAttempts = 5)
    {
        return new IdentityOutboxMessage
        {
            OutboxMessageId = Guid.CreateVersion7(),
            MessageId = Guid.CreateVersion7(),
            EventType = eventType.Trim(),
            Destination = string.IsNullOrWhiteSpace(destination) ? "Administration" : destination.Trim(),
            SourceOperationType = sourceOperationType.Trim(),
            SourceOperationId = sourceOperationId,
            PayloadJson = string.IsNullOrWhiteSpace(payloadJson) ? "{}" : payloadJson,
            MessageStatus = "Pending",
            AttemptCount = 0,
            MaxAttempts = Math.Max(1, maxAttempts),
            ConcurrencyVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc
        };
    }

    public void MarkPublished(string workerId, DateTimeOffset nowUtc)
    {
        AttemptCount++;
        WorkerId = workerId;
        LastAttemptAtUtc = nowUtc;
        NextRetryAtUtc = null;
        DeadLetteredAtUtc = null;
        LeaseToken = null;
        LeaseExpiresAtUtc = null;
        PublishedAtUtc = nowUtc;
        MessageStatus = "Published";
        LastErrorCode = null;
        LastErrorMessage = null;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void MarkRetryOrDeadLetter(
        string errorCode,
        string errorMessage,
        DateTimeOffset nowUtc)
    {
        AttemptCount++;
        LastAttemptAtUtc = nowUtc;
        LeaseToken = null;
        LeaseExpiresAtUtc = null;
        LastErrorCode = errorCode;
        LastErrorMessage = errorMessage.Length > 500 ? errorMessage[..500] : errorMessage;

        if (AttemptCount >= MaxAttempts)
        {
            MessageStatus = "DeadLetter";
            NextRetryAtUtc = null;
            DeadLetteredAtUtc = nowUtc;
        }
        else
        {
            var backoffSeconds = Math.Min(300, (int)Math.Pow(2, AttemptCount) * 5);
            MessageStatus = "RetryScheduled";
            NextRetryAtUtc = nowUtc.AddSeconds(backoffSeconds);
            DeadLetteredAtUtc = null;
        }

        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }
}
