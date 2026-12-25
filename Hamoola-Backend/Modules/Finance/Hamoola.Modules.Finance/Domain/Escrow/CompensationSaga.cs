using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Finance.Domain.Escrow;

/// <summary>
/// Compensation saga state machine mapped to <c>finance.compensation_sagas</c> (22 columns).
/// Coordinates automatic retries and ManualReview escalation for failed escrow/disposition flows.
/// </summary>
public sealed class CompensationSaga
{
    private readonly List<SagaExecutionAttempt> _attempts = [];

    private CompensationSaga() { }

    public Guid CompensationSagaId { get; private set; }
    public string SagaStatus { get; private set; } = "Queued";
    public int AttemptCount { get; private set; }
    public int MaxAttempts { get; private set; } = 5;
    public DateTimeOffset? NextRetryAtUtc { get; private set; }
    public DateTimeOffset? LastAttemptAtUtc { get; private set; }
    public Guid? LeaseToken { get; private set; }
    public DateTimeOffset? LeaseAcquiredAtUtc { get; private set; }
    public DateTimeOffset? LeaseExpiresAtUtc { get; private set; }
    public string? WorkerId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public DateTimeOffset? CompletedAtUtc { get; private set; }
    public DateTimeOffset? ManualReviewAtUtc { get; private set; }
    public string? EscalationReasonCode { get; private set; }
    public Guid? EscalatedByActorUserId { get; private set; }
    public DateTimeOffset? ReviewedAtUtc { get; private set; }
    public Guid? ReviewedByActorUserId { get; private set; }
    public string? AdminResolutionCode { get; private set; }
    public string? AdminResolutionNotes { get; private set; }
    public DateTimeOffset? AdminResolutionAtUtc { get; private set; }
    public int ConcurrencyVersion { get; private set; } = 1;

    public IReadOnlyList<SagaExecutionAttempt> Attempts => _attempts;

    public static CompensationSaga CreateQueued(int maxAttempts, DateTimeOffset nowUtc)
        => new()
        {
            CompensationSagaId = Guid.CreateVersion7(),
            SagaStatus = "Queued",
            AttemptCount = 0,
            MaxAttempts = Math.Max(1, maxAttempts),
            NextRetryAtUtc = nowUtc,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
            ConcurrencyVersion = 1,
        };

    public bool TryAcquireLease(string workerId, TimeSpan leaseDuration, DateTimeOffset nowUtc)
    {
        if (SagaStatus is not ("Queued" or "RetryScheduled"))
        {
            return false;
        }

        if (NextRetryAtUtc.HasValue && NextRetryAtUtc.Value > nowUtc)
        {
            return false;
        }

        SagaStatus = "Processing";
        NextRetryAtUtc = null;
        LeaseToken = Guid.CreateVersion7();
        LeaseAcquiredAtUtc = nowUtc;
        LeaseExpiresAtUtc = nowUtc.Add(leaseDuration <= TimeSpan.Zero ? TimeSpan.FromMinutes(2) : leaseDuration);
        WorkerId = string.IsNullOrWhiteSpace(workerId) ? "finance-saga-worker" : workerId.Trim();
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return true;
    }

    public SagaExecutionAttempt RecordSuccess(string trigger, string workerId, DateTimeOffset startedAtUtc, DateTimeOffset nowUtc)
    {
        var token = LeaseToken;
        AttemptCount++;
        SagaStatus = "Completed";
        LastAttemptAtUtc = nowUtc;
        CompletedAtUtc = nowUtc;
        NextRetryAtUtc = null;
        ClearLease();
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;

        var attempt = SagaExecutionAttempt.Create(
            CompensationSagaId,
            AttemptCount,
            trigger,
            token,
            workerId,
            "Succeeded",
            isTransientFailure: false,
            failureCode: null,
            failureMessage: null,
            startedAtUtc,
            nowUtc);
        _attempts.Add(attempt);
        return attempt;
    }

