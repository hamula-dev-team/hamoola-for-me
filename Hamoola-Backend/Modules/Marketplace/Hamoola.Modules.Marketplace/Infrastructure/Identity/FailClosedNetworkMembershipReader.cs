using Hamoola.BuildingBlocks.Identity;

namespace Hamoola.Modules.Marketplace.Infrastructure.Identity;

/// <summary>
/// Fail-closed default registered via <c>TryAddScoped</c>. Guarantees zero private-network
/// load leakage until teammate Shehab's Identity/TransportResources module registers its live reader.
/// </summary>
internal sealed class FailClosedNetworkMembershipReader : INetworkMembershipReader
{
    public Task<IReadOnlyList<Guid>> GetMemberNetworkOwnerIdsAsync(
        Guid providerAccountId,
        CancellationToken ct = default)
        => Task.FromResult<IReadOnlyList<Guid>>(Array.Empty<Guid>());

    public Task<bool> IsNetworkMemberAsync(
        Guid providerAccountId,
        Guid networkOwnerAccountId,
        CancellationToken ct = default)
        => Task.FromResult(false);
}
