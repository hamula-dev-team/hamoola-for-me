using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Wallets;

namespace Hamoola.Modules.Finance.Domain.SecurityDeposits;

/// <summary>
/// Auditable dispute/violation collateral case tracking lock, proposal (Maker-Checker),
/// settlement/release decision, shortfall, and single-fire edge replenishment alert,
/// mapped to <c>finance.security_deposit_cases</c>.
/// </summary>
public sealed class SecurityDepositCase
{
    public static readonly HashSet<string> AllowedStatuses = new(StringComparer.Ordinal)
    {
        "LockedForReview",
        "PendingSuperAdminApproval",
        "Settled",
        "Released",
        "Cancelled",
    };

    public static readonly HashSet<string> AllowedDecisionTypes = new(StringComparer.Ordinal)
    {
        "Release",
        "CompensateCounterparty",
        "PlatformPenalty",
        "Split",
    };

    public static readonly HashSet<string> AllowedUncoveredClaimReviewStatuses = new(StringComparer.Ordinal)
    {
        "PendingReview",
        "AcknowledgedExternal",
        "Waived",
        "Closed",
    };

    private SecurityDepositCase() { }

    public Guid CaseId { get; private set; }
    public string CaseReference { get; private set; } = null!;
    public Guid ViolatorOwnerAccountId { get; private set; }
    public Guid? HarmedOwnerAccountId { get; private set; }
    public Guid? LoadId { get; private set; }
    public string? LoadCode { get; private set; }
    public string CurrencyCode { get; private set; } = null!;
    public string PolicySnapshotJson { get; private set; } = null!;

    public decimal LockedAmount { get; private set; }
    public decimal CompensationAmount { get; private set; }
    public decimal PenaltyAmount { get; private set; }
    public decimal ShortfallAmount { get; private set; }

    public string CaseStatus { get; private set; } = "LockedForReview";
    public string? DecisionType { get; private set; }
    public string Reason { get; private set; } = null!;
    public string? DecisionReason { get; private set; }
    public string? EvidenceRef { get; private set; }

    public Guid? ProposedByActorUserId { get; private set; }
    public DateTimeOffset? ProposedAtUtc { get; private set; }
    public Guid? ResolvedByActorUserId { get; private set; }
    public DateTimeOffset? ResolvedAtUtc { get; private set; }

    public Guid CreatedByActorUserId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public Guid? LedgerCommitId { get; private set; }
    public DateTimeOffset? EdgeAlertSentAtUtc { get; private set; }
    public DateTimeOffset? ReplenishDueAtUtc { get; private set; }
    public string? UncoveredClaimReviewStatus { get; private set; }
    public DateTimeOffset? UncoveredClaimReviewDueAtUtc { get; private set; }
    public string? UncoveredClaimReviewNotes { get; private set; }
    public int ConcurrencyVersion { get; private set; } = 1;

