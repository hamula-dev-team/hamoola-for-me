using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Marketplace.Domain.Awarding;

/// <summary>
/// Post-award reversal request aggregate mapped to <c>marketplace.load_reversal_requests</c>.
/// Enforces counterparty response window, Admin triage, and exclusive SuperAdmin financial decision with no self-review.
/// </summary>
public sealed class LoadReversalRequest
{
    public static readonly HashSet<string> ActiveStatuses = new(StringComparer.Ordinal)
    {
        "PendingCounterpartyResponse",
        "MutuallyAgreedPendingAdmin",
        "EscalatedToAdminOnTimeout",
        "DisputedToAdmin",
    };

    private LoadReversalRequest() { }

    public Guid ReversalRequestId { get; private set; }
    public Guid AwardId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid RequestedByAccountId { get; private set; }
    public Guid RequestedByActorUserId { get; private set; }
    public string RequestedByRole { get; private set; } = null!;
    public Guid CounterpartyAccountId { get; private set; }
    public string AwardStatusAtRequest { get; private set; } = "ActiveEscrowFunded";

    public string ReasonCode { get; private set; } = null!;
    public string ReasonDetails { get; private set; } = null!;
    public string RequestStatus { get; private set; } = "PendingCounterpartyResponse";

    public int ResponseWindowMinutesSnapshot { get; private set; }
    public DateTimeOffset ResponseDeadlineUtc { get; private set; }
    public int SettingsVersionSnapshot { get; private set; } = 1;
    public decimal SuggestedCompensationRateSnapshot { get; private set; }
    public bool IsWithinFreeReversalWindow { get; private set; }
    public DateTimeOffset? CounterpartyRespondedAtUtc { get; private set; }
    public Guid? CounterpartyRespondedByActorUserId { get; private set; }
    public string? CounterpartyResponseNotes { get; private set; }
    public DateTimeOffset? EscalatedAtUtc { get; private set; }
    public DateTimeOffset? DisputedAtUtc { get; private set; }
    public Guid? DisputedByActorUserId { get; private set; }
    public string? DisputeReason { get; private set; }

    public Guid? TriagedByAdminUserId { get; private set; }
    public DateTimeOffset? TriagedAtUtc { get; private set; }
    public string? AdminTriageNotes { get; private set; }
    public DateTimeOffset? AdminReviewedAtUtc { get; private set; }
    public Guid? ReviewedBySuperAdminUserId { get; private set; }
    public string? AdminDecisionNotes { get; private set; }
    public string? FinancialDecisionType { get; private set; }
    public decimal? CompensationAmount { get; private set; }
    public decimal? CancellationFeeAmount { get; private set; }
    public string? DecisionCurrency { get; private set; }
    public string? PostReversalLoadOutcome { get; private set; }
    public Guid? EscrowDispositionOperationId { get; private set; }

