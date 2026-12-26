using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Finance.Domain.Escrow;

/// <summary>Transactional outbox message mapped to <c>finance.outbox_messages</c>.</summary>
public sealed class FinanceOutboxMessage
{
    private FinanceOutboxMessage() { }

    public Guid OutboxMessageId { get; private set; }
    public Guid MessageId { get; private set; }
    public string EventType { get; private set; } = null!;
    public string Destination { get; private set; } = "Internal";
    public string SourceOperationType { get; private set; } = null!;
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

    public static FinanceOutboxMessage CreatePending(
        string eventType,
        string sourceOperationType,
        Guid sourceOperationId,
        string payloadJson,
        DateTimeOffset nowUtc,
        string destination = "Internal",
        int maxAttempts = 5)
        => new()
        {
            OutboxMessageId = Guid.CreateVersion7(),
            MessageId = Guid.CreateVersion7(),
            EventType = eventType.Trim(),
            Destination = string.IsNullOrWhiteSpace(destination) ? "Internal" : destination.Trim(),
            SourceOperationType = sourceOperationType.Trim(),
            SourceOperationId = sourceOperationId,
            PayloadJson = string.IsNullOrWhiteSpace(payloadJson) ? "{}" : payloadJson,
            MessageStatus = "Pending",
            AttemptCount = 0,
            MaxAttempts = Math.Max(1, maxAttempts),
            ConcurrencyVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };

    public void MarkPublished(string workerId, DateTimeOffset nowUtc)
    {
        AttemptCount++;
        MessageStatus = "Published";
        WorkerId = workerId;
        LastAttemptAtUtc = nowUtc;
        PublishedAtUtc = nowUtc;
        NextRetryAtUtc = null;
        DeadLetteredAtUtc = null;
        LeaseToken = null;
        LeaseExpiresAtUtc = null;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void MarkRetryOrDeadLetter(string workerId, string errorCode, string? errorMessage, DateTimeOffset nowUtc)
    {
        AttemptCount++;
        WorkerId = workerId;
        LastAttemptAtUtc = nowUtc;
        LastErrorCode = string.IsNullOrWhiteSpace(errorCode) ? "OUTBOX_DISPATCH_FAILED" : errorCode.Trim();
        LastErrorMessage = string.IsNullOrWhiteSpace(errorMessage) ? null : errorMessage.Trim();
        LeaseToken = null;
        LeaseExpiresAtUtc = null;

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

    public Result RequeueDeadLetter(DateTimeOffset nowUtc, int additionalAttempts = 1)
    {
        if (MessageStatus != "DeadLetter")
        {
            return Result.Failure(
                new DomainError("Finance.Outbox.NotDeadLetter", ErrorKind.Conflict));
        }

        var clampedAdd = Math.Clamp(additionalAttempts, 1, 10);
        MaxAttempts = Math.Max(MaxAttempts, AttemptCount + clampedAdd);
        MessageStatus = "Pending";
        DeadLetteredAtUtc = null;
        NextRetryAtUtc = null;
        LeaseToken = null;
        LeaseExpiresAtUtc = null;
        WorkerId = null;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }
}
