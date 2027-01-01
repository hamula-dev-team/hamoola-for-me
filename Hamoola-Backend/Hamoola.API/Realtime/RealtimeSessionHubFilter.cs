using Microsoft.AspNetCore.SignalR;

namespace Hamoola.API.Realtime;

/// <summary>
/// Re-validates the caller's cached token security state on every SignalR hub invocation
/// and aborts the connection immediately if the session, device, or account was revoked.
/// </summary>
internal sealed class RealtimeSessionHubFilter(IServiceScopeFactory scopeFactory) : IHubFilter
{
    public async ValueTask<object?> InvokeMethodAsync(
        HubInvocationContext invocationContext,
        Func<HubInvocationContext, ValueTask<object?>> next)
    {
        var user = invocationContext.Context.User;
        if (user is null)
        {
            invocationContext.Context.Abort();
            throw new HubException("Unauthenticated hub invocation.");
        }

        await using var scope = scopeFactory.CreateAsyncScope();
        var validator = scope.ServiceProvider.GetRequiredService<RealtimeTokenSecurityValidator>();
        var result = await validator.ValidateAsync(user, invocationContext.Context.ConnectionAborted);
        if (!result.IsValid)
        {
            invocationContext.Context.Abort();
            throw new HubException(result.ErrorCode ?? "SESSION_REVOKED");
        }

        return await next(invocationContext);
    }
}
