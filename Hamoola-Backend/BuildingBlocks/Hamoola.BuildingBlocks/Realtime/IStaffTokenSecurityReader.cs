namespace Hamoola.BuildingBlocks.Realtime;

/// <summary>
/// Read-only database snapshot reader for internal staff token validation on cache miss.
/// </summary>
public interface IStaffTokenSecurityReader
{
    Task<StaffTokenSecuritySnapshot?> GetStaffSnapshotAsync(Guid staffId, CancellationToken cancellationToken = default);

    Task<TokenFamilySecuritySnapshot?> GetFamilySnapshotAsync(Guid tokenFamilyId, CancellationToken cancellationToken = default);
}
