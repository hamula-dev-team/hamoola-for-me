namespace Hamoola.BuildingBlocks.Realtime;

/// <summary>
/// SignalR-agnostic connection registration metadata used by <see cref="IRealtimeHubConnectionRegistry"/>
/// to track active hub connections and abort them immediately on security revocation.
/// </summary>
public sealed record RealtimeConnectionEntry(
    Guid RegistrationId,
    string ConnectionId,
    string HubKind,
    Guid SubjectId,
    Guid? AccountId,
    Guid? TokenFamilyId,
    Guid? TrustedDeviceId,
    long? TokenVersion,
    Action AbortConnection);

/// <summary>
/// Thread-safe registry of active real-time hub connections supporting zero-trust server-side termination.
/// </summary>
public interface IRealtimeHubConnectionRegistry
{
    void Register(RealtimeConnectionEntry entry);

    void Unregister(string connectionId, Guid registrationId);

    Task AbortUserConnectionsAsync(Guid userId, string reasonCode, CancellationToken cancellationToken = default);

    Task AbortDeviceConnectionsAsync(Guid trustedDeviceId, string reasonCode, CancellationToken cancellationToken = default);

    Task AbortFamilyConnectionsAsync(Guid tokenFamilyId, string reasonCode, CancellationToken cancellationToken = default);

    Task AbortStaffConnectionsAsync(Guid staffId, string reasonCode, CancellationToken cancellationToken = default);
}
