using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.TransportRequests.Infrastructure.Identity;

/// <summary>
/// Default pluggable verification gate registered via <c>TryAddScoped</c>; automatically
/// superseded when the Identity/Compliance module registers a live verification checker.
/// </summary>
internal sealed class PermissiveVerificationGate : IShipperVerificationGate
{
    public Task<Result> EnsureCanPublishLoadAsync(
        Guid actorUserId,
        Guid ownerAccountId,
        string loadSource = "ShipperLoad",
        CancellationToken ct = default)
        => Task.FromResult(Result.Success());
}
