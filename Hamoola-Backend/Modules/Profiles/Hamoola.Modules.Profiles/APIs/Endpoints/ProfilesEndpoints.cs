using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Profiles.Application.Features.Shippers;
using Hamoola.Modules.Profiles.Domain;
using Hamoola.Modules.Profiles.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Profiles.APIs.Endpoints;

internal static class ProfilesEndpoints
{
    public static void MapProfilesRoutes(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/api/v1/profiles/shipper/me", async (
            ICurrentActorContext actorContext,
            GetMyShipperProfileHandler handler,
            IStringLocalizer<ProfilesResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var portalAccountId = actorContext.AccountId ?? Guid.Empty;
            var result = await handler.HandleAsync(portalAccountId, cancellationToken);
            return result.ToHttpResult(ProfilesErrors.ShipperGetMeSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Profiles")
        .WithSummary("Gets the verified shipper profile for the authenticated portal account.")
        .WithDescription("Returns authoritative identity and commercial entity fields for the active authenticated shipper.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);

        var profilesViewPolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}profiles.view";
        endpoints.MapGet("/api/v1/profiles/admin/shippers", async (
            ListShippersForAdminHandler handler,
            IStringLocalizer<ProfilesResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(cancellationToken);
            return result.ToHttpResult(ProfilesErrors.ShippersListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Profiles")
        .WithSummary("Lists verified shippers for authorized staff directories.")
        .WithDescription("Returns operational verified shipper profiles visible to staff holding profiles.view permission.")
        .RequireAuthorization(profilesViewPolicy);

        endpoints.MapGet("/api/v1/profiles/admin/documents/{documentId:guid}/content", async (
            Guid documentId,
            GetApprovedDocumentContentForAdminHandler handler,
            IStringLocalizer<ProfilesResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(documentId, cancellationToken);
            if (result.IsFailure)
            {
                return result.Error.ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
            }

            httpContext.Response.Headers.CacheControl = "no-store";
            return Results.File(result.Value.Content, result.Value.MimeType);
        })
        .WithTags("Profiles")
        .WithSummary("Streams an archived approved document for authorized staff holding profiles.view.")
        .RequireAuthorization(profilesViewPolicy);
    }
}
