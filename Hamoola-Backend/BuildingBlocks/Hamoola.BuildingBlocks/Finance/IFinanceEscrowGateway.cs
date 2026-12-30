using Hamoola.BuildingBlocks.Results;

namespace Hamoola.BuildingBlocks.Finance;

/// <summary>
/// Cross-module contract allowing <c>Marketplace</c> to coordinate instant-funded award escrow holds,
/// SuperAdmin dispositions, and failure compensations owned by <c>Hamoola.Modules.Finance</c>.
/// </summary>
public interface IFinanceEscrowGateway
{
    /// <summary>
    /// Atomically verifies available funds and posts a 100% <c>EscrowHold</c> ledger commit
    /// (or promotes an existing <c>PublishPreHold</c>) for an awarded load.
    /// </summary>
    Task<Result<AwardEscrowHoldResult>> ExecuteAwardEscrowHoldAsync(
        ExecuteAwardEscrowHoldCommand command,
        CancellationToken ct = default);

    /// <summary>
    /// Creates an escrow disposition operation tied to a final SuperAdmin reversal or dispute decision.
    /// </summary>
    Task<Result<EscrowDispositionResult>> CreateEscrowDispositionAsync(
        CreateEscrowDispositionCommand command,
        CancellationToken ct = default);

    /// <summary>
    /// Triggers compensating reversal of a funded escrow hold when a downstream award step fails.
    /// </summary>
    Task<Result> TriggerEscrowCompensationAsync(
        TriggerEscrowCompensationCommand command,
        CancellationToken ct = default);

    /// <summary>
    /// Atomically verifies available funds and reserves a <c>PublishPreHold</c> before publishing
    /// a <c>FixedPriceInstantBook</c> cycle (DEC-PROD-003).
    /// </summary>
    Task<Result<PublishPreHoldResult>> CreatePublishPreHoldAsync(
        CreatePublishPreHoldCommand command,
        CancellationToken ct = default) =>
        Task.FromResult(Result<PublishPreHoldResult>.Failure(
            new DomainError("Finance.Escrow.PreHoldNotConfigured", ErrorKind.Unprocessable)));

    /// <summary>
    /// Releases an unpromoted <c>PublishPreHold</c> back to owner available balance when the
    /// cycle is closed, cancelled, or expires without an award.
    /// </summary>
    Task<Result<ReleasePreHoldResult>> ReleasePublishPreHoldAsync(
        ReleasePublishPreHoldCommand command,
        CancellationToken ct = default) =>
        Task.FromResult(Result<ReleasePreHoldResult>.Failure(
            new DomainError("Finance.Escrow.PreHoldNotConfigured", ErrorKind.Unprocessable)));

    /// <summary>
    /// Applies or releases per-load <c>DisputeLocked</c> on a single <c>EscrowOperation</c>
    /// without freezing the owner's or provider's wallet (DEC-PROD-013).
    /// </summary>
    Task<Result> SetDisputeLockAsync(
        SetEscrowDisputeLockCommand command,
        CancellationToken ct = default) =>
        Task.FromResult(Result.Success());

    /// <summary>
    /// Atomically releases 100% of a funded freight escrow in a single payout to the winning
    /// provider (net of provider commission) and credits platform revenue upon verified delivery (PH08).
    /// Strictly fails closed when <c>IsDisputeLocked</c> is active.
    /// </summary>
    Task<Result<ReleaseEscrowToProviderResult>> ReleaseEscrowToProviderAsync(
        ReleaseEscrowToProviderCommand command,
        CancellationToken ct = default) =>
        Task.FromResult(Result<ReleaseEscrowToProviderResult>.Failure(
            new DomainError("Finance.Escrow.ReleaseNotConfigured", ErrorKind.Unprocessable)));
}

