using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Marketplace.Domain.Publishing;

/// <summary>Marketplace load publishing lifecycle aggregate mapped to <c>marketplace.load_publishing_cycles</c>.</summary>
public sealed class LoadPublishingCycle
{
    private LoadPublishingCycle() { }

    public Guid PublishingCycleId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid OwnerAccountId { get; private set; }
    public Guid PublishedByActorUserId { get; private set; }
    public int CycleNumber { get; private set; }
    public int CycleVersion { get; private set; } = 1;
    public string CycleStatus { get; private set; } = "Published";

    public string PricingMode { get; private set; } = "OpenBidding";
    public string Audience { get; private set; } = "AllProviders";
    public string DistributionScope { get; private set; } = "OpenMarketplaceOnly";
    public string CurrentDistributionPhase { get; private set; } = "OpenMarketplace";
    public int SettingsVersionSnapshot { get; private set; } = 1;
    public decimal OwnerCommissionRateSnapshot { get; private set; }
    public decimal ProviderCommissionRateSnapshot { get; private set; }
    public Guid? PreHoldOperationId { get; private set; }

    public Guid? NetworkOwnerAccountId { get; private set; }
    public int? NetworkPhaseDurationMinutes { get; private set; }
    public DateTimeOffset? NetworkPhaseDeadlineUtc { get; private set; }
    public DateTimeOffset? TransitionedToOpenMarketAtUtc { get; private set; }
    public DateTimeOffset? OriginalBiddingDeadlineUtc { get; private set; }
    public DateTimeOffset? BiddingDeadlineUtc { get; private set; }
    public int BiddingExtensionCount { get; private set; }

