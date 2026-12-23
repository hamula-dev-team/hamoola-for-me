namespace Hamoola.Modules.TransportRequests.Domain.Outbox;

/// <summary>Transactional Outbox record stored inside <c>transport_requests.outbox_messages</c>.</summary>
public sealed class OutboxMessage
{
    private OutboxMessage() { }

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

    public static OutboxMessage CreatePending(
        string eventType,
        string destination,
        string sourceOperationType,
        Guid sourceOperationId,
        string payloadJson,
        DateTimeOffset nowUtc,
        int maxAttempts = 5)
    {
        return new OutboxMessage
        {
            OutboxMessageId = Guid.CreateVersion7(),
            MessageId = Guid.CreateVersion7(),
            EventType = eventType,
            Destination = destination,
            SourceOperationType = sourceOperationType,
            SourceOperationId = sourceOperationId,
            PayloadJson = payloadJson,
            MessageStatus = "Pending",
            AttemptCount = 0,
            MaxAttempts = maxAttempts,
            ConcurrencyVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void MarkPublished(DateTimeOffset nowUtc)
    {
        AttemptCount++;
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
