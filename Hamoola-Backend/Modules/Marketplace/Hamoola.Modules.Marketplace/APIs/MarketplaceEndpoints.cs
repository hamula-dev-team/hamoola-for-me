using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Marketplace.APIs;

/// <summary>HTTP endpoints for searching active marketplace load snapshots by region, city, logistics hub, or PostGIS proximity.</summary>
internal static class MarketplaceEndpoints
{
    public static IEndpointRouteBuilder MapMarketplaceEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/marketplace")
            .WithTags("Marketplace - Published Loads");

        group.MapGet("/loads", async (
            Guid? originRegionId,
            Guid? originCityId,
            Guid? originHubId,
            Guid? destinationRegionId,
            Guid? destinationCityId,
            Guid? destinationHubId,
            decimal? nearLatitude,
            decimal? nearLongitude,
            decimal? radiusKm,
            string? currency,
            Guid? truckTypeId,
            string? pricingMode,
            int? page,
            int? pageSize,
            MarketplaceSearchService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var filters = new MarketplaceSearchFilters(
                originRegionId,
                originCityId,
                originHubId,
                destinationRegionId,
                destinationCityId,
                destinationHubId,
                nearLatitude,
                nearLongitude,
                radiusKm,
                currency,
                truckTypeId,
                pricingMode,
                page,
                pageSize);

            var result = await svc.SearchAsync(filters, ct);
            if (!result.IsSuccess)
            {
                return EndpointResultMapper.ToOk(
                    Hamoola.BuildingBlocks.Results.Result<IReadOnlyList<MarketplaceLoadSummaryDto>>.Failure(result.Error!),
                    http,
                    loc,
                    shared);
            }

            var (items, meta) = result.Value;
            var traceId = EndpointResultMapper.ResolveTraceId(http);
            return Results.Ok(ApiResponse<IReadOnlyList<MarketplaceLoadSummaryDto>>.Ok(items, meta: meta, traceId: traceId));
        })
        .WithName("SearchMarketplaceLoads")
        .WithSummary("Searches active published Marketplace loads with audience/phase visibility, L1->L2 region expansion, city/hub filters, and ST_DWithin geospatial proximity.")
        .Produces<ApiResponse<IReadOnlyList<MarketplaceLoadSummaryDto>>>(StatusCodes.Status200OK)
        .Produces<ApiResponse<IReadOnlyList<MarketplaceLoadSummaryDto>>>(StatusCodes.Status400BadRequest)
        .Produces<ApiResponse<IReadOnlyList<MarketplaceLoadSummaryDto>>>(StatusCodes.Status401Unauthorized)
        .Produces<ApiResponse<IReadOnlyList<MarketplaceLoadSummaryDto>>>(StatusCodes.Status403Forbidden);

        return endpoints;
    }
}
