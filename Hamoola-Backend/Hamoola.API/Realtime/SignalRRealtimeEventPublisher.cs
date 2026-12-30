using Hamoola.BuildingBlocks.Realtime;
using Microsoft.AspNetCore.SignalR;

namespace Hamoola.API.Realtime;

internal sealed class SignalRRealtimeEventPublisher(
    IHubContext<AdminEventsHub> adminHubContext,
    IHubContext<PortalEventsHub> portalHubContext,
    IOutboxWakeupChannel outboxWakeupChannel) : IRealtimeEventPublisher
{
    private const string SystemEventMethod = "SystemEvent";

    public Task PublishToAdminStaffAsync(Guid staffId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default)
        => adminHubContext.Clients.Group(RealtimeGroupNames.AdminStaff(staffId))
            .SendAsync(SystemEventMethod, envelope, cancellationToken);

    public Task PublishToAdminGroupAsync(string groupName, SystemEventEnvelope envelope, CancellationToken cancellationToken = default)
        => adminHubContext.Clients.Group(groupName)
            .SendAsync(SystemEventMethod, envelope, cancellationToken);

    public Task PublishToAdminPermissionAsync(string permissionCode, SystemEventEnvelope envelope, CancellationToken cancellationToken = default)
        => adminHubContext.Clients.Group(RealtimeGroupNames.AdminPermission(permissionCode))
            .SendAsync(SystemEventMethod, envelope, cancellationToken);

    public Task PublishToPortalUserAsync(Guid userId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default)
        => portalHubContext.Clients.Group(RealtimeGroupNames.PortalUser(userId))
            .SendAsync(SystemEventMethod, envelope, cancellationToken);

    public Task PublishToPortalAccountAsync(Guid accountId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default)
        => portalHubContext.Clients.Group(RealtimeGroupNames.PortalAccount(accountId))
            .SendAsync(SystemEventMethod, envelope, cancellationToken);

    public Task PublishToPortalDeviceAsync(Guid trustedDeviceId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default)
        => portalHubContext.Clients.Group(RealtimeGroupNames.PortalDevice(trustedDeviceId))
            .SendAsync(SystemEventMethod, envelope, cancellationToken);

    public Task PublishToPortalFamilyAsync(Guid tokenFamilyId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default)
        => portalHubContext.Clients.Group(RealtimeGroupNames.PortalFamily(tokenFamilyId))
            .SendAsync(SystemEventMethod, envelope, cancellationToken);

    public Task PublishToPortalGroupAsync(string groupName, SystemEventEnvelope envelope, CancellationToken cancellationToken = default)
        => portalHubContext.Clients.Group(groupName)
            .SendAsync(SystemEventMethod, envelope, cancellationToken);

    public Task SignalOutboxWakeupAsync(string moduleName, CancellationToken cancellationToken = default)
        => outboxWakeupChannel.SignalAsync(moduleName, cancellationToken).AsTask();
}