/// <summary>Command to reserve 100% escrow funds atomically for an instant-funded award.</summary>
public sealed record ExecuteAwardEscrowHoldCommand(
    Guid LoadId,
    Guid PublishingCycleId,
    Guid LoadAwardId,
    Guid OwnerAccountId,
    Guid ConfirmedByActorUserId,
    string CurrencyCode,
    decimal FreightAmount,
    decimal OwnerFeeAmount,
    decimal ProviderCommissionAmount,
    int SettingsSnapshotVersion,
    decimal OwnerCommissionRateSnapshot,
    decimal ProviderCommissionRateSnapshot,
    Guid? ExistingPreHoldOperationId,
    string IdempotencyKey);

/// <summary>Confirmed ledger-backed escrow hold result returned to <c>Marketplace</c>.</summary>
public sealed record AwardEscrowHoldResult(
    Guid EscrowOperationId,
    Guid HoldLedgerCommitId,
    decimal TotalHoldAmount,
    string CurrencyCode,
    DateTimeOffset HeldAtUtc);

/// <summary>Command linking an approved SuperAdmin reversal/dispute decision to an escrow disposition.</summary>
public sealed record CreateEscrowDispositionCommand(
    Guid EscrowOperationId,
    Guid LoadId,
    Guid LoadAwardId,
    string SourceDecisionType,
    Guid SourceDecisionId,
    string DispositionType,
    string CurrencyCode,
    decimal OwnerRefundAmount,
    decimal ProviderPayoutAmount,
    decimal PlatformFeeRetainedAmount,
    Guid? WinningProviderAccountId,
    Guid DecidedBySuperAdminUserId,
    string DecisionNotes);

/// <summary>Result describing the created escrow disposition operation.</summary>
public sealed record EscrowDispositionResult(
    Guid DispositionOperationId,
    string DispositionStatus,
    Guid? LedgerCommitId,
    DateTimeOffset? CompletedAtUtc);

/// <summary>Command requesting saga-tracked compensation when award persistence fails after hold commit.</summary>
public sealed record TriggerEscrowCompensationCommand(
    Guid EscrowOperationId,
    Guid RequestedByActorUserId,
    string FailureCode,
    string ReasonNotes);

public sealed record CreatePublishPreHoldCommand(
    Guid LoadId,
    Guid PublishingCycleId,
    Guid OwnerAccountId,
    Guid ConfirmedByActorUserId,
    string CurrencyCode,
    decimal FreightAmount,
    decimal OwnerFeeAmount,
    decimal ProviderCommissionAmount,
    int SettingsSnapshotVersion,
    decimal OwnerCommissionRateSnapshot,
    decimal ProviderCommissionRateSnapshot,
    string IdempotencyKey);

public sealed record PublishPreHoldResult(
    Guid EscrowOperationId,
    Guid HoldLedgerCommitId,
    decimal TotalHoldAmount,
    string CurrencyCode,
    DateTimeOffset HeldAtUtc);

public sealed record ReleasePublishPreHoldCommand(
    Guid EscrowOperationId,
    Guid RequestedByActorUserId,
    string ReasonNotes);

public sealed record ReleasePreHoldResult(
    Guid EscrowOperationId,
    Guid ReleaseLedgerCommitId,
    decimal ReleasedAmount,
    string CurrencyCode,
    DateTimeOffset ReleasedAtUtc);

public sealed record SetEscrowDisputeLockCommand(
    Guid EscrowOperationId,
    bool IsLocked,
    Guid? DisputeId,
    Guid ActorUserId,
    string? ReasonNotes);

public sealed record ReleaseEscrowToProviderCommand(
    Guid EscrowOperationId,
    Guid LoadId,
    Guid LoadAwardId,
    Guid WinningProviderAccountId,
    Guid ReleasedByActorUserId,
    string IdempotencyKey,
    string? Notes);

public sealed record ReleaseEscrowToProviderResult(
    Guid EscrowOperationId,
    Guid LedgerCommitId,
    decimal ProviderNetPayoutAmount,
    decimal PlatformFeeAmount,
    string CurrencyCode,
    DateTimeOffset ReleasedAtUtc);
