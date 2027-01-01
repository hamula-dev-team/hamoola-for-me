using Hamoola.BuildingBlocks.Results;

namespace Hamoola.BuildingBlocks.Identity;

/// <summary>
/// Pluggable shipper verification gate overridden by the Identity/Compliance module when integrated.
/// Allows draft creation for unverified accounts while gating public marketplace publishing.
/// </summary>
public interface IShipperVerificationGate
{
    Task<Result> EnsureCanPublishLoadAsync(
        Guid actorUserId,
        Guid ownerAccountId,
        string loadSource = "ShipperLoad",
        CancellationToken ct = default);
}
