using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Profiles.Application.Features.Admin;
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
        var profilesManagePolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}profiles.manage";

        endpoints.MapGet("/api/v1/profiles/admin/summary", async (
            GetAdminProfilesSummaryHandler handler,
            IStringLocalizer<ProfilesResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(cancellationToken);
            return result.ToHttpResult(ProfilesErrors.SummaryGetSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Profiles")
        .WithSummary("Gets server-wide verified profile counts and Document Expiry Radar summary.")
        .RequireAuthorization(profilesViewPolicy);

        endpoints.MapGet("/api/v1/profiles/admin/directory", async (
            int? page,
            int? pageSize,
            string? search,
            string? category,
            string? status,
            string? expiryStatus,
            ListUnifiedDirectoryForAdminHandler handler,
            IStringLocalizer<ProfilesResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(page, pageSize, search, category, status, expiryStatus, cancellationToken);
            return result.ToHttpResult(ProfilesErrors.DirectoryListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Profiles")
        .WithSummary("Lists verified profiles across shippers, drivers, and partners with unified pagination and filtering.")
        .RequireAuthorization(profilesViewPolicy);

        endpoints.MapGet("/api/v1/profiles/admin/shippers", async (
            int? page,
            int? pageSize,
            string? search,
            string? status,
            string? expiryStatus,
            string? shipperType,
            ListShippersForAdminHandler handler,
            IStringLocalizer<ProfilesResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(page, pageSize, search, status, expiryStatus, shipperType, cancellationToken);
            return result.ToHttpResult(ProfilesErrors.ShippersListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Profiles")
        .WithSummary("Lists verified shippers with server-side pagination, search, status, shipperType, and Document Expiry Radar filtering.")
        .RequireAuthorization(profilesViewPolicy);

        endpoints.MapGet("/api/v1/profiles/admin/shippers/{shipperId:guid}", async (
            Guid shipperId,
            GetShipperDetailForAdminHandler handler,
            IStringLocalizer<ProfilesResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(shipperId, cancellationToken);
            return result.ToHttpResult(ProfilesErrors.ShipperDetailSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Profiles")
        .WithSummary("Gets a verified shipper's full profile, approved documents, expiry status, and rowVersion.")
        .RequireAuthorization(profilesViewPolicy);

        endpoints.MapGet("/api/v1/profiles/admin/drivers", async (
            int? page,
            int? pageSize,
            string? search,
            string? status,
            string? expiryStatus,
            string? driverType,
            ListDriversForAdminHandler handler,
            IStringLocalizer<ProfilesResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(
                page,
                pageSize,
                search,
                status,
                expiryStatus,
                driverType,
                cancellationToken);
            return result.ToHttpResult(ProfilesErrors.DriversListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Profiles")
        .WithSummary("Lists verified drivers with server-side pagination, search, status, driverType, and Document Expiry Radar filtering.")
        .RequireAuthorization(profilesViewPolicy);

        endpoints.MapGet("/api/v1/profiles/admin/drivers/{driverId:guid}", async (
            Guid driverId,
            GetDriverDetailForAdminHandler handler,
            IStringLocalizer<ProfilesResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(driverId, cancellationToken);
            return result.ToHttpResult(ProfilesErrors.DriverDetailSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Profiles")
        .WithSummary("Gets a verified driver's full profile, approved documents, expiry status, and rowVersion.")
        .RequireAuthorization(profilesViewPolicy);

        endpoints.MapGet("/api/v1/profiles/admin/partners", async (
            int? page,
            int? pageSize,
            string? search,
            string? status,
            string? expiryStatus,
            ListPartnersForAdminHandler handler,
            IStringLocalizer<ProfilesResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(page, pageSize, search, status, expiryStatus, cancellationToken);
            return result.ToHttpResult(ProfilesErrors.PartnersListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Profiles")
        .WithSummary("Lists verified transport partners with server-side pagination, search, status, and Document Expiry Radar filtering.")
        .RequireAuthorization(profilesViewPolicy);

        endpoints.MapGet("/api/v1/profiles/admin/partners/{partnerId:guid}", async (
            Guid partnerId,
            GetPartnerDetailForAdminHandler handler,
            IStringLocalizer<ProfilesResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(partnerId, cancellationToken);
            return result.ToHttpResult(ProfilesErrors.PartnerDetailSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Profiles")
        .WithSummary("Gets a verified transport partner's full profile, approved documents, expiry status, and rowVersion.")
        .RequireAuthorization(profilesViewPolicy);

        endpoints.MapPatch("/api/v1/profiles/admin/{entityType}/{profileId:guid}/operational-status", async (
            string entityType,
            Guid profileId,
            UpdateOperationalStatusRequest request,
            ICurrentActorContext actorContext,
            UpdateProfileOperationalStatusHandler handler,
            IStringLocalizer<ProfilesResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var actorStaffId = actorContext.ActorUserId ?? Guid.Empty;
            var isSuperAdmin = actorContext.IsInRole(HamoolaActorRoles.SuperAdmin);
            var result = await handler.HandleAsync(entityType, profileId, request, actorStaffId, cancellationToken, isSuperAdmin);
            return result.ToHttpResult(ProfilesErrors.OperationalStatusUpdateSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Profiles")
        .WithSummary("Updates a verified shipper, driver, or partner's operational status with optimistic concurrency and audit logging.")
        .RequireAuthorization(profilesManagePolicy);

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
