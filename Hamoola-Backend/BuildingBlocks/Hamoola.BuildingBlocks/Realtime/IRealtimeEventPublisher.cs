namespace Hamoola.BuildingBlocks.Realtime;

/// <summary>
/// SignalR-agnostic publisher for pushing thin <see cref="SystemEventEnvelope"/> notifications
/// to isolated Admin or Portal real-time hubs and optionally waking outbox processors.
/// </summary>
public interface IRealtimeEventPublisher
{
    Task PublishToAdminStaffAsync(Guid staffId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default);

    Task PublishToAdminGroupAsync(string groupName, SystemEventEnvelope envelope, CancellationToken cancellationToken = default);

    Task PublishToAdminPermissionAsync(string permissionCode, SystemEventEnvelope envelope, CancellationToken cancellationToken = default);

    Task PublishToPortalUserAsync(Guid userId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default);

    Task PublishToPortalAccountAsync(Guid accountId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default);

    Task PublishToPortalDeviceAsync(Guid trustedDeviceId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default);

    Task PublishToPortalFamilyAsync(Guid tokenFamilyId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default);

    Task PublishToPortalGroupAsync(string groupName, SystemEventEnvelope envelope, CancellationToken cancellationToken = default);

    Task SignalOutboxWakeupAsync(string moduleName, CancellationToken cancellationToken = default);
}
