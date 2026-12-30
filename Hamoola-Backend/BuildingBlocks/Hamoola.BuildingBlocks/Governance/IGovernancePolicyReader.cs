namespace Hamoola.BuildingBlocks.Governance;

/// <summary>
/// Read-only cross-module contract exposing active Administration governance policies
/// and current <c>SystemSettings</c> snapshot to <c>TransportRequests</c> and <c>Marketplace</c>.
/// </summary>
public interface IGovernancePolicyReader
{
    Task<GovernancePublishingContextDto> GetPublishingContextAsync(CancellationToken ct = default);
}

public sealed record GovernancePublishingContextDto(
    GovernanceSystemSettingsDto SystemSettings,
    IReadOnlyList<GovernanceMatrixPolicyDto> AudiencePolicies,
    IReadOnlyList<GovernanceMatrixPolicyDto> DistributionPolicies,
    IReadOnlyList<GovernanceMatrixPolicyDto> PricingModePolicies,
    IReadOnlyList<GovernanceActorPolicyDto> ActorPolicies);

public sealed record GovernanceMatrixPolicyDto(
    string Code,
    bool AllowedForIndividualShipper,
    bool IsDefaultForIndividualShipper,
    bool AllowedForCommercialShipper,
    bool IsDefaultForCommercialShipper,
    bool AllowedForOutboundPartner,
    bool IsDefaultForOutboundPartner,
    bool IsActive);

public static class MaxPendingBidsModes
{
    public const string InheritDefault = "InheritDefault";
    public const string CustomLimit = "CustomLimit";
    public const string Unlimited = "Unlimited";

    public static bool IsValid(string? mode) =>
        mode is InheritDefault or CustomLimit or Unlimited;

    /// <summary>
    /// Resolves the effective simultaneous pending-bid cap.
    /// Returns <c>null</c> only for explicit <see cref="Unlimited"/> mode.
    /// </summary>
    public static int? ResolveEffectiveLimit(string? mode, int? overrideLimit, int roleDefaultLimit)
        => mode switch
        {
            Unlimited => null,
            CustomLimit when overrideLimit is >= 1 => overrideLimit.Value,
            CustomLimit => Math.Max(1, roleDefaultLimit),
            _ => Math.Max(1, roleDefaultLimit),
        };
}

public sealed record GovernanceActorPolicyDto(
    string ActorRoleCode,
    decimal OwnerCommissionRate,
    decimal ProviderCommissionRate,
    bool CanCreateAndPublishLoads,
    bool CanUsePrivateNetwork,
    bool CanPlaceBids,
    bool CanInstantBook,
    int? MaxPublishedLoadsOverride,
    int? MaxPendingBidsOverride,
    bool IsActive,
    bool CanRequestReversal = true,
    bool CanTopupWallet = true,
    bool CanWithdrawPayout = true,
    string MaxPendingBidsMode = MaxPendingBidsModes.InheritDefault);

public sealed record GovernanceSystemSettingsDto(
    int SettingsVersion,
    int MinPickupLeadMinutes,
    int DefaultIndividualPickupWindowMinutes,
    int MaxPickupAdvanceDays,
    int PrePickupCutoffMinutes,
    int MaxActiveDraftsPerOwner,
    int MaxActivePublishedLoadsPerOwner,
    int MaxStopsPerLoad,
    bool AllowMultistopForIndividual,
    int MaxItemsPerLoad,
    int MaxCargoPhotosPerLoad,
    int MaxSupportingDocsPerLoad,
    int MaxCargoPhotoSizeMb,
    int MaxSupportingDocSizeMb,
    int MinNetworkPhaseMinutes,
    int MaxNetworkPhaseMinutes,
    int DefaultNetworkPhaseMinutes,
    int MinBiddingWindowMinutes,
    int MaxBiddingWindowMinutes,
    int MaxPublishingCyclesPerLoad,
    bool RequirePreHoldOnInstantBookPublish,
    bool AllowOpenBiddingWithZeroBalance,
    int MaxBidRevisionsPerBid = 5,
    int BidWithdrawCutoffMinutes = 0,
    int MaxPendingBidsPerIndependentDriver = 5,
    int BiddingAntiSnipingThresholdMinutes = 0,
    int BiddingAntiSnipingExtendMinutes = 0,
    int BiddingAntiSnipingMaxExtensions = 0,
    int MaxPendingBidsPerTransportPartner = 50,
    int MaxBulkLoadsPerBatch = 30,
    int NoShowGraceMinutes = 60,
    int SettlementAutoConfirmHours = 24,
    int DisputeClaimWindowHours = 72);
