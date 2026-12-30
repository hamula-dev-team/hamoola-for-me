using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.TransportRequests.Application.Features.SavedLocations;
using Hamoola.Modules.TransportRequests.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.TransportRequests.APIs;

/// <summary>HTTP endpoints for the Shipper Saved Locations / Facility Address Book.</summary>
internal static class SavedLocationsEndpoints
{
    public static IEndpointRouteBuilder MapSavedLocationsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/transport-requests/saved-locations")
            .WithTags("TransportRequests - Saved Locations");

        group.MapGet("/", async (
            string? role,
            string? search,
            bool? favoritesOnly,
            bool? archivedOnly,
            ShipperSavedLocationsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.ListAsync(role, search, favoritesOnly ?? false, ct, archivedOnly ?? false), http, loc, shared))
            .WithName("ListShipperSavedLocations")
            .WithSummary("Lists the authenticated shipper's saved facilities ordered by favorites and usage, or archived facilities when archivedOnly=true.")
            .Produces<ApiResponse<IReadOnlyList<SavedLocationDto>>>(StatusCodes.Status200OK);

        group.MapPost("/", async (
            UpsertSavedLocationRequest request,
            ShipperSavedLocationsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                d => $"/api/v1/transport-requests/saved-locations/{d.SavedLocationId}",
                http, loc, shared))
            .WithName("CreateShipperSavedLocation")
            .WithSummary("Creates a new private saved location/facility with geography validation and single-default guarantees.")
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPut("/{savedLocationId:guid}", async (
            Guid savedLocationId,
            UpsertSavedLocationRequest request,
            ShipperSavedLocationsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.UpdateAsync(savedLocationId, request, ct), http, loc, shared))
            .WithName("UpdateShipperSavedLocation")
            .WithSummary("Updates a saved facility with optimistic concurrency and owner isolation.")
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status409Conflict);

        group.MapPost("/{savedLocationId:guid}/pins", async (
            Guid savedLocationId,
            UpdateSavedLocationPinsRequest request,
            ShipperSavedLocationsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.UpdatePinsAsync(savedLocationId, request, ct), http, loc, shared))
            .WithName("UpdateShipperSavedLocationPins")
            .WithSummary("Toggles favorite, default pickup, or default dropoff flags atomically.")
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status200OK);

        group.MapPost("/{savedLocationId:guid}/record-use", async (
            Guid savedLocationId,
            ShipperSavedLocationsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.RecordUseAsync(savedLocationId, ct), http, loc, shared))
            .WithName("RecordShipperSavedLocationUse")
            .WithSummary("Increments usage count and last-used timestamp when inserted into a load stop.")
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status200OK);

        group.MapDelete("/{savedLocationId:guid}", async (
            Guid savedLocationId,
            ShipperSavedLocationsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.ArchiveAsync(savedLocationId, ct), http, loc, shared))
            .WithName("ArchiveShipperSavedLocation")
            .WithSummary("Soft-archives a saved facility without impacting any historical or active loads.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        group.MapPost("/{savedLocationId:guid}/restore", async (
            Guid savedLocationId,
            ShipperSavedLocationsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.RestoreAsync(savedLocationId, ct), http, loc, shared))
            .WithName("RestoreShipperSavedLocation")
            .WithSummary("Restores a previously archived saved facility back to the active list without overwriting current default stops.")
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<SavedLocationDto>>(StatusCodes.Status422UnprocessableEntity);

        return endpoints;
    }
}