    public static Result<SecurityDepositCase> OpenLock(
        string caseReference,
        Guid violatorOwnerAccountId,
        Guid? harmedOwnerAccountId,
        Guid? loadId,
        string? loadCode,
        string currencyCode,
        string policySnapshotJson,
        decimal lockedAmount,
        string reason,
        string? evidenceRef,
        Guid createdByActorUserId,
        DateTimeOffset nowUtc)
    {
        if (violatorOwnerAccountId == Guid.Empty)
        {
            return Result<SecurityDepositCase>.Failure(
                new DomainError("Finance.SecurityDeposit.OwnerRequired", ErrorKind.Validation));
        }

        if (harmedOwnerAccountId.HasValue && harmedOwnerAccountId.Value == violatorOwnerAccountId)
        {
            return Result<SecurityDepositCase>.Failure(
                new DomainError("Finance.SecurityDeposit.SameCounterparty", ErrorKind.Validation));
        }

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<SecurityDepositCase>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (lockedAmount <= 0m)
        {
            return Result<SecurityDepositCase>.Failure(
                new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(reason) || reason.Trim().Length < 5)
        {
            return Result<SecurityDepositCase>.Failure(
                new DomainError("Finance.SecurityDeposit.ReasonRequired", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(policySnapshotJson))
        {
            return Result<SecurityDepositCase>.Failure(
                new DomainError("Finance.SecurityDeposit.SnapshotRequired", ErrorKind.Validation));
        }

        return Result<SecurityDepositCase>.Success(new SecurityDepositCase
        {
            CaseId = Guid.CreateVersion7(),
            CaseReference = caseReference.Trim(),
            ViolatorOwnerAccountId = violatorOwnerAccountId,
            HarmedOwnerAccountId = harmedOwnerAccountId,
            LoadId = loadId,
            LoadCode = string.IsNullOrWhiteSpace(loadCode) ? null : loadCode.Trim(),
            CurrencyCode = normalizedCurrency,
            PolicySnapshotJson = policySnapshotJson,
            LockedAmount = decimal.Round(lockedAmount, 4, MidpointRounding.ToEven),
            CompensationAmount = 0m,
            PenaltyAmount = 0m,
            ShortfallAmount = 0m,
            CaseStatus = "LockedForReview",
            Reason = reason.Trim(),
            EvidenceRef = string.IsNullOrWhiteSpace(evidenceRef) ? null : evidenceRef.Trim(),
            CreatedByActorUserId = createdByActorUserId,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
            ConcurrencyVersion = 1,
        });
    }

    public Result ProposeDecision(
        int expectedVersion,
        string decisionType,
        decimal compensationAmount,
        decimal penaltyAmount,
        Guid? harmedOwnerAccountId,
        string decisionReason,
        string? evidenceRef,
        Guid proposedByActorUserId,
        DateTimeOffset nowUtc)
    {
        if (ConcurrencyVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (CaseStatus != "LockedForReview")
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidCaseStatus", ErrorKind.Conflict));
        }

        var check = ValidateDecisionAmounts(decisionType, compensationAmount, penaltyAmount, harmedOwnerAccountId ?? HarmedOwnerAccountId, decisionReason);
        if (!check.IsSuccess) return check;

        if (harmedOwnerAccountId.HasValue)
        {
            if (harmedOwnerAccountId.Value == ViolatorOwnerAccountId)
            {
                return Result.Failure(new DomainError("Finance.SecurityDeposit.SameCounterparty", ErrorKind.Validation));
            }
            HarmedOwnerAccountId = harmedOwnerAccountId;
        }

        DecisionType = decisionType.Trim();
        CompensationAmount = decimal.Round(compensationAmount, 4, MidpointRounding.ToEven);
        PenaltyAmount = decimal.Round(penaltyAmount, 4, MidpointRounding.ToEven);
        DecisionReason = decisionReason.Trim();
        if (!string.IsNullOrWhiteSpace(evidenceRef)) EvidenceRef = evidenceRef.Trim();
        ProposedByActorUserId = proposedByActorUserId;
        ProposedAtUtc = nowUtc;
        CaseStatus = "PendingSuperAdminApproval";
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }

    public Result ReturnToReview(
        int expectedVersion,
        string reason,
        DateTimeOffset nowUtc)
    {
        if (ConcurrencyVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (CaseStatus != "PendingSuperAdminApproval")
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidCaseStatus", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(reason) || reason.Trim().Length < 5)
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.ReasonRequired", ErrorKind.Validation));
        }

        CaseStatus = "LockedForReview";
        DecisionType = null;
        CompensationAmount = 0m;
        PenaltyAmount = 0m;
        DecisionReason = reason.Trim();
        ProposedByActorUserId = null;
        ProposedAtUtc = null;
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }

    public Result MarkSettled(
        int expectedVersion,
        string decisionType,
        decimal requestedCompensation,
        decimal requestedPenalty,
        decimal actualShortfall,
        Guid? harmedOwnerAccountId,
        string decisionReason,
        string? evidenceRef,
        Guid resolvedByActorUserId,
        Guid? ledgerCommitId,
        DateTimeOffset? replenishDueAtUtc,
        bool triggerEdgeAlert,
        DateTimeOffset nowUtc,
        DateTimeOffset? uncoveredClaimReviewDueAtUtc = null)
    {
        if (ConcurrencyVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (CaseStatus is not ("LockedForReview" or "PendingSuperAdminApproval"))
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidCaseStatus", ErrorKind.Conflict));
        }

        var check = ValidateDecisionAmounts(decisionType, requestedCompensation, requestedPenalty, harmedOwnerAccountId ?? HarmedOwnerAccountId, decisionReason);
        if (!check.IsSuccess) return check;

        var normalizedShortfall = decimal.Round(Math.Max(0m, actualShortfall), 4, MidpointRounding.ToEven);
        if (normalizedShortfall > 0m && !uncoveredClaimReviewDueAtUtc.HasValue)
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidPolicyConfig", ErrorKind.Validation));
        }

        if (harmedOwnerAccountId.HasValue)
        {
            if (harmedOwnerAccountId.Value == ViolatorOwnerAccountId)
            {
                return Result.Failure(new DomainError("Finance.SecurityDeposit.SameCounterparty", ErrorKind.Validation));
            }
            HarmedOwnerAccountId = harmedOwnerAccountId;
        }

        DecisionType = decisionType.Trim();
        CompensationAmount = decimal.Round(requestedCompensation, 4, MidpointRounding.ToEven);
        PenaltyAmount = decimal.Round(requestedPenalty, 4, MidpointRounding.ToEven);
        ShortfallAmount = normalizedShortfall;
        DecisionReason = decisionReason.Trim();
        if (!string.IsNullOrWhiteSpace(evidenceRef)) EvidenceRef = evidenceRef.Trim();
        ResolvedByActorUserId = resolvedByActorUserId;
        ResolvedAtUtc = nowUtc;
        LedgerCommitId = ledgerCommitId;
        ReplenishDueAtUtc = replenishDueAtUtc;
        if (normalizedShortfall > 0m)
        {
            UncoveredClaimReviewStatus = "PendingReview";
            UncoveredClaimReviewDueAtUtc = uncoveredClaimReviewDueAtUtc;
        }
        else
        {
            UncoveredClaimReviewStatus = null;
            UncoveredClaimReviewDueAtUtc = null;
        }
        if (triggerEdgeAlert && !EdgeAlertSentAtUtc.HasValue)
        {
            EdgeAlertSentAtUtc = nowUtc;
        }
        CaseStatus = decisionType == "Release" ? "Released" : "Settled";
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }

    /// <summary>
    /// Resolves an administrative review on an uncovered historical claim without altering
    /// <see cref="ShortfallAmount"/>, <see cref="DecisionReason"/>, or original settlement audit fields.
    /// Does not execute any financial settlement or ledger entry.
    /// </summary>
    public Result ResolveUncoveredClaimReview(
        int expectedVersion,
        string targetStatus,
        string notes,
        Guid actorUserId,
        DateTimeOffset nowUtc)
    {
        if (ConcurrencyVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (ShortfallAmount <= 0m)
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.NoUncoveredClaim", ErrorKind.Unprocessable));
        }

        var normalizedStatus = targetStatus?.Trim() ?? string.Empty;
        if (normalizedStatus is not ("AcknowledgedExternal" or "Waived" or "Closed"))
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidReviewTransition", ErrorKind.Validation));
        }

        if (UncoveredClaimReviewStatus != "PendingReview")
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidReviewTransition", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(notes) || notes.Trim().Length < 5)
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.AuditReasonRequired", ErrorKind.Validation));
        }

        UncoveredClaimReviewStatus = normalizedStatus;
        UncoveredClaimReviewNotes = $"[{nowUtc:O} | {actorUserId}] {normalizedStatus}: {notes.Trim()}";
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }

