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
    public DateTimeOffset? OriginalBiddingDeadlineUtc { get; private set; }
    public DateTimeOffset? BiddingDeadlineUtc { get; private set; }
    public int BiddingExtensionCount { get; private set; }

    public DateTimeOffset PublishedAtUtc { get; private set; }
    public DateTimeOffset? ClosedAtUtc { get; private set; }
    public string? IdempotencyKey { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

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
}
