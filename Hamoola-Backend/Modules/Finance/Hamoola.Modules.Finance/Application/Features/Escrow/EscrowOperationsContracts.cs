namespace Hamoola.Modules.Finance.Application.Features.Escrow;

public sealed record EscrowOperationSummaryDto(
    Guid EscrowOperationId,
    Guid LoadId,
    Guid PublishingCycleId,
    Guid? LoadAwardId,
    Guid OwnerAccountId,
    string OperationStage,
    decimal FreightAmount,
    decimal OwnerFeeAmount,
    decimal ProviderCommissionAmount,
    decimal TotalHoldAmount,
    string CurrencyCode,
    Guid? HoldLedgerCommitId,
    Guid? SettledLedgerCommitId,
    Guid? CompensationSagaId,
    Guid? DispositionOperationId,
    string? LastFailureCode,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc);

public sealed record SagaExecutionAttemptSummaryDto(
    Guid AttemptId,
    int AttemptNumber,
    string AttemptTrigger,
    string WorkerId,
    string AttemptOutcome,
    bool IsTransientFailure,
    string? FailureCode,
    string? FailureMessage,
    DateTimeOffset StartedAtUtc,
    DateTimeOffset FinishedAtUtc);

public sealed record CompensationSagaSummaryDto(
    Guid CompensationSagaId,
    string SagaStatus,
    int AttemptCount,
    int MaxAttempts,
    DateTimeOffset? NextRetryAtUtc,
    DateTimeOffset? LastAttemptAtUtc,
    DateTimeOffset? CompletedAtUtc,
    DateTimeOffset? ManualReviewAtUtc,
    string? EscalationReasonCode,
    string? AdminResolutionCode,
    string? AdminResolutionNotes,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    int ConcurrencyVersion = 1,
    Guid? EscrowOperationId = null,
    string? LoadCode = null,
    string? CurrencyCode = null,
    decimal? EscrowAmount = null,
    string? BeneficiaryName = null,
    IReadOnlyList<SagaExecutionAttemptSummaryDto>? Attempts = null);

public sealed record FinanceOutboxSummaryDto(
    Guid OutboxMessageId,
    Guid MessageId,
    string EventType,
    string Destination,
    string SourceOperationType,
    Guid SourceOperationId,
    string MessageStatus,
    int AttemptCount,
    int MaxAttempts,
    DateTimeOffset? PublishedAtUtc,
    DateTimeOffset? DeadLetteredAtUtc,
    string? LastErrorCode,
    DateTimeOffset CreatedAtUtc,
    string? SourceOperationCode = null,
    string? LastErrorMessage = null,
    int ConcurrencyVersion = 1,
    DateTimeOffset? NextRetryAtUtc = null,
    DateTimeOffset? LastAttemptAtUtc = null);

public sealed record AdminRetrySagaRequest(
    string? Notes,
    int? AdditionalAttempts = null,
    int? ConcurrencyVersion = null);

public sealed record AdminRequeueOutboxRequest(
    int? AdditionalAttempts = null,
    string? Reason = null,
    int? ConcurrencyVersion = null);
