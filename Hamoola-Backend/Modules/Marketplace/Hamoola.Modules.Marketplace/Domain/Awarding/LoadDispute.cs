using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Marketplace.Domain.Awarding;

/// <summary>
/// Unified load dispute aggregate mapped to <c>marketplace.load_disputes</c>.
/// Admin investigates and recommends; SuperAdmin exclusively resolves with financial disposition and no self-decision.
/// </summary>
public sealed class LoadDispute
{
    public static readonly HashSet<string> AllowedCategories = new(StringComparer.Ordinal)
    {
        "AwardValidity",
        "ExecutionException",
        "DeliveryProof",
        "FinancialClaim",
    };

    public static readonly HashSet<string> AllowedOutcomes = new(StringComparer.Ordinal)
    {
        "NoFinancialImpact",
        "FullRefundToOwner",
        "FullReleaseToProvider",
        "SplitSettlement",
    };

    private LoadDispute() { }

    public Guid DisputeId { get; private set; }
    public string DisputeCode { get; private set; } = null!;
    public Guid LoadId { get; private set; }
    public Guid AwardId { get; private set; }
    public Guid EscrowOperationId { get; private set; }
    public string DisputeCategory { get; private set; } = null!;
    public string DisputeStatus { get; private set; } = "OpenPendingAdminReview";

    public Guid RaisedByAccountId { get; private set; }
    public Guid RaisedByActorUserId { get; private set; }
    public string RaisedByRole { get; private set; } = null!;
    public Guid? AgainstAccountId { get; private set; }
    public string ClaimSummary { get; private set; } = null!;
    public string EvidenceSnapshotJson { get; private set; } = "{}";

    public Guid? InvestigatedByAdminUserId { get; private set; }
    public string? AdminInvestigationNotes { get; private set; }
    public string? RecommendedOutcome { get; private set; }
    public decimal? RecommendedOwnerAmount { get; private set; }
    public decimal? RecommendedProviderAmount { get; private set; }
    public DateTimeOffset? RecommendedAtUtc { get; private set; }

    public Guid? ResolvedBySuperAdminUserId { get; private set; }
    public string? FinalOutcome { get; private set; }
    public decimal? FinalOwnerRefundAmount { get; private set; }
    public decimal? FinalProviderReleaseAmount { get; private set; }
    public string ResolutionCurrency { get; private set; } = null!;
    public string? ResolutionNotes { get; private set; }
    public DateTimeOffset? ResolvedAtUtc { get; private set; }
    public Guid? EscrowDispositionOperationId { get; private set; }

