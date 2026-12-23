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
    DateTimeOffset UpdatedAtUtc);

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
    DateTimeOffset CreatedAtUtc);

public sealed record AdminRetrySagaRequest(string? Notes);
