using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Hamoola.API.Realtime;

[Authorize(Policy = HamoolaAuthConstants.PolicyExternalUser)]
internal sealed class PortalEventsHub(
    IRealtimeHubConnectionRegistry connectionRegistry,
    IServiceScopeFactory scopeFactory) : Hub
{
    private const string RegistrationIdItemKey = "HamoolaHubRegistrationId";

    public override async Task OnConnectedAsync()
    {
        var user = Context.User;
        if (user is null || !Guid.TryParse(user.FindFirst(HamoolaAuthConstants.SubjectClaim)?.Value, out var userId))
        {
            Context.Abort();
            return;
        }

        var accountId = ParseGuid(user.FindFirst(HamoolaAuthConstants.AccountIdClaim)?.Value)
            ?? ParseGuid(user.FindFirst(HamoolaAuthConstants.LegacyPortalAccountIdClaim)?.Value);
        var tokenFamilyId = ParseGuid(user.FindFirst(HamoolaAuthConstants.TokenFamilyIdClaim)?.Value);
        var trustedDeviceId = ParseGuid(user.FindFirst(HamoolaAuthConstants.TrustedDeviceIdClaim)?.Value);
        var tokenVersion = ParseLong(user.FindFirst(HamoolaAuthConstants.TokenVersionClaim)?.Value);
        var registrationId = Guid.CreateVersion7();

        Context.Items[RegistrationIdItemKey] = registrationId;

        await Groups.AddToGroupAsync(Context.ConnectionId, RealtimeGroupNames.PortalUser(userId), Context.ConnectionAborted);
        if (accountId.HasValue)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, RealtimeGroupNames.PortalAccount(accountId.Value), Context.ConnectionAborted);
        }

        if (trustedDeviceId.HasValue)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, RealtimeGroupNames.PortalDevice(trustedDeviceId.Value), Context.ConnectionAborted);
        }

        if (tokenFamilyId.HasValue)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, RealtimeGroupNames.PortalFamily(tokenFamilyId.Value), Context.ConnectionAborted);
        }

        connectionRegistry.Register(new RealtimeConnectionEntry(
            registrationId,
            Context.ConnectionId,
            RealtimeHubConnectionRegistry.PortalHubKind,
            userId,
            accountId,
            tokenFamilyId,
            trustedDeviceId,
            tokenVersion,
            Context.Abort));

        // Close TOCTOU race between HTTP negotiate/OnTokenValidated and hub registration.
        await using var scope = scopeFactory.CreateAsyncScope();
        var validator = scope.ServiceProvider.GetRequiredService<RealtimeTokenSecurityValidator>();
        var result = await validator.ValidateAsync(user, Context.ConnectionAborted);
        if (!result.IsValid)
        {
            connectionRegistry.Unregister(Context.ConnectionId, registrationId);
            Context.Abort();
            return;
        }

        await base.OnConnectedAsync();
    }

    public override Task OnDisconnectedAsync(Exception? exception)
    {
        if (Context.Items.TryGetValue(RegistrationIdItemKey, out var raw) && raw is Guid registrationId)
        {
            connectionRegistry.Unregister(Context.ConnectionId, registrationId);
        }

        return base.OnDisconnectedAsync(exception);
    }

    private static Guid? ParseGuid(string? raw)
        => Guid.TryParse(raw, out var value) && value != Guid.Empty ? value : null;

    private static long? ParseLong(string? raw)
        => long.TryParse(raw, out var value) ? value : null;
}
