using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Marketplace.Application.Features.Bidding;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Application.Features.Operations;
using Hamoola.Modules.Marketplace.Resources;
using System.Globalization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Marketplace.APIs;

/// <summary>HTTP endpoints for searching active marketplace load snapshots and managing carrier bids.</summary>
internal static class MarketplaceEndpoints
{
    public static IEndpointRouteBuilder MapMarketplaceEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/marketplace")
            .WithTags("Marketplace - Published Loads & Bids");

        group.MapGet("/partner-dashboard-summary", async (
            MarketplaceDashboardSummaryService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetPartnerSummaryAsync(ct), http, loc, shared))
            .WithName("GetPartnerMarketplaceDashboardSummary")
            .WithSummary("Returns bounded real-time Marketplace opportunities, active bids, active awards, and disputes for PartnerWeb Dashboard.")
            .Produces<ApiResponse<PartnerMarketplaceDashboardSummaryDto>>(StatusCodes.Status200OK);

        group.MapGet("/loads", async (
            Guid? originRegionId,
            Guid? originCityId,
            Guid? originDistrictId,
            Guid? originHubId,
            Guid? destinationRegionId,
            Guid? destinationCityId,
            Guid? destinationDistrictId,
            Guid? destinationHubId,
            Guid? eitherEndCityId,
            decimal? radiusKm,
            Guid? radiusCityId,
            string? currency,
            Guid? cargoCategoryId,
            string? publicLoadNumber,
            Guid? truckTypeId,
            Guid? bodyTypeId,
            Guid? trailerTypeId,
            string? pricingMode,
            string? pickupDate,
            string? locationVisibility,
            decimal? minLat,
            decimal? maxLat,
            decimal? minLng,
            decimal? maxLng,
            bool? hasPhotos,
            string? sortBy,
            int? page,
            int? pageSize,
            MarketplaceSearchService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            if (http.Request.Query.ContainsKey("nearLatitude") || http.Request.Query.ContainsKey("nearLongitude"))
            {
                var rawCoordTraceId = EndpointResultMapper.ResolveTraceId(http);
                return Results.BadRequest(ApiResponse<object>.Fail(
                    "Marketplace.Search.RawCoordinatesDisabled",
                    loc["Marketplace.Search.RawCoordinatesDisabled"].Value,
                    traceId: rawCoordTraceId));
            }

            DateOnly? parsedPickupDate = null;
            if (!string.IsNullOrWhiteSpace(pickupDate))
            {
                if (!DateOnly.TryParseExact(pickupDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
                {
                    var invalidDateTraceId = EndpointResultMapper.ResolveTraceId(http);
                    return Results.BadRequest(ApiResponse<object>.Fail(
                        "Marketplace.Search.InvalidPickupDate",
                        loc["Marketplace.Search.InvalidPickupDate"].Value,
                        traceId: invalidDateTraceId));
                }

                parsedPickupDate = date;
            }

            var filters = new MarketplaceSearchFilters(
                OriginRegionId: originRegionId,
                OriginCityId: originCityId,
                OriginDistrictId: originDistrictId,
                OriginHubId: originHubId,
                DestinationRegionId: destinationRegionId,
                DestinationCityId: destinationCityId,
                DestinationDistrictId: destinationDistrictId,
                DestinationHubId: destinationHubId,
                RadiusKm: radiusKm,
                Currency: currency,
                TruckTypeId: truckTypeId,
                PricingMode: pricingMode,
                Page: page,
                PageSize: pageSize,
                PickupDate: parsedPickupDate,
                RadiusCityId: radiusCityId,
                BodyTypeId: bodyTypeId,
                TrailerTypeId: trailerTypeId,
                LocationVisibility: locationVisibility,
                CargoCategoryId: cargoCategoryId,
                PublicLoadNumber: publicLoadNumber,
                EitherEndCityId: eitherEndCityId,
                MinLat: minLat,
                MaxLat: maxLat,
                MinLng: minLng,
                MaxLng: maxLng,
                HasPhotos: hasPhotos,
                SortBy: sortBy);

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
        .WithSummary("Searches visible published Marketplace loads with route, equipment, pricing, local pickup date, and city-centered proximity filters.")
        .Produces<ApiResponse<IReadOnlyList<MarketplaceLoadSummaryDto>>>(StatusCodes.Status200OK)
        .Produces<ApiResponse<IReadOnlyList<MarketplaceLoadSummaryDto>>>(StatusCodes.Status400BadRequest)
        .Produces<ApiResponse<IReadOnlyList<MarketplaceLoadSummaryDto>>>(StatusCodes.Status401Unauthorized)
        .Produces<ApiResponse<IReadOnlyList<MarketplaceLoadSummaryDto>>>(StatusCodes.Status403Forbidden);

        group.MapGet("/loads/{publishingCycleId:guid}", async (
            Guid publishingCycleId,
            MarketplaceSearchService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.GetPublishedLoadDetailsAsync(publishingCycleId, ct),
                http,
                loc,
                shared))
            .WithName("GetMarketplaceLoadDetails")
            .WithSummary("Returns the authenticated carrier's safe public projection for one currently visible published load.")
            .Produces<ApiResponse<MarketplaceLoadSummaryDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<MarketplaceLoadSummaryDto>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<MarketplaceLoadSummaryDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<MarketplaceLoadSummaryDto>>(StatusCodes.Status404NotFound);

        group.MapPost("/cycles/{publishingCycleId:guid}/bids", async (
            Guid publishingCycleId,
            SubmitBidRequest request,
            BiddingService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.SubmitBidAsync(publishingCycleId, request, ct),
                b => $"/api/v1/marketplace/bids/{b.BidId}",
                http,
                loc,
                shared))
            .WithName("SubmitMarketplaceBid")
            .WithSummary("Submits a competitive OpenBidding offer with eligibility, vehicle, anti-sniping, and idempotency checks.")
            .Produces<ApiResponse<BidDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<BidDto>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<BidDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<BidDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<BidDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPatch("/bids/{bidId:guid}", async (
            Guid bidId,
            ReviseBidRequest request,
            BiddingService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReviseBidAsync(bidId, request, ct), http, loc, shared))
            .WithName("ReviseMarketplaceBid")
            .WithSummary("Revises a Pending bid with BidVersion optimistic concurrency and appends an immutable BidRevisionHistory record.")
            .Produces<ApiResponse<BidDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<BidDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<BidDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<BidDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPost("/bids/{bidId:guid}/withdraw", async (
            Guid bidId,
            WithdrawBidRequest request,
            BiddingService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.WithdrawBidAsync(bidId, request, ct), http, loc, shared))
            .WithName("WithdrawMarketplaceBid")
            .WithSummary("Withdraws a Pending bid (allowed during Published or Suspended cycle states prior to cutoff).")
            .Produces<ApiResponse<BidDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<BidDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<BidDto>>(StatusCodes.Status409Conflict);

        group.MapGet("/my-bids", async (
            string? status,
            BiddingService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListMyBidsAsync(status, ct), http, loc, shared))
            .WithName("ListMyMarketplaceBids")
            .WithSummary("Lists the authenticated carrier's submitted bids together with their own revision history.")
            .Produces<ApiResponse<IReadOnlyList<BidDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<BidDto>>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<IReadOnlyList<BidDto>>>(StatusCodes.Status403Forbidden);

        return endpoints;
    }
}
