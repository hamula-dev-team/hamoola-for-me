using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Wallets;

namespace Hamoola.Modules.Finance.Domain.Escrow;

/// <summary>
/// Escrow lifecycle aggregate mapped to <c>finance.escrow_operations</c>.
/// Tracks PublishPreHold, ActiveEscrowHeld, Dispositions, Settlement, and Compensation.
/// </summary>
public sealed class EscrowOperation
{
    public static readonly HashSet<string> AllowedStages = new(StringComparer.Ordinal)
    {
        "PublishPreHold",
        "PreHoldReleased",
        "ActiveEscrowHeld",
        "ReleasedToProvider",
        "RefundedToOwner",
        "SplitSettled",
        "CompensationPending",
        "Compensated",
        "DispositionPending",
        "DispositionProcessing",
        "Dispositioned",
    };

    private EscrowOperation() { }

    public Guid EscrowOperationId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid PublishingCycleId { get; private set; }
    public Guid? LoadAwardId { get; private set; }
    public Guid OwnerAccountId { get; private set; }
    public Guid OwnerWalletId { get; private set; }
    public Guid? ConfirmedByActorUserId { get; private set; }

    public string OperationStage { get; private set; } = null!;
    public decimal FreightAmount { get; private set; }
    public decimal OwnerFeeAmount { get; private set; }
    public decimal ProviderCommissionAmount { get; private set; }
    public decimal TotalHoldAmount { get; private set; }
    public string CurrencyCode { get; private set; } = null!;

    public int SettingsSnapshotVersion { get; private set; } = 1;
    public decimal OwnerCommissionRateSnapshot { get; private set; }
    public decimal ProviderCommissionRateSnapshot { get; private set; }

    public Guid? HoldLedgerCommitId { get; private set; }
    public DateTimeOffset? HeldAtUtc { get; private set; }
    public DateTimeOffset? PromotedToAwardAtUtc { get; private set; }
    public Guid? SettledLedgerCommitId { get; private set; }
    public DateTimeOffset? SettledAtUtc { get; private set; }

    public Guid? CompensationSagaId { get; private set; }
    public Guid? CompensationLedgerCommitId { get; private set; }
    public DateTimeOffset? CompensatedAtUtc { get; private set; }
    public Guid? ReversalRequestId { get; private set; }
    public Guid? DisputeId { get; private set; }
    public Guid? DispositionOperationId { get; private set; }
    public Guid? SettledByActorUserId { get; private set; }
    public string? SettlementNotes { get; private set; }

    /// <summary>Per-load dispute isolation lock (DEC-PROD-013); never freezes the whole wallet.</summary>
    public bool IsDisputeLocked { get; private set; }
    public DateTimeOffset? DisputeLockedAtUtc { get; private set; }
    public Guid? DisputeLockedByActorUserId { get; private set; }
    public string? DisputeLockReason { get; private set; }

