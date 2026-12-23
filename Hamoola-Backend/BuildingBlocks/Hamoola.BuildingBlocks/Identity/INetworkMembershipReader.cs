namespace Hamoola.BuildingBlocks.Identity;

/// <summary>
/// Pluggable read-only contract for checking private carrier network memberships.
/// Defaults to fail-closed (no memberships) via <c>TryAddScoped</c> until teammate Shehab's
/// <c>Identity</c>/<c>TransportResources</c> module registers its live implementation.
/// </summary>
public interface INetworkMembershipReader
{
    /// <summary>Returns the owner account IDs whose private networks currently include <paramref name="providerAccountId"/>.</summary>
    Task<IReadOnlyList<Guid>> GetMemberNetworkOwnerIdsAsync(
        Guid providerAccountId,
        CancellationToken ct = default);

    /// <summary>Returns <see langword="true"/> only if <paramref name="providerAccountId"/> is an active member of <paramref name="networkOwnerAccountId"/>'s private network.</summary>
    Task<bool> IsNetworkMemberAsync(
        Guid providerAccountId,
        Guid networkOwnerAccountId,
        CancellationToken ct = default);
}
