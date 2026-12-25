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
    bool CanWithdrawPayout = true);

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
    int BiddingAntiSnipingMaxExtensions = 0);
