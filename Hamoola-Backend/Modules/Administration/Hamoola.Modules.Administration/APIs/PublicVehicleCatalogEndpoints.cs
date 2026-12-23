using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Administration.Application.Features.Vehicles.Contracts;
using Hamoola.Modules.Administration.Application.Features.Vehicles.Sync;
using Hamoola.Modules.Administration.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.APIs;

/// <summary>Public read-only delta synchronization endpoints for ShipperApp &amp; DriverApp vehicle catalogs.</summary>
internal static class PublicVehicleCatalogEndpoints
{
    public static IEndpointRouteBuilder MapPublicVehicleCatalogEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/public/catalogs/vehicles")
            .WithTags("Public - Catalog Sync");

        group.MapGet("/sync", async (
            long? presetsVersion,
            long? trucksVersion,
            long? bodiesVersion,
            long? trailersVersion,
            long? handlingVersion,
            PublicVehicleCatalogSyncService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.SyncAsync(
                    presetsVersion ?? 0,
                    trucksVersion ?? 0,
                    bodiesVersion ?? 0,
                    trailersVersion ?? 0,
                    handlingVersion ?? 0,
                    ct),
                http,
                loc,
                shared))
            .WithName("SyncPublicVehicleCatalogs")
            .WithSummary("Delta synchronization returning active Presets, TruckTypes, BodyTypes, TrailerTypes & HandlingRequirements.")
            .Produces<ApiResponse<PublicVehicleCatalogSyncResponse>>(StatusCodes.Status200OK);

        return endpoints;
    }
}
