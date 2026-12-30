using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Application.Features.Auth;
using Hamoola.Modules.Staff.Domain;
using Hamoola.Modules.Staff.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Staff.APIs.Endpoints;

internal sealed record AdminLoginRequest(string Email, string Password);

internal static class AdminAuthEndpoints
{
    private const string StaffAuthRoutePrefix = "/api/v1/staff/auth";

    public static void MapStaffAuthRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup(StaffAuthRoutePrefix)
            .WithTags("Staff - Auth");

        group.MapPost("/login", async (
            AdminLoginRequest request,
            AdminLoginHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var clientMeta = RefreshTokenCookieHelper.ExtractClientMetadata(httpContext);
            var command = new AdminLoginCommand(
                request.Email,
                request.Password,
                new StaffRefreshMetadata(
                    clientMeta.ClientPlatform,
                    clientMeta.DeviceId,
                    clientMeta.ClientIp,
                    clientMeta.UserAgent));

            var result = await handler.HandleAsync(command, cancellationToken);
            var clientResult = result.IsSuccess
                ? Hamoola.BuildingBlocks.Results.Result.Success(ApplyTransportToken(result.Value, clientMeta.IsMobile, httpContext))
                : result;

            return clientResult.ToHttpResult(StaffErrors.AuthLoginSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .RequireRateLimiting("auth-strict")
        .WithSummary("Authenticates an internal staff member with corporate email and password.");

        group.MapPost("/refresh", async (
            AdminRefreshTokenHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var clientMeta = RefreshTokenCookieHelper.ExtractClientMetadata(httpContext);
            var incomingToken = await RefreshTokenCookieHelper.ResolveIncomingTokenAsync(
                httpContext,
                RefreshTokenCrypto.StaffCookieName,
                cancellationToken);

            var result = await handler.HandleAsync(
                new AdminRefreshTokenCommand(
                    incomingToken,
                    new StaffRefreshMetadata(
                        clientMeta.ClientPlatform,
                        clientMeta.DeviceId,
                        clientMeta.ClientIp,
                        clientMeta.UserAgent)),
                cancellationToken);

            if (result.IsFailure && !clientMeta.IsMobile)
            {
                RefreshTokenCookieHelper.ClearRefreshCookie(
                    httpContext,
                    RefreshTokenCrypto.StaffCookieName,
                    StaffAuthRoutePrefix);
            }

            var clientResult = result.IsSuccess
                ? Hamoola.BuildingBlocks.Results.Result.Success(ApplyTransportToken(result.Value, clientMeta.IsMobile, httpContext))
                : result;

            return clientResult.ToHttpResult(StaffErrors.AuthRefreshSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .RequireRateLimiting("auth-refresh")
        .WithSummary("Rotates an active staff refresh token and returns a fresh access token.");

        group.MapPost("/logout", async (
            AdminLogoutHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var incomingToken = await RefreshTokenCookieHelper.ResolveIncomingTokenAsync(
                httpContext,
                RefreshTokenCrypto.StaffCookieName,
                cancellationToken);

            var result = await handler.HandleAsync(new AdminLogoutCommand(incomingToken), cancellationToken);
            RefreshTokenCookieHelper.ClearRefreshCookie(
                httpContext,
                RefreshTokenCrypto.StaffCookieName,
                StaffAuthRoutePrefix);

            return result.ToHttpResult(StaffErrors.AuthLogoutSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .WithSummary("Revokes the current staff refresh token family and clears the auth cookie.");

        group.MapGet("/me", async (
            ICurrentActorContext actorContext,
            GetCurrentAdminStaffHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(staffId, cancellationToken);
            return result.ToHttpResult(StaffErrors.AuthMeSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Gets the authenticated internal staff profile and effective permissions.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyAdminStaff);
    }

    private static AdminLoginResponse ApplyTransportToken(
        AdminLoginResponse response,
        bool isMobile,
        HttpContext httpContext) =>
        RefreshTokenCookieHelper.TryMoveRefreshTokenToCookie(
            httpContext,
            RefreshTokenCrypto.StaffCookieName,
            StaffAuthRoutePrefix,
            isMobile,
            response.RefreshToken,
            response.RefreshExpiresAt)
            ? response with { RefreshToken = null }
            : response;
}
