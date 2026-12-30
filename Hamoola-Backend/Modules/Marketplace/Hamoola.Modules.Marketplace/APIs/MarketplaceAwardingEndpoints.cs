using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Marketplace.Application.Features.Awarding;
using Hamoola.Modules.Marketplace.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Marketplace.APIs;

internal static class MarketplaceAwardingEndpoints
{
    public static void MapMarketplaceAwardingEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var awards = endpoints.MapGroup("/api/v1/marketplace")
            .WithTags("Marketplace — Awarding, Reversals & Disputes");

        awards.MapPost("/cycles/{publishingCycleId:guid}/bids/{bidId:guid}/accept", async (
            Guid publishingCycleId,
            Guid bidId,
            AcceptBidRequest request,
            AwardingService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await service.AcceptBidAsync(publishingCycleId, bidId, request, ct),
                x => $"/api/v1/marketplace/loads/{x.LoadId}/award",
                http, loc, shared));

        awards.MapPost("/cycles/{publishingCycleId:guid}/bids/{bidId:guid}/reject", async (
            Guid publishingCycleId,
            Guid bidId,
            RejectBidRequest request,
            AwardingService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.RejectBidByOwnerAsync(publishingCycleId, bidId, request, ct),
                http, loc, shared))
            .WithName("RejectMarketplaceBid")
            .WithSummary("Allows the load owner to manually reject a single Pending bid on an OpenBidding cycle.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<bool>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<bool>>(StatusCodes.Status409Conflict);

        awards.MapPost("/cycles/{publishingCycleId:guid}/instant-book", async (
            Guid publishingCycleId,
            InstantBookRequest request,
            AwardingService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await service.InstantBookAsync(publishingCycleId, request, ct),
                x => $"/api/v1/marketplace/loads/{x.LoadId}/award",
                http, loc, shared));

        awards.MapGet("/loads/{loadId:guid}/award", async (
            Guid loadId,
            AwardingService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.GetActiveAwardByLoadAsync(loadId, ct),
                http, loc, shared));

        awards.MapGet("/awards/{awardId:guid}/operational-locations", async (
            Guid awardId,
            AwardingService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.GetOperationalLocationsByAwardAsync(awardId, ct),
                http, loc, shared))
            .WithName("GetAwardOperationalLocations")
            .WithSummary("Reveals exact operational stop coordinates, address, landmark notes, and contacts exclusively to authorized parties of an ActiveEscrowFunded award.")
            .Produces<ApiResponse<OperationalLocationRevealDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<OperationalLocationRevealDto>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<OperationalLocationRevealDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<OperationalLocationRevealDto>>(StatusCodes.Status404NotFound);

        awards.MapGet("/awards", async (
            string? status,
            int? page,
            int? pageSize,
            AwardingService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var resolvedPage = page is > 0 ? page.Value : 1;
            var resolvedPageSize = pageSize is > 0 ? pageSize.Value : 20;
            var res = await service.ListMyAwardsAsync(status, resolvedPage, resolvedPageSize, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<LoadAwardDto>>.Ok(
                res.Value.Items, meta: res.Value.Meta, traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

        awards.MapPost("/awards/{awardId:guid}/reversals", async (
            Guid awardId,
            SubmitReversalRequest request,
            ReversalsAndDisputesService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await service.SubmitReversalAsync(awardId, request, ct),
                x => $"/api/v1/marketplace/reversals/{x.ReversalRequestId}",
                http, loc, shared));

        awards.MapPost("/reversals/{reversalRequestId:guid}/respond", async (
            Guid reversalRequestId,
            RespondReversalRequest request,
            ReversalsAndDisputesService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.RespondToReversalAsync(reversalRequestId, request, ct),
                http, loc, shared));

        awards.MapGet("/reversals", async (
            string? status,
            int? page,
            int? pageSize,
            ReversalsAndDisputesService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var resolvedPage = page is > 0 ? page.Value : 1;
            var resolvedPageSize = pageSize is > 0 ? pageSize.Value : 20;
            var res = await service.ListReversalsAsync(status, resolvedPage, resolvedPageSize, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<LoadReversalRequestDto>>.Ok(
                res.Value.Items, meta: res.Value.Meta, traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

        awards.MapPost("/disputes", async (
            OpenDisputeRequest request,
            ReversalsAndDisputesService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await service.OpenDisputeAsync(request, ct),
                x => $"/api/v1/marketplace/disputes/{x.DisputeId}",
                http, loc, shared));

        awards.MapGet("/disputes", async (
            string? status,
            int? page,
            int? pageSize,
            ReversalsAndDisputesService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var resolvedPage = page is > 0 ? page.Value : 1;
            var resolvedPageSize = pageSize is > 0 ? pageSize.Value : 20;
            var res = await service.ListDisputesAsync(status, resolvedPage, resolvedPageSize, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<LoadDisputeDto>>.Ok(
                res.Value.Items, meta: res.Value.Meta, traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

        var adminOps = endpoints.MapGroup("/api/v1/admin/operations")
            .WithTags("Admin Operations — Reversals & Disputes");

        adminOps.MapPost("/reversals/{reversalRequestId:guid}/triage", async (
            Guid reversalRequestId,
            AdminTriageReversalRequest request,
            ReversalsAndDisputesService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.TriageReversalByAdminAsync(reversalRequestId, request, ct),
                http, loc, shared));

        adminOps.MapPost("/reversals/{reversalRequestId:guid}/decide", async (
            Guid reversalRequestId,
            SuperAdminDecideReversalRequest request,
            ReversalsAndDisputesService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.DecideReversalBySuperAdminAsync(reversalRequestId, request, ct),
                http, loc, shared));

        adminOps.MapPost("/disputes/{disputeId:guid}/recommend", async (
            Guid disputeId,
            AdminRecommendDisputeRequest request,
            ReversalsAndDisputesService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.RecommendDisputeByAdminAsync(disputeId, request, ct),
                http, loc, shared));

        adminOps.MapPost("/disputes/{disputeId:guid}/resolve", async (
            Guid disputeId,
            SuperAdminResolveDisputeRequest request,
            ReversalsAndDisputesService service,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.ResolveDisputeBySuperAdminAsync(disputeId, request, ct),
                http, loc, shared));
    }
}