    public int RequestVersion { get; private set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Result<LoadReversalRequest> Submit(
        Guid awardId,
        Guid loadId,
        Guid requestedByAccountId,
        Guid requestedByActorUserId,
        string requestedByRole,
        Guid counterpartyAccountId,
        string reasonCode,
        string reasonDetails,
        int responseWindowMinutes,
        int settingsVersionSnapshot,
        decimal suggestedCompensationRate,
        bool isWithinFreeReversalWindow,
        DateTimeOffset nowUtc)
    {
        var role = requestedByRole.Trim();
        if (role is not ("LoadOwner" or "WinningProvider"))
        {
            return Result<LoadReversalRequest>.Failure(new DomainError("Marketplace.Reversals.InvalidRequesterRole", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(reasonCode) || string.IsNullOrWhiteSpace(reasonDetails))
        {
            return Result<LoadReversalRequest>.Failure(new DomainError("Marketplace.Reversals.ReasonRequired", ErrorKind.Validation));
        }

        var window = Math.Max(1, responseWindowMinutes);
        return Result<LoadReversalRequest>.Success(new LoadReversalRequest
        {
            ReversalRequestId = Guid.CreateVersion7(),
            AwardId = awardId,
            LoadId = loadId,
            RequestedByAccountId = requestedByAccountId,
            RequestedByActorUserId = requestedByActorUserId,
            RequestedByRole = role,
            CounterpartyAccountId = counterpartyAccountId,
            AwardStatusAtRequest = "ActiveEscrowFunded",
            ReasonCode = reasonCode.Trim(),
            ReasonDetails = reasonDetails.Trim(),
            RequestStatus = "PendingCounterpartyResponse",
            ResponseWindowMinutesSnapshot = window,
            ResponseDeadlineUtc = nowUtc.AddMinutes(window),
            SettingsVersionSnapshot = Math.Max(1, settingsVersionSnapshot),
            SuggestedCompensationRateSnapshot = decimal.Round(suggestedCompensationRate, 4, MidpointRounding.AwayFromZero),
            IsWithinFreeReversalWindow = isWithinFreeReversalWindow,
            RequestVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public Result RespondByCounterparty(
        int expectedVersion,
        Guid actorUserId,
        bool approve,
        string? notes,
        DateTimeOffset nowUtc)
    {
        if (RequestVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (RequestStatus != "PendingCounterpartyResponse")
        {
            return Result.Failure(new DomainError("Marketplace.Reversals.NotAwaitingCounterparty", ErrorKind.Conflict));
        }

        CounterpartyRespondedAtUtc = nowUtc;
        CounterpartyRespondedByActorUserId = actorUserId;
        CounterpartyResponseNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        RequestStatus = approve ? "MutuallyAgreedPendingAdmin" : "DisputedToAdmin";
        if (!approve)
        {
            DisputedAtUtc = nowUtc;
            DisputedByActorUserId = actorUserId;
            DisputeReason = CounterpartyResponseNotes ?? "COUNTERPARTY_REJECTED";
        }

        RequestVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public bool EscalateIfTimedOut(DateTimeOffset nowUtc)
    {
        if (RequestStatus != "PendingCounterpartyResponse" || ResponseDeadlineUtc > nowUtc)
        {
            return false;
        }

        RequestStatus = "EscalatedToAdminOnTimeout";
        EscalatedAtUtc = nowUtc;
        RequestVersion++;
        UpdatedAtUtc = nowUtc;
        return true;
    }

    public Result RecordAdminTriage(int expectedVersion, Guid adminUserId, string notes, DateTimeOffset nowUtc)
    {
        if (RequestVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (RequestStatus is not ("MutuallyAgreedPendingAdmin" or "EscalatedToAdminOnTimeout" or "DisputedToAdmin"))
        {
            return Result.Failure(new DomainError("Marketplace.Reversals.NotInAdminQueue", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(notes))
        {
            return Result.Failure(new DomainError("Marketplace.Reversals.TriageNotesRequired", ErrorKind.Validation));
        }

        TriagedByAdminUserId = adminUserId;
        TriagedAtUtc = nowUtc;
        AdminTriageNotes = notes.Trim();
        RequestVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result DecideBySuperAdmin(
        int expectedVersion,
        Guid superAdminUserId,
        bool approveCancellation,
        string decisionNotes,
        string? financialDecisionType,
        decimal? compensationAmount,
        decimal? cancellationFeeAmount,
        string? decisionCurrency,
        string? postReversalLoadOutcome,
        Guid? escrowDispositionOperationId,
        DateTimeOffset nowUtc)
    {
        if (RequestVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (superAdminUserId == RequestedByActorUserId)
        {
            return Result.Failure(new DomainError("Marketplace.Reversals.SelfReviewForbidden", ErrorKind.Forbidden));
        }

        if (RequestStatus is not ("MutuallyAgreedPendingAdmin" or "EscalatedToAdminOnTimeout" or "DisputedToAdmin"))
        {
            return Result.Failure(new DomainError("Marketplace.Reversals.NotInAdminQueue", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(decisionNotes))
        {
            return Result.Failure(new DomainError("Marketplace.Reversals.DecisionNotesRequired", ErrorKind.Validation));
        }

        if (approveCancellation)
        {
            if (string.IsNullOrWhiteSpace(financialDecisionType) || string.IsNullOrWhiteSpace(postReversalLoadOutcome))
            {
                return Result.Failure(new DomainError("Marketplace.Reversals.FinancialAndOutcomeRequired", ErrorKind.Validation));
            }

            RequestStatus = "ApprovedCancelledBySuperAdmin";
            FinancialDecisionType = financialDecisionType.Trim();
            CompensationAmount = compensationAmount.HasValue ? decimal.Round(compensationAmount.Value, 2, MidpointRounding.AwayFromZero) : null;
            CancellationFeeAmount = cancellationFeeAmount.HasValue ? decimal.Round(cancellationFeeAmount.Value, 2, MidpointRounding.AwayFromZero) : null;
            DecisionCurrency = string.IsNullOrWhiteSpace(decisionCurrency) ? null : decisionCurrency.Trim().ToUpperInvariant();
            PostReversalLoadOutcome = postReversalLoadOutcome.Trim();
            EscrowDispositionOperationId = escrowDispositionOperationId;
        }
        else
        {
            RequestStatus = "RejectedBySuperAdmin";
        }

        ReviewedBySuperAdminUserId = superAdminUserId;
        AdminReviewedAtUtc = nowUtc;
        AdminDecisionNotes = decisionNotes.Trim();
        RequestVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }
}
