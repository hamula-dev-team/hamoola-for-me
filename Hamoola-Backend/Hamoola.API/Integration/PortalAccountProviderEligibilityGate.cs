using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.API.Integration;

/// <summary>
/// Live <see cref="IProviderEligibilityGate"/> composed in the API host over <see cref="IPortalAccountReader"/>.
/// Requires a verified, active carrier account owned by the actor; private-network membership stays
/// delegated to <see cref="INetworkMembershipReader"/> (fail-closed until TransportResources ships).
/// </summary>
internal sealed class PortalAccountProviderEligibilityGate(
    IPortalAccountReader portalAccountReader,
    INetworkMembershipReader networkMembershipReader,
    IVerificationOperationalEligibilityReader verificationEligibilityReader) : IProviderEligibilityGate
{
    public async Task<Result<ProviderBidEligibilityDto>> EnsureCanSubmitBidAsync(
        Guid actorUserId,
        Guid bidderAccountId,
        string bidderType,
        Guid? proposedVehicleId,
        string distributionScope,
        string currentDistributionPhase,
        Guid? networkOwnerAccountId,
        CancellationToken ct = default)
    {
        var snapshot = await portalAccountReader.GetAccountAccessSnapshotAsync(bidderAccountId, ct);
        if (snapshot is null
            || snapshot.UserId != actorUserId
            || !PortalAccountTypes.MatchesBidderType(snapshot.AccountType, bidderType))
        {
            return Result.Failure<ProviderBidEligibilityDto>(
                DomainError.Forbidden(CrossTeamErrorCodes.AccountAccessDenied));
        }

        if (!snapshot.IsOperationalAllowed)
        {
            return Result.Failure<ProviderBidEligibilityDto>(
                DomainError.Forbidden(CrossTeamErrorCodes.AccountVerificationRequired));
        }

        var eligibility = await verificationEligibilityReader.CheckOperationalEligibilityAsync(bidderAccountId, ct);
        if (eligibility.HasExpiredMandatoryDocument)
        {
            return Result.Failure<ProviderBidEligibilityDto>(
                DomainError.Forbidden(VerificationCrossModuleErrorCodes.AccountVerificationDocumentExpired));
        }

        var isNetworkMember = networkOwnerAccountId.HasValue
            && await networkMembershipReader.IsNetworkMemberAsync(bidderAccountId, networkOwnerAccountId.Value, ct);

        return Result<ProviderBidEligibilityDto>.Success(
            new ProviderBidEligibilityDto(IsNetworkMemberAtSubmission: isNetworkMember));
    }
}
