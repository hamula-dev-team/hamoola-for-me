using System.Collections.Concurrent;
using Hamoola.BuildingBlocks.Realtime;
using Microsoft.AspNetCore.SignalR;

namespace Hamoola.API.Realtime;

internal sealed class RealtimeHubConnectionRegistry(
    IHubContext<AdminEventsHub> adminHubContext,
    IHubContext<PortalEventsHub> portalHubContext,
    TimeProvider timeProvider) : IRealtimeHubConnectionRegistry
{
    internal const string AdminHubKind = "admin";
    internal const string PortalHubKind = "portal";
    internal const string SessionRevokedMethod = "SessionRevoked";

    private readonly ConcurrentDictionary<string, RealtimeConnectionEntry> _connections = new(StringComparer.Ordinal);

    public void Register(RealtimeConnectionEntry entry)
    {
        _connections[entry.ConnectionId] = entry;
    }

    public void Unregister(string connectionId, Guid registrationId)
    {
        if (_connections.TryGetValue(connectionId, out var existing) &&
            existing.RegistrationId == registrationId)
        {
            _connections.TryRemove(new KeyValuePair<string, RealtimeConnectionEntry>(connectionId, existing));
        }
    }

    public async Task AbortUserConnectionsAsync(Guid userId, string reasonCode, CancellationToken cancellationToken = default)
    {
        var matches = _connections.Values
            .Where(c => c.HubKind == PortalHubKind && c.SubjectId == userId)
            .ToList();

        await NotifyAndAbortPortalAsync(
            RealtimeGroupNames.PortalUser(userId),
            matches,
            reasonCode,
            cancellationToken);
    }

    public async Task AbortDeviceConnectionsAsync(Guid trustedDeviceId, string reasonCode, CancellationToken cancellationToken = default)
    {
        var matches = _connections.Values
            .Where(c => c.HubKind == PortalHubKind && c.TrustedDeviceId == trustedDeviceId)
            .ToList();

        await NotifyAndAbortPortalAsync(
            RealtimeGroupNames.PortalDevice(trustedDeviceId),
            matches,
            reasonCode,
            cancellationToken);
    }

    public async Task AbortFamilyConnectionsAsync(Guid tokenFamilyId, string reasonCode, CancellationToken cancellationToken = default)
    {
        var portalMatches = _connections.Values
            .Where(c => c.HubKind == PortalHubKind && c.TokenFamilyId == tokenFamilyId)
            .ToList();

        if (portalMatches.Count > 0)
        {
            await NotifyAndAbortPortalAsync(
                RealtimeGroupNames.PortalFamily(tokenFamilyId),
                portalMatches,
                reasonCode,
                cancellationToken);
        }

        var adminMatches = _connections.Values
            .Where(c => c.HubKind == AdminHubKind && c.TokenFamilyId == tokenFamilyId)
            .ToList();

        if (adminMatches.Count > 0)
        {
            await NotifyAndAbortAdminAsync(
                RealtimeGroupNames.AdminFamily(tokenFamilyId),
                adminMatches,
                reasonCode,
                cancellationToken);
        }
    }

    public async Task AbortStaffConnectionsAsync(Guid staffId, string reasonCode, CancellationToken cancellationToken = default)
    {
        var matches = _connections.Values
            .Where(c => c.HubKind == AdminHubKind && c.SubjectId == staffId)
            .ToList();

        await NotifyAndAbortAdminAsync(
            RealtimeGroupNames.AdminStaff(staffId),
            matches,
            reasonCode,
            cancellationToken);
    }

    private async Task NotifyAndAbortPortalAsync(
        string groupName,
        List<RealtimeConnectionEntry> matches,
        string reasonCode,
        CancellationToken cancellationToken)
    {
        var payload = new
        {
            code = reasonCode,
            revokedAtUtc = timeProvider.GetUtcNow()
        };

        try
        {
            await portalHubContext.Clients.Group(groupName)
                .SendAsync(SessionRevokedMethod, payload, cancellationToken);
        }
        catch
        {
            // Best-effort notification before forced server-side abort.
        }

        AbortEntries(matches);
    }

    private async Task NotifyAndAbortAdminAsync(
        string groupName,
        List<RealtimeConnectionEntry> matches,
        string reasonCode,
        CancellationToken cancellationToken)
    {
        var payload = new
        {
            code = reasonCode,
            revokedAtUtc = timeProvider.GetUtcNow()
        };

        try
        {
            await adminHubContext.Clients.Group(groupName)
                .SendAsync(SessionRevokedMethod, payload, cancellationToken);
        }
        catch
        {
            // Best-effort notification before forced server-side abort.
        }

        AbortEntries(matches);
    }

    private void AbortEntries(List<RealtimeConnectionEntry> matches)
    {
        foreach (var entry in matches)
        {
            _connections.TryRemove(new KeyValuePair<string, RealtimeConnectionEntry>(entry.ConnectionId, entry));
            try
            {
                entry.AbortConnection();
            }
            catch
            {
                // Ignore already-closed connection aborts.
            }
        }
    }
}