    public DateTimeOffset PublishedAtUtc { get; private set; }
    public DateTimeOffset? SuspendedAtUtc { get; private set; }
    public Guid? SuspendedByActorUserId { get; private set; }
    public string? SuspensionReasonCode { get; private set; }
    public string? SuspensionNotes { get; private set; }
    public DateTimeOffset? ResumedAtUtc { get; private set; }
    public Guid? ResumedByActorUserId { get; private set; }
    public string? ResumeNotes { get; private set; }
    public DateTimeOffset? ClosedAtUtc { get; private set; }
    public Guid? ClosedByActorUserId { get; private set; }
    public string? ClosedByActorRole { get; private set; }
    public string? CloseReasonCode { get; private set; }
    public string? CloseNotes { get; private set; }
    public string? IdempotencyKey { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public Result Suspend(
        int expectedCycleVersion,
        Guid actorUserId,
        string reasonCode,
        string? notes,
        DateTimeOffset nowUtc)
    {
        if (CycleVersion != expectedCycleVersion)
        {
            return Result.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (CycleStatus is not ("Published" or "Suspended"))
        {
            return Result.Failure(
                new DomainError("Marketplace.Cycles.NotActive", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(reasonCode))
        {
            return Result.Failure(
                new DomainError("Marketplace.Holds.ReasonRequired", ErrorKind.Validation));
        }

        if (CycleStatus == "Published")
        {
            CycleStatus = "Suspended";
            SuspendedAtUtc = nowUtc;
            SuspendedByActorUserId = actorUserId;
            SuspensionReasonCode = reasonCode.Trim();
            SuspensionNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
            CycleVersion++;
            UpdatedAtUtc = nowUtc;
        }

        return Result.Success();
    }

    public Result Resume(
        int expectedCycleVersion,
        Guid actorUserId,
        string? notes,
        DateTimeOffset nowUtc)
    {
        if (CycleVersion != expectedCycleVersion)
        {
            return Result.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (CycleStatus != "Suspended")
        {
            return Result.Failure(
                new DomainError("Marketplace.Cycles.NotSuspended", ErrorKind.Conflict));
        }

        CycleStatus = "Published";
        ResumedAtUtc = nowUtc;
        ResumedByActorUserId = actorUserId;
        ResumeNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        CycleVersion++;
        UpdatedAtUtc = nowUtc;

        return Result.Success();
    }

    public Result CloseByAdmin(
        int expectedCycleVersion,
        Guid actorUserId,
        string actorRole,
        string reasonCode,
        string? notes,
        DateTimeOffset nowUtc)
    {
        if (CycleVersion != expectedCycleVersion)
        {
            return Result.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (CycleStatus is not ("Published" or "Suspended"))
        {
            return Result.Failure(
                new DomainError("Marketplace.Cycles.NotActive", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(reasonCode))
        {
            return Result.Failure(
                new DomainError("Marketplace.Cycles.CloseReasonRequired", ErrorKind.Validation));
        }

        CycleStatus = "ClosedByAdmin";
        ClosedAtUtc = nowUtc;
        ClosedByActorUserId = actorUserId;
        ClosedByActorRole = actorRole.Trim();
        CloseReasonCode = reasonCode.Trim();
        CloseNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        CycleVersion++;
        UpdatedAtUtc = nowUtc;

        return Result.Success();
    }

    public Result CloseByOwner(
        int expectedCycleVersion,
        Guid actorUserId,
        string? notes,
        DateTimeOffset nowUtc)
    {
        if (CycleVersion != expectedCycleVersion)
        {
            return Result.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (PricingMode != "OpenBidding")
        {
            return Result.Failure(
                new DomainError("Marketplace.Cycles.CloseBiddingOpenBiddingOnly", ErrorKind.Unprocessable));
        }

        if (CycleStatus == "Suspended")
        {
            return Result.Failure(
                new DomainError("Marketplace.Cycles.SuspendedMustLiftHoldFirst", ErrorKind.Conflict));
        }

        if (CycleStatus != "Published")
        {
            return Result.Failure(
                new DomainError("Marketplace.Cycles.NotActive", ErrorKind.Conflict));
        }

        CycleStatus = "BiddingClosed";
        ClosedAtUtc = nowUtc;
        ClosedByActorUserId = actorUserId;
        ClosedByActorRole = "ShipperOwner";
        CloseReasonCode = "CLOSED_BY_OWNER";
        CloseNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        CycleVersion++;
        UpdatedAtUtc = nowUtc;

        return Result.Success();
    }

    public bool TryExtendDeadlineAntiSniping(
        int thresholdMinutes,
        int extendMinutes,
        int maxExtensions,
        DateTimeOffset nowUtc)
    {
        if (CycleStatus != "Published"
            || PricingMode != "OpenBidding"
            || !BiddingDeadlineUtc.HasValue
            || thresholdMinutes <= 0
            || extendMinutes <= 0
            || maxExtensions <= 0
            || BiddingExtensionCount >= maxExtensions)
        {
            return false;
        }

        var remaining = BiddingDeadlineUtc.Value - nowUtc;
        if (remaining <= TimeSpan.Zero || remaining > TimeSpan.FromMinutes(thresholdMinutes))
        {
            return false;
        }

        BiddingDeadlineUtc = BiddingDeadlineUtc.Value.AddMinutes(extendMinutes);
        BiddingExtensionCount++;
        CycleVersion++;
        UpdatedAtUtc = nowUtc;
        return true;
    }

    public bool ExpireIfPastDeadline(DateTimeOffset nowUtc)
    {
        if (CycleStatus != "Published"
            || PricingMode != "OpenBidding"
            || !BiddingDeadlineUtc.HasValue
            || BiddingDeadlineUtc.Value > nowUtc)
        {
            return false;
        }

        CycleStatus = "BiddingExpired";
        ClosedAtUtc = nowUtc;
        CloseReasonCode = "BIDDING_DEADLINE_EXPIRED";
        CycleVersion++;
        UpdatedAtUtc = nowUtc;
        return true;
    }

    /// <summary>
    /// Compensates an uncommitted cross-module publish when <c>TransportRequests</c> fails to persist
    /// its matching transition to <c>Published</c>. Uses existing <c>ClosedByMaterialEdit</c> stage
    /// to avoid schema changes while clearly tagging <c>SystemRollback</c> in audit columns.
    /// </summary>
    public Result AbortUncommittedPublish(
        Guid actorUserId,
        string reasonCode,
        string? notes,
        DateTimeOffset nowUtc)
    {
        if (CycleStatus != "Published")
        {
            return Result.Success();
        }

        CycleStatus = "ClosedByMaterialEdit";
        ClosedAtUtc = nowUtc;
        ClosedByActorUserId = actorUserId;
        ClosedByActorRole = "SystemRollback";
        CloseReasonCode = string.IsNullOrWhiteSpace(reasonCode) ? "PUBLISH_PERSISTENCE_ROLLBACK" : reasonCode.Trim();
        CloseNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        CycleVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result MarkAwarded(
        int expectedCycleVersion,
        DateTimeOffset nowUtc)
    {
        if (CycleVersion != expectedCycleVersion)
        {
            return Result.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (CycleStatus is not ("Published" or "BiddingClosed"))
        {
            return Result.Failure(
                new DomainError("Marketplace.Cycles.NotEligibleForAward", ErrorKind.Conflict));
        }

        CycleStatus = "Awarded";
        ClosedAtUtc ??= nowUtc;
        CycleVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public bool TryTransitionPhaseToOpenMarketIfDue(DateTimeOffset nowUtc)
    {
        if (CycleStatus != "Published"
            || DistributionScope != "NetworkThenMarketplace"
            || CurrentDistributionPhase != "PrivateNetwork"
            || !NetworkPhaseDeadlineUtc.HasValue
            || NetworkPhaseDeadlineUtc.Value > nowUtc)
        {
            return false;
        }

        CurrentDistributionPhase = "OpenMarketplace";
        TransitionedToOpenMarketAtUtc = nowUtc;
        CycleVersion++;
        UpdatedAtUtc = nowUtc;
        return true;
    }

    public static LoadPublishingCycle CreateOpenMarket(
        Guid loadId,
        Guid ownerAccountId,
        Guid publishedByActorUserId,
        int cycleNumber,
        string pricingMode,
        string audience,
        string distributionScope,
        DateTimeOffset? biddingDeadlineUtc,
        Guid? preHoldOperationId,
        string? idempotencyKey,
        DateTimeOffset nowUtc,
        int settingsVersionSnapshot = 1,
        decimal ownerCommissionRateSnapshot = 0m,
        decimal providerCommissionRateSnapshot = 0m,
        int defaultNetworkPhaseMinutes = 60)
    {
        var isPrivateNetwork = distributionScope != "OpenMarketplaceOnly";
        var phaseMinutes = Math.Max(1, defaultNetworkPhaseMinutes);

        return new LoadPublishingCycle
        {
            PublishingCycleId = Guid.CreateVersion7(),
            LoadId = loadId,
            OwnerAccountId = ownerAccountId,
            PublishedByActorUserId = publishedByActorUserId,
            CycleNumber = cycleNumber,
            CycleVersion = 1,
            CycleStatus = "Published",
            PricingMode = pricingMode.Trim(),
            Audience = audience.Trim(),
            DistributionScope = distributionScope.Trim(),
            CurrentDistributionPhase = isPrivateNetwork ? "PrivateNetwork" : "OpenMarketplace",
            SettingsVersionSnapshot = settingsVersionSnapshot,
            OwnerCommissionRateSnapshot = decimal.Round(ownerCommissionRateSnapshot, 4, MidpointRounding.AwayFromZero),
            ProviderCommissionRateSnapshot = decimal.Round(providerCommissionRateSnapshot, 4, MidpointRounding.AwayFromZero),
            PreHoldOperationId = pricingMode == "FixedPriceInstantBook" ? preHoldOperationId : null,
            NetworkOwnerAccountId = isPrivateNetwork ? ownerAccountId : null,
            NetworkPhaseDurationMinutes = distributionScope == "NetworkThenMarketplace" ? phaseMinutes : null,
            NetworkPhaseDeadlineUtc = distributionScope == "NetworkThenMarketplace" ? nowUtc.AddMinutes(phaseMinutes) : null,
            OriginalBiddingDeadlineUtc = pricingMode == "OpenBidding" ? biddingDeadlineUtc : null,
            BiddingDeadlineUtc = pricingMode == "OpenBidding" ? biddingDeadlineUtc : null,
            BiddingExtensionCount = 0,
            PublishedAtUtc = nowUtc,
            IdempotencyKey = string.IsNullOrWhiteSpace(idempotencyKey) ? null : idempotencyKey.Trim(),
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    internal void AttachPreHold(Guid preHoldOperationId)
    {
        if (PricingMode == "FixedPriceInstantBook")
        {
            PreHoldOperationId = preHoldOperationId;
        }
    }
}
