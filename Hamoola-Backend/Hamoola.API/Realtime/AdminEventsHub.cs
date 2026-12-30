using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Hamoola.API.Realtime;

[Authorize(Policy = HamoolaAuthConstants.PolicyAdminStaff)]
internal sealed class AdminEventsHub(
    IRealtimeHubConnectionRegistry connectionRegistry,
    IServiceScopeFactory scopeFactory) : Hub
{
    private const string RegistrationIdItemKey = "HamoolaHubRegistrationId";

    public override async Task OnConnectedAsync()
    {
        var user = Context.User;
        if (user is null || !Guid.TryParse(user.FindFirst(HamoolaAuthConstants.SubjectClaim)?.Value, out var staffId))
        {
            Context.Abort();
            return;
        }

        var tokenFamilyId = ParseGuid(user.FindFirst(HamoolaAuthConstants.TokenFamilyIdClaim)?.Value);
        var tokenVersion = ParseLong(user.FindFirst(HamoolaAuthConstants.TokenVersionClaim)?.Value);
        var registrationId = Guid.CreateVersion7();

        Context.Items[RegistrationIdItemKey] = registrationId;

        await Groups.AddToGroupAsync(Context.ConnectionId, RealtimeGroupNames.AdminStaff(staffId), Context.ConnectionAborted);
        if (tokenFamilyId.HasValue)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, RealtimeGroupNames.AdminFamily(tokenFamilyId.Value), Context.ConnectionAborted);
        }

        connectionRegistry.Register(new RealtimeConnectionEntry(
            registrationId,
            Context.ConnectionId,
            RealtimeHubConnectionRegistry.AdminHubKind,
            staffId,
            AccountId: null,
            tokenFamilyId,
            TrustedDeviceId: null,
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