    public int ConcurrencyVersion { get; private set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Result<LoadDispute> Open(
        Guid loadId,
        Guid awardId,
        Guid escrowOperationId,
        string disputeCategory,
        Guid raisedByAccountId,
        Guid raisedByActorUserId,
        string raisedByRole,
        Guid? againstAccountId,
        string claimSummary,
        string? evidenceSnapshotJson,
        string resolutionCurrency,
        DateTimeOffset nowUtc)
    {
        var category = disputeCategory.Trim();
        if (!AllowedCategories.Contains(category))
        {
            return Result<LoadDispute>.Failure(new DomainError("Marketplace.Disputes.InvalidCategory", ErrorKind.Validation));
        }

        var role = raisedByRole.Trim();
        if (role is not ("LoadOwner" or "WinningProvider" or "Admin" or "SuperAdmin"))
        {
            return Result<LoadDispute>.Failure(new DomainError("Marketplace.Disputes.InvalidRole", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(claimSummary))
        {
            return Result<LoadDispute>.Failure(new DomainError("Marketplace.Disputes.ClaimSummaryRequired", ErrorKind.Validation));
        }

        var id = Guid.CreateVersion7();
        return Result<LoadDispute>.Success(new LoadDispute
        {
            DisputeId = id,
            DisputeCode = $"DSP-{nowUtc:yy}-{id.ToString("N")[..6].ToUpperInvariant()}",
            LoadId = loadId,
            AwardId = awardId,
            EscrowOperationId = escrowOperationId,
            DisputeCategory = category,
            DisputeStatus = "OpenPendingAdminReview",
            RaisedByAccountId = raisedByAccountId,
            RaisedByActorUserId = raisedByActorUserId,
            RaisedByRole = role,
            AgainstAccountId = againstAccountId,
            ClaimSummary = claimSummary.Trim(),
            EvidenceSnapshotJson = string.IsNullOrWhiteSpace(evidenceSnapshotJson) ? "{}" : evidenceSnapshotJson,
            ResolutionCurrency = resolutionCurrency.Trim().ToUpperInvariant(),
            ConcurrencyVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public Result SubmitAdminRecommendation(
        int expectedVersion,
        Guid adminUserId,
        string investigationNotes,
        string recommendedOutcome,
        decimal? recommendedOwnerAmount,
        decimal? recommendedProviderAmount,
        DateTimeOffset nowUtc)
    {
        if (ConcurrencyVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (DisputeStatus is not ("OpenPendingAdminReview" or "UnderInvestigation" or "RecommendedForSuperAdmin"))
        {
            return Result.Failure(new DomainError("Marketplace.Disputes.AlreadyClosed", ErrorKind.Conflict));
        }

        var outcome = recommendedOutcome.Trim();
        if (!AllowedOutcomes.Contains(outcome))
        {
            return Result.Failure(new DomainError("Marketplace.Disputes.InvalidOutcome", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(investigationNotes))
        {
            return Result.Failure(new DomainError("Marketplace.Disputes.InvestigationNotesRequired", ErrorKind.Validation));
        }

        InvestigatedByAdminUserId = adminUserId;
        AdminInvestigationNotes = investigationNotes.Trim();
        RecommendedOutcome = outcome;
        RecommendedOwnerAmount = recommendedOwnerAmount.HasValue ? decimal.Round(recommendedOwnerAmount.Value, 2, MidpointRounding.AwayFromZero) : null;
        RecommendedProviderAmount = recommendedProviderAmount.HasValue ? decimal.Round(recommendedProviderAmount.Value, 2, MidpointRounding.AwayFromZero) : null;
        RecommendedAtUtc = nowUtc;
        DisputeStatus = "RecommendedForSuperAdmin";
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result ResolveBySuperAdmin(
        int expectedVersion,
        Guid superAdminUserId,
        bool rejectDispute,
        string finalOutcome,
        decimal? finalOwnerRefundAmount,
        decimal? finalProviderReleaseAmount,
        string resolutionNotes,
        Guid? escrowDispositionOperationId,
        DateTimeOffset nowUtc)
    {
        if (ConcurrencyVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (superAdminUserId == RaisedByActorUserId)
        {
            return Result.Failure(new DomainError("Marketplace.Disputes.SelfDecisionForbidden", ErrorKind.Forbidden));
        }

        if (DisputeStatus is "ResolvedWithSettlement" or "RejectedClosed")
        {
            return Result.Failure(new DomainError("Marketplace.Disputes.AlreadyClosed", ErrorKind.Conflict));
        }

        var outcome = finalOutcome.Trim();
        if (!AllowedOutcomes.Contains(outcome))
        {
            return Result.Failure(new DomainError("Marketplace.Disputes.InvalidOutcome", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(resolutionNotes))
        {
            return Result.Failure(new DomainError("Marketplace.Disputes.ResolutionNotesRequired", ErrorKind.Validation));
        }

        ResolvedBySuperAdminUserId = superAdminUserId;
        FinalOutcome = outcome;
        FinalOwnerRefundAmount = finalOwnerRefundAmount.HasValue ? decimal.Round(finalOwnerRefundAmount.Value, 2, MidpointRounding.AwayFromZero) : null;
        FinalProviderReleaseAmount = finalProviderReleaseAmount.HasValue ? decimal.Round(finalProviderReleaseAmount.Value, 2, MidpointRounding.AwayFromZero) : null;
        ResolutionNotes = resolutionNotes.Trim();
        ResolvedAtUtc = nowUtc;
        EscrowDispositionOperationId = escrowDispositionOperationId;
        DisputeStatus = rejectDispute ? "RejectedClosed" : "ResolvedWithSettlement";
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }
}
