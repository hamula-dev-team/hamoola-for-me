using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Features.Deletion;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Identity.APIs.Endpoints;

internal sealed record RequestAccountDeletionRequest(
    string CurrentPassword,
    string? Reason,
    string? RefreshToken = null);

internal static class AccountDeletionEndpoints
{
    private const string RoutePrefix = "/api/v1/identity/account/deletion";

    public static void MapAccountDeletionRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup(RoutePrefix)
            .WithTags("Identity - Account Deletion")
            .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);

        group.MapPost("/request", async (
            RequestAccountDeletionRequest request,
            ICurrentActorContext actorContext,
            RequestAccountDeletionHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var currentToken = !string.IsNullOrWhiteSpace(request.RefreshToken)
                ? request.RefreshToken.Trim()
                : (httpContext.Request.Cookies.TryGetValue(RefreshTokenCrypto.IdentityCookieName, out var cookieToken) &&
                   !string.IsNullOrWhiteSpace(cookieToken)
                    ? cookieToken.Trim()
                    : null);
            var result = await handler.HandleAsync(
                new RequestAccountDeletionCommand(userId, request.CurrentPassword, request.Reason, currentToken),
                cancellationToken);
            return result.ToHttpResult(IdentityErrors.AccountDeletionRequestSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Submits a user account deletion request after verifying the current password.");

        group.MapPost("/cancel", async (
            ICurrentActorContext actorContext,
            CancelAccountDeletionHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(userId, cancellationToken);
            return result.ToHttpResult(IdentityErrors.AccountDeletionCancelSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Cancels a pending user account deletion request and restores active access.");
    }
}
