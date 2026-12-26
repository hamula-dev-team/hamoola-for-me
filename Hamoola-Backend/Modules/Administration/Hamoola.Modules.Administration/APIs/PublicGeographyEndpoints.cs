using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Sync;
using Hamoola.Modules.Administration.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.APIs;

/// <summary>Public read-only catalog synchronization endpoints consumed by ShipperApp and DriverApp offline caches.</summary>
internal static class PublicGeographyEndpoints
{
    public static IEndpointRouteBuilder MapPublicGeographyEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/public/catalogs/geography")
            .WithTags("Public - Catalog Sync");

        group.MapGet("/sync", async (
            long? countriesVersion,
            long? regionsVersion,
            long? citiesVersion,
            long? districtsVersion,
            long? logisticsHubsVersion,
            long? logisticsHubAccessPointsVersion,
            PublicGeographySyncService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.SyncAsync(
                    countriesVersion ?? 0,
                    regionsVersion ?? 0,
                    citiesVersion ?? 0,
                    districtsVersion ?? 0,
                    logisticsHubsVersion ?? 0,
                    ct,
                    logisticsHubAccessPointsVersion ?? 0),
                http,
                loc,
                shared))
            .WithName("SyncPublicGeographyCatalogs")
            .WithSummary("Performs version-based delta synchronization of active & Verified countries, regions, cities, districts, and logistics hubs for mobile SQLite caches.")
            .Produces<ApiResponse<GeographySyncResponseDto>>(StatusCodes.Status200OK);

        group.MapGet("/resolve", async (
            decimal lat,
            decimal lng,
            PublicGeographySyncService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.ResolveAsync(lat, lng, ct),
                http,
                loc,
                shared))
            .WithName("ResolvePublicGeographyCoordinates")
            .WithSummary("Resolves a map pin (latitude, longitude) into active & Verified Hamoola country, primary/sub administrative regions, nearest city, and nearby logistics hubs without exposing polygons.")
            .Produces<ApiResponse<PublicSpatialResolveDto>>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status422UnprocessableEntity);

        return endpoints;
    }
}
