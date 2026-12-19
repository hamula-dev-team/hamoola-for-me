using Hamoola.BuildingBlocks.Results;

namespace Hamoola.BuildingBlocks.Identity;

/// <summary>
/// Pluggable provider eligibility and private-network membership gate for Marketplace bidding.
/// Superseded automatically once teammate Shehab's <c>Identity</c>/<c>TransportResources</c> module registers its live implementation.
/// </summary>
public interface IProviderEligibilityGate
{
    Task<Result<ProviderBidEligibilityDto>> EnsureCanSubmitBidAsync(
        Guid actorUserId,
        Guid bidderAccountId,
        string bidderType,
        Guid? proposedVehicleId,
        string distributionScope,
        string currentDistributionPhase,
        Guid? networkOwnerAccountId,
        CancellationToken ct = default);
}

public sealed record ProviderBidEligibilityDto(
    bool IsNetworkMemberAtSubmission);
