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
