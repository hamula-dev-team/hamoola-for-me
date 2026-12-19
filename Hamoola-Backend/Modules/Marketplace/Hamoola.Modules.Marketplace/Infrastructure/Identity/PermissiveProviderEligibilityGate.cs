using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Marketplace.Infrastructure.Identity;

/// <summary>
/// Default pluggable provider eligibility gate registered via <c>TryAddScoped</c>;
/// superseded automatically once teammate Shehab's Identity/TransportResources module registers its live checker.
/// </summary>
internal sealed class PermissiveProviderEligibilityGate : IProviderEligibilityGate
{
    public Task<Result<ProviderBidEligibilityDto>> EnsureCanSubmitBidAsync(
        Guid actorUserId,
        Guid bidderAccountId,
        string bidderType,
        Guid? proposedVehicleId,
        string distributionScope,
        string currentDistributionPhase,
        Guid? networkOwnerAccountId,
        CancellationToken ct = default)
        => Task.FromResult(Result<ProviderBidEligibilityDto>.Success(
            new ProviderBidEligibilityDto(IsNetworkMemberAtSubmission: currentDistributionPhase == "PrivateNetwork")));
}
