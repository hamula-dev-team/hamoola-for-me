using Hamoola.BuildingBlocks.Execution;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.BuildingBlocks.Marketplace;

/// <summary>
/// Cross-module contract allowing <c>TransportRequests</c> (Shipper/Owner endpoints) to query
/// masked marketplace competition overviews, close bidding manually, and republish new cycles
/// without direct module coupling.
/// </summary>
public interface IMarketplaceCycleManagementGateway
{
    Task<Result<OwnerMarketplaceOverviewDto>> GetOwnerMarketplaceOverviewAsync(
        Guid loadId,
        CancellationToken ct = default);

    Task<Result<OwnerCycleStatusResult>> CloseBiddingByOwnerAsync(
        Guid loadId,
        Guid actorUserId,
        int expectedCycleVersion,
        string? reasonNotes,
        CancellationToken ct = default);

    Task<Result<PublishLoadCycleResult>> RepublishCycleAsync(
        PublishLoadCycleCommand command,
        int maxPublishingCyclesPerLoad,
        CancellationToken ct = default);

    /// <summary>
    /// Rolls back a freshly created <c>Published</c> cycle when the caller (<c>TransportRequests</c>)
    /// fails to persist its own load state transition in the immediately following transaction.
    /// </summary>
    Task<Result> AbortOrphanedPublishCycleAsync(
        Guid publishingCycleId,
        Guid actorUserId,
        string reasonCode,
        string reasonNotes,
        CancellationToken ct = default);
}

public sealed record OwnerPublishingCycleSummaryDto(
    Guid PublishingCycleId,
    int CycleNumber,
    int CycleVersion,
    string CycleStatus,
    string PricingMode,
    string Audience,
    string DistributionScope,
    string CurrentDistributionPhase,
    DateTimeOffset? OriginalBiddingDeadlineUtc,
    DateTimeOffset? BiddingDeadlineUtc,
    int BiddingExtensionCount,
    DateTimeOffset PublishedAtUtc,
    DateTimeOffset? ClosedAtUtc,
    string? CloseReasonCode,
    decimal OwnerCommissionRateSnapshot = 0m);

public sealed record OwnerCycleHoldSummaryDto(
    Guid HoldId,
    string HoldCategory,
    string ReasonCode,
    string ReasonNotes,
    DateTimeOffset PlacedAtUtc);

/// <summary>
/// Shipper-facing bid projection strictly omitting <c>BidRevisionHistory</c> (§5.10 / CONF-02),
/// exposing only <see cref="IsEdited"/> and <see cref="LastRevisedAtUtc"/>.
/// </summary>
public sealed record OwnerMarketplaceBidDto(
    Guid BidId,
    Guid PublishingCycleId,
    Guid BidderAccountId,
    string BidderDisplayName,
    string BidderType,
    string SubmittedInPhase,
    bool IsNetworkMemberAtSubmission,
    string BidStatus,
    int BidVersion,
    decimal OfferedAmount,
    string CurrencyCode,
    string? ProposedVehicleSummary,
    string? DriverNotes,
    bool IsEdited,
    DateTimeOffset? LastRevisedAtUtc,
    DateTimeOffset CreatedAtUtc,
    CarrierReliabilityBadgeDto? CarrierReliability = null);

public sealed record OwnerMarketplaceOverviewDto(
    Guid LoadId,
    OwnerPublishingCycleSummaryDto CurrentCycle,
    IReadOnlyList<OwnerCycleHoldSummaryDto> ActiveHolds,
    IReadOnlyList<OwnerMarketplaceBidDto> Bids);

public sealed record OwnerCycleStatusResult(
    Guid PublishingCycleId,
    int CycleNumber,
    int CycleVersion,
    string CycleStatus,
    DateTimeOffset ClosedAtUtc);
