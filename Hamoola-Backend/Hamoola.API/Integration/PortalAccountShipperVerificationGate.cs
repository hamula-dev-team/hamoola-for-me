using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.API.Integration;

/// <summary>
/// Live <see cref="IShipperVerificationGate"/> composed in the API host over the public Identity
/// <see cref="IPortalAccountReader"/> contract. Replaces the permissive default without touching Identity internals.
/// </summary>
internal sealed class PortalAccountShipperVerificationGate(
    IPortalAccountReader portalAccountReader,
    IVerificationOperationalEligibilityReader verificationEligibilityReader)
    : IShipperVerificationGate
{
    public async Task<Result> EnsureCanPublishLoadAsync(
        Guid actorUserId,
        Guid ownerAccountId,
        string loadSource = "ShipperLoad",
        CancellationToken ct = default)
    {
        var snapshot = await portalAccountReader.GetAccountAccessSnapshotAsync(ownerAccountId, ct);
        if (snapshot is null || snapshot.UserId != actorUserId)
        {
            return Result.Failure(DomainError.Forbidden(CrossTeamErrorCodes.AccountAccessDenied));
        }

        var isAllowedAccountType = loadSource switch
        {
            "Outbound" => PortalAccountTypes.IsTransportPartner(snapshot.AccountType),
            "ShipperLoad" => PortalAccountTypes.IsShipper(snapshot.AccountType),
            _ => false,
        };
        if (!isAllowedAccountType)
        {
            return Result.Failure(DomainError.Forbidden(CrossTeamErrorCodes.AccountAccessDenied));
        }

        if (!snapshot.IsOperationalAllowed)
        {
            return Result.Failure(DomainError.Forbidden(CrossTeamErrorCodes.AccountVerificationRequired));
        }

        var eligibility = await verificationEligibilityReader.CheckOperationalEligibilityAsync(ownerAccountId, ct);
        return eligibility.HasExpiredMandatoryDocument
            ? Result.Failure(DomainError.Forbidden(VerificationCrossModuleErrorCodes.AccountVerificationDocumentExpired))
            : Result.Success();
    }
}