    public string IdempotencyKey { get; private set; } = null!;
    public int ConcurrencyVersion { get; private set; } = 1;
    public string? LastFailureCode { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Result<EscrowOperation> CreateActiveAwardHold(
        Guid escrowOperationId,
        Guid loadId,
        Guid publishingCycleId,
        Guid loadAwardId,
        Guid ownerAccountId,
        Guid ownerWalletId,
        Guid confirmedByActorUserId,
        decimal freightAmount,
        decimal ownerFeeAmount,
        decimal providerCommissionAmount,
        string currencyCode,
        int settingsSnapshotVersion,
        decimal ownerCommissionRateSnapshot,
        decimal providerCommissionRateSnapshot,
        Guid holdLedgerCommitId,
        string idempotencyKey,
        DateTimeOffset nowUtc)
    {
        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<EscrowOperation>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (freightAmount <= 0m || ownerFeeAmount < 0m || providerCommissionAmount < 0m || settingsSnapshotVersion < 1)
        {
            return Result<EscrowOperation>.Failure(
                new DomainError("Finance.Escrow.InvalidAmounts", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            return Result<EscrowOperation>.Failure(
                new DomainError("Finance.Escrow.IdempotencyRequired", ErrorKind.Validation));
        }

        var normalizedFreight = decimal.Round(freightAmount, 4, MidpointRounding.AwayFromZero);
        var normalizedOwnerFee = decimal.Round(ownerFeeAmount, 4, MidpointRounding.AwayFromZero);
        var normalizedProviderFee = decimal.Round(providerCommissionAmount, 4, MidpointRounding.AwayFromZero);

        return Result<EscrowOperation>.Success(new EscrowOperation
        {
            EscrowOperationId = escrowOperationId == Guid.Empty ? Guid.CreateVersion7() : escrowOperationId,
            LoadId = loadId,
            PublishingCycleId = publishingCycleId,
            LoadAwardId = loadAwardId,
            OwnerAccountId = ownerAccountId,
            OwnerWalletId = ownerWalletId,
            ConfirmedByActorUserId = confirmedByActorUserId,
            OperationStage = "ActiveEscrowHeld",
            FreightAmount = normalizedFreight,
            OwnerFeeAmount = normalizedOwnerFee,
            ProviderCommissionAmount = normalizedProviderFee,
            TotalHoldAmount = normalizedFreight + normalizedOwnerFee,
            CurrencyCode = normalizedCurrency,
            SettingsSnapshotVersion = settingsSnapshotVersion,
            OwnerCommissionRateSnapshot = decimal.Round(ownerCommissionRateSnapshot, 4, MidpointRounding.AwayFromZero),
            ProviderCommissionRateSnapshot = decimal.Round(providerCommissionRateSnapshot, 4, MidpointRounding.AwayFromZero),
            HoldLedgerCommitId = holdLedgerCommitId,
            HeldAtUtc = nowUtc,
            PromotedToAwardAtUtc = nowUtc,
            IdempotencyKey = idempotencyKey.Trim(),
            ConcurrencyVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public static Result<EscrowOperation> CreatePublishPreHold(
        Guid escrowOperationId,
        Guid loadId,
        Guid publishingCycleId,
        Guid ownerAccountId,
        Guid ownerWalletId,
        Guid confirmedByActorUserId,
        decimal freightAmount,
        decimal ownerFeeAmount,
        decimal providerCommissionAmount,
        string currencyCode,
        int settingsSnapshotVersion,
        decimal ownerCommissionRateSnapshot,
        decimal providerCommissionRateSnapshot,
        Guid holdLedgerCommitId,
        string idempotencyKey,
        DateTimeOffset nowUtc)
    {
        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<EscrowOperation>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (freightAmount <= 0m || ownerFeeAmount < 0m || providerCommissionAmount < 0m || settingsSnapshotVersion < 1)
        {
            return Result<EscrowOperation>.Failure(
                new DomainError("Finance.Escrow.InvalidAmounts", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            return Result<EscrowOperation>.Failure(
                new DomainError("Finance.Escrow.IdempotencyRequired", ErrorKind.Validation));
        }

        var normalizedFreight = decimal.Round(freightAmount, 4, MidpointRounding.AwayFromZero);
        var normalizedOwnerFee = decimal.Round(ownerFeeAmount, 4, MidpointRounding.AwayFromZero);
        var normalizedProviderFee = decimal.Round(providerCommissionAmount, 4, MidpointRounding.AwayFromZero);

        return Result<EscrowOperation>.Success(new EscrowOperation
        {
            EscrowOperationId = escrowOperationId == Guid.Empty ? Guid.CreateVersion7() : escrowOperationId,
            LoadId = loadId,
            PublishingCycleId = publishingCycleId,
            LoadAwardId = null,
            OwnerAccountId = ownerAccountId,
            OwnerWalletId = ownerWalletId,
            ConfirmedByActorUserId = confirmedByActorUserId,
            OperationStage = "PublishPreHold",
            FreightAmount = normalizedFreight,
            OwnerFeeAmount = normalizedOwnerFee,
            ProviderCommissionAmount = normalizedProviderFee,
            TotalHoldAmount = normalizedFreight + normalizedOwnerFee,
            CurrencyCode = normalizedCurrency,
            SettingsSnapshotVersion = settingsSnapshotVersion,
            OwnerCommissionRateSnapshot = decimal.Round(ownerCommissionRateSnapshot, 4, MidpointRounding.AwayFromZero),
            ProviderCommissionRateSnapshot = decimal.Round(providerCommissionRateSnapshot, 4, MidpointRounding.AwayFromZero),
            HoldLedgerCommitId = holdLedgerCommitId,
            HeldAtUtc = nowUtc,
            PromotedToAwardAtUtc = null,
            IdempotencyKey = idempotencyKey.Trim(),
            ConcurrencyVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public Result MarkPreHoldReleased(
        Guid releaseLedgerCommitId,
        Guid actorUserId,
        string? notes,
        DateTimeOffset nowUtc)
    {
        if (OperationStage == "PreHoldReleased")
        {
            return Result.Success();
        }

        if (OperationStage != "PublishPreHold")
        {
            return Result.Failure(
                new DomainError("Finance.Escrow.NotInPreHoldStage", ErrorKind.Conflict));
        }

        OperationStage = "PreHoldReleased";
        SettledLedgerCommitId = releaseLedgerCommitId;
        SettledAtUtc = nowUtc;
        SettledByActorUserId = actorUserId;
        SettlementNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result SetDisputeLock(
        bool locked,
        Guid? disputeId,
        Guid actorUserId,
        string? reason,
        DateTimeOffset nowUtc)
    {
        if (locked && OperationStage is not ("ActiveEscrowHeld" or "DispositionPending" or "DispositionProcessing"))
        {
            return Result.Failure(
                new DomainError("Finance.Escrow.NotEligibleForDisputeLock", ErrorKind.Conflict));
        }

        IsDisputeLocked = locked;
        if (locked)
        {
            if (disputeId.HasValue) DisputeId = disputeId;
            DisputeLockedAtUtc = nowUtc;
            DisputeLockedByActorUserId = actorUserId;
            DisputeLockReason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim();
        }
        else
        {
            DisputeLockedAtUtc = null;
            DisputeLockedByActorUserId = null;
            DisputeLockReason = null;
        }

        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result PromotePreHoldToActiveAward(
        Guid loadAwardId,
        Guid confirmedByActorUserId,
        DateTimeOffset nowUtc)
    {
        if (OperationStage != "PublishPreHold")
        {
            return Result.Failure(
                new DomainError("Finance.Escrow.NotInPreHoldStage", ErrorKind.Conflict));
        }

        if (!HoldLedgerCommitId.HasValue)
        {
            return Result.Failure(
                new DomainError("Finance.Escrow.MissingHoldCommit", ErrorKind.Conflict));
        }

        LoadAwardId = loadAwardId;
        ConfirmedByActorUserId = confirmedByActorUserId;
        OperationStage = "ActiveEscrowHeld";
        PromotedToAwardAtUtc = nowUtc;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result MarkDispositionCompleted(
        Guid dispositionOperationId,
        string finalStage,
        Guid? settledLedgerCommitId,
        Guid? reversalRequestId,
        Guid? disputeId,
        Guid settledByActorUserId,
        string? notes,
        DateTimeOffset nowUtc)
    {
        if (OperationStage is not ("ActiveEscrowHeld" or "DispositionPending" or "DispositionProcessing"))
        {
            return Result.Failure(
                new DomainError("Finance.Escrow.NotEligibleForDisposition", ErrorKind.Conflict));
        }

        if (finalStage is not ("RefundedToOwner" or "ReleasedToProvider" or "SplitSettled" or "Dispositioned" or "ActiveEscrowHeld"))
        {
            return Result.Failure(
                new DomainError("Finance.Escrow.InvalidDispositionStage", ErrorKind.Validation));
        }

        DispositionOperationId = dispositionOperationId;
        if (reversalRequestId.HasValue) ReversalRequestId = reversalRequestId;
        if (disputeId.HasValue) DisputeId = disputeId;

        if (finalStage != "ActiveEscrowHeld")
        {
            if (!settledLedgerCommitId.HasValue)
            {
                return Result.Failure(
                    new DomainError("Finance.Escrow.MissingSettledCommit", ErrorKind.Validation));
            }

            OperationStage = finalStage;
            SettledLedgerCommitId = settledLedgerCommitId;
            SettledAtUtc = nowUtc;
            SettledByActorUserId = settledByActorUserId;
            SettlementNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
            IsDisputeLocked = false;
        }

        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result MarkReleasedToProvider(
        Guid settledLedgerCommitId,
        Guid actorUserId,
        string? notes,
        DateTimeOffset nowUtc)
    {
        if (OperationStage == "ReleasedToProvider")
        {
            return Result.Success();
        }

        if (IsDisputeLocked)
        {
            return Result.Failure(
                new DomainError("Finance.Escrow.DisputeLocked", ErrorKind.Conflict));
        }

        if (OperationStage != "ActiveEscrowHeld")
        {
            return Result.Failure(
                new DomainError("Finance.Escrow.NotEligibleForRelease", ErrorKind.Conflict));
        }

        OperationStage = "ReleasedToProvider";
        SettledLedgerCommitId = settledLedgerCommitId;
        SettledAtUtc = nowUtc;
        SettledByActorUserId = actorUserId;
        SettlementNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result MarkCompensationPending(
        Guid compensationSagaId,
        string failureCode,
        DateTimeOffset nowUtc)
    {
        if (OperationStage is not ("ActiveEscrowHeld" or "PublishPreHold" or "CompensationPending"))
        {
            return Result.Failure(
                new DomainError("Finance.Escrow.NotEligibleForCompensation", ErrorKind.Conflict));
        }

        OperationStage = "CompensationPending";
        CompensationSagaId = compensationSagaId;
        LastFailureCode = string.IsNullOrWhiteSpace(failureCode) ? "AWARD_PERSISTENCE_FAILED" : failureCode.Trim();
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result MarkCompensated(
        Guid compensationLedgerCommitId,
        Guid actorUserId,
        string? notes,
        DateTimeOffset nowUtc)
    {
        if (OperationStage is not ("CompensationPending" or "ActiveEscrowHeld"))
        {
            return Result.Failure(
                new DomainError("Finance.Escrow.NotEligibleForCompensation", ErrorKind.Conflict));
        }

        OperationStage = "Compensated";
        CompensationLedgerCommitId = compensationLedgerCommitId;
        CompensatedAtUtc = nowUtc;
        SettledByActorUserId = actorUserId;
        SettlementNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }
}