    public Result Cancel(int expectedVersion, string reason, Guid actorUserId, DateTimeOffset nowUtc)
    {
        if (ConcurrencyVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (CaseStatus is not ("LockedForReview" or "PendingSuperAdminApproval"))
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidCaseStatus", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(reason) || reason.Trim().Length < 5)
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.ReasonRequired", ErrorKind.Validation));
        }

        CaseStatus = "Cancelled";
        DecisionReason = reason.Trim();
        ResolvedByActorUserId = actorUserId;
        ResolvedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }

    internal static Result ValidateDecisionAmounts(
        string? decisionType,
        decimal compensationAmount,
        decimal penaltyAmount,
        Guid? harmedOwnerAccountId,
        string? decisionReason)
    {
        var type = decisionType?.Trim() ?? string.Empty;
        if (!AllowedDecisionTypes.Contains(type))
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidDecisionType", ErrorKind.Validation));
        }

        if (compensationAmount < 0m || penaltyAmount < 0m)
        {
            return Result.Failure(new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        if (type == "Release" && (compensationAmount != 0m || penaltyAmount != 0m))
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidDecisionAmounts", ErrorKind.Validation));
        }

        if (type == "CompensateCounterparty" && (compensationAmount <= 0m || penaltyAmount != 0m || !harmedOwnerAccountId.HasValue))
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidDecisionAmounts", ErrorKind.Validation));
        }

        if (type == "PlatformPenalty" && (penaltyAmount <= 0m || compensationAmount != 0m))
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidDecisionAmounts", ErrorKind.Validation));
        }

        if (type == "Split" && (compensationAmount <= 0m || penaltyAmount <= 0m || !harmedOwnerAccountId.HasValue))
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidDecisionAmounts", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(decisionReason) || decisionReason.Trim().Length < 5)
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.ReasonRequired", ErrorKind.Validation));
        }

        return Result.Success();
    }
}