    public SagaExecutionAttempt RecordFailure(
        string trigger,
        string workerId,
        bool isTransient,
        string failureCode,
        string? failureMessage,
        DateTimeOffset startedAtUtc,
        DateTimeOffset nowUtc)
    {
        var token = LeaseToken;
        var code = string.IsNullOrWhiteSpace(failureCode) ? "SAGA_EXECUTION_FAILED" : failureCode.Trim();
        AttemptCount++;
        LastAttemptAtUtc = nowUtc;
        ClearLease();

        var canRetry = isTransient && AttemptCount < MaxAttempts;
        if (canRetry)
        {
            SagaStatus = "RetryScheduled";
            var backoffSeconds = Math.Min(300, (int)Math.Pow(2, AttemptCount) * 15);
            NextRetryAtUtc = nowUtc.AddSeconds(backoffSeconds);
        }
        else
        {
            SagaStatus = "ManualReview";
            NextRetryAtUtc = null;
            ManualReviewAtUtc = nowUtc;
            EscalationReasonCode = code;
        }

        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;

        var attempt = SagaExecutionAttempt.Create(
            CompensationSagaId,
            AttemptCount,
            trigger,
            token,
            workerId,
            canRetry ? "RetryableFailure" : "PermanentFailure",
            isTransientFailure: canRetry,
            failureCode: code,
            failureMessage: failureMessage,
            startedAtUtc,
            nowUtc);
        _attempts.Add(attempt);
        return attempt;
    }

    public Result ScheduleAdminRetry(Guid adminUserId, string? notes, DateTimeOffset nowUtc, int additionalAttempts = 1)
    {
        if (SagaStatus != "ManualReview")
        {
            return Result.Failure(
                new DomainError("Finance.Sagas.NotInManualReview", ErrorKind.Conflict));
        }

        var clampedAdd = Math.Clamp(additionalAttempts, 1, 10);
        MaxAttempts = Math.Max(MaxAttempts, AttemptCount + clampedAdd);
        SagaStatus = "RetryScheduled";
        NextRetryAtUtc = nowUtc;
        ReviewedAtUtc = nowUtc;
        ReviewedByActorUserId = adminUserId;
        AdminResolutionCode = "Retry";
        AdminResolutionNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        AdminResolutionAtUtc = nowUtc;
        ClearLease();
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    private void ClearLease()
    {
        LeaseToken = null;
        LeaseAcquiredAtUtc = null;
        LeaseExpiresAtUtc = null;
        WorkerId = null;
    }
}

/// <summary>Append-only saga attempt history row mapped to <c>finance.saga_execution_attempts</c>.</summary>
public sealed class SagaExecutionAttempt
{
    private SagaExecutionAttempt() { }

    public Guid AttemptId { get; private set; }
    public Guid CompensationSagaId { get; private set; }
    public int AttemptNumber { get; private set; }
    public string AttemptTrigger { get; private set; } = "Initial";
    public Guid? LeaseToken { get; private set; }
    public string WorkerId { get; private set; } = null!;
    public string AttemptOutcome { get; private set; } = null!;
    public bool IsTransientFailure { get; private set; }
    public string? FailureCode { get; private set; }
    public string? FailureMessage { get; private set; }
    public DateTimeOffset StartedAtUtc { get; private set; }
    public DateTimeOffset FinishedAtUtc { get; private set; }

    public static SagaExecutionAttempt Create(
        Guid compensationSagaId,
        int attemptNumber,
        string attemptTrigger,
        Guid? leaseToken,
        string workerId,
        string attemptOutcome,
        bool isTransientFailure,
        string? failureCode,
        string? failureMessage,
        DateTimeOffset startedAtUtc,
        DateTimeOffset finishedAtUtc)
        => new()
        {
            AttemptId = Guid.CreateVersion7(),
            CompensationSagaId = compensationSagaId,
            AttemptNumber = attemptNumber,
            AttemptTrigger = attemptTrigger,
            LeaseToken = leaseToken,
            WorkerId = string.IsNullOrWhiteSpace(workerId) ? "finance-saga-worker" : workerId.Trim(),
            AttemptOutcome = attemptOutcome,
            IsTransientFailure = isTransientFailure,
            FailureCode = string.IsNullOrWhiteSpace(failureCode) ? null : failureCode.Trim(),
            FailureMessage = string.IsNullOrWhiteSpace(failureMessage) ? null : failureMessage.Trim(),
            StartedAtUtc = startedAtUtc,
            FinishedAtUtc = finishedAtUtc < startedAtUtc ? startedAtUtc : finishedAtUtc,
        };
}
