using System.Text.Json;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Features.Auth;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Identity.APIs.Endpoints;

internal sealed record DevicePasswordConfirmRequest(string? CurrentPassword);

internal static class UserDevicesEndpoints
{
    private const string DevicesRoutePrefix = "/api/v1/identity/devices";
    private const string CurrentPasswordHeader = "X-Current-Password";

    public static void MapUserDeviceRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup(DevicesRoutePrefix)
            .WithTags("Identity - Devices")
            .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);

        group.MapGet("/", async (
            ICurrentActorContext actorContext,
            UserDevicesHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var clientMeta = RefreshTokenCookieHelper.ExtractClientMetadata(httpContext);
            var chModel = httpContext.Request.Headers["Sec-CH-UA-Model"].FirstOrDefault();
            var identityMeta = new Application.Abstractions.IdentityRefreshMetadata(
                clientMeta.ClientPlatform,
                clientMeta.DeviceId,
                clientMeta.ClientIp,
                clientMeta.UserAgent,
                clientMeta.DeviceName,
                clientMeta.DeviceModel,
                clientMeta.OsName,
                chModel);
            var result = await handler.ListAsync(userId, clientMeta.DeviceId, cancellationToken, identityMeta);
            return result.ToHttpResult(IdentityErrors.AuthDevicesListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Lists the user's active trusted devices ordered by primary, current, and last login.");

        group.MapPost("/{deviceRecordId:guid}/promote-primary", async (
            Guid deviceRecordId,
            DevicePasswordConfirmRequest request,
            ICurrentActorContext actorContext,
            UserDevicesHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.PromotePrimaryAsync(
                new PromotePrimaryDeviceCommand(userId, deviceRecordId, request.CurrentPassword ?? string.Empty),
                cancellationToken);
            return result.ToHttpResult(IdentityErrors.AuthDevicesPromotePrimarySuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Promotes a trusted device to become the account's primary device after verifying password.");

        group.MapDelete("/{deviceRecordId:guid}", async (
            Guid deviceRecordId,
            ICurrentActorContext actorContext,
            UserDevicesHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var currentPassword = await ResolvePasswordFromBodyOrHeaderAsync(httpContext, cancellationToken);
            var result = await handler.RemoveSecondaryAsync(
                new RemoveTrustedDeviceCommand(userId, deviceRecordId, currentPassword ?? string.Empty),
                cancellationToken);
            return result.ToHttpResult(IdentityErrors.AuthDevicesRemoveSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Revokes trust for a secondary device and terminates its active sessions.");

        group.MapPost("/logout-others", async (
            ICurrentActorContext actorContext,
            UserDevicesHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var clientMeta = RefreshTokenCookieHelper.ExtractClientMetadata(httpContext);
            var rawFamilyId = httpContext.User.FindFirst(HamoolaAuthConstants.TokenFamilyIdClaim)?.Value;
            Guid? currentTokenFamilyId = Guid.TryParse(rawFamilyId, out var parsedFamilyId) && parsedFamilyId != Guid.Empty
                ? parsedFamilyId
                : null;
            var result = await handler.LogoutOthersAsync(userId, clientMeta.DeviceId, cancellationToken, currentTokenFamilyId);
            return result.ToHttpResult(IdentityErrors.AuthDevicesLogoutOthersSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Logs out all other devices by revoking their refresh tokens while keeping them trusted.");
    }

    private static async Task<string?> ResolvePasswordFromBodyOrHeaderAsync(
        HttpContext httpContext,
        CancellationToken cancellationToken)
    {
        if (httpContext.Request.Headers.TryGetValue(CurrentPasswordHeader, out var headerValues))
        {
            var headerPassword = headerValues.FirstOrDefault();
            if (!string.IsNullOrWhiteSpace(headerPassword))
            {
                return headerPassword;
            }
        }

        if (httpContext.Request.HasJsonContentType() &&
            (httpContext.Request.ContentLength is null || httpContext.Request.ContentLength > 0))
        {
            try
            {
                var body = await httpContext.Request.ReadFromJsonAsync<DevicePasswordConfirmRequest>(
                    new JsonSerializerOptions(JsonSerializerDefaults.Web),
                    cancellationToken);
                return body?.CurrentPassword;
            }
            catch (JsonException)
            {
                return null;
            }
        }

        return null;
    }
}
