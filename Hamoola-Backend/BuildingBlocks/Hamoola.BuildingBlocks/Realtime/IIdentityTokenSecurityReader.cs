namespace Hamoola.BuildingBlocks.Realtime;

/// <summary>
/// Read-only database snapshot reader for external portal user token validation on cache miss.
/// </summary>
public interface IIdentityTokenSecurityReader
{
    Task<UserTokenSecuritySnapshot?> GetUserSnapshotAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<TokenFamilySecuritySnapshot?> GetFamilySnapshotAsync(Guid tokenFamilyId, CancellationToken cancellationToken = default);

    Task<TrustedDeviceSecuritySnapshot?> GetDeviceSnapshotAsync(Guid trustedDeviceId, CancellationToken cancellationToken = default);
}
