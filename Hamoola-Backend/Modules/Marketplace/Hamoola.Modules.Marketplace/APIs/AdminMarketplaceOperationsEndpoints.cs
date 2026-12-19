using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Marketplace.Application.Features.Operations;
using Hamoola.Modules.Marketplace.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Marketplace.APIs;

/// <summary>AdminWeb operational moderation endpoints for published loads, holds, and publishing cycles.</summary>
internal static class AdminMarketplaceOperationsEndpoints
{
    public static IEndpointRouteBuilder MapAdminMarketplaceOperationsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/admin/operations/loads-marketplace")
            .WithTags("Admin Operations - Loads & Marketplace");

        group.MapGet("/loads", async (
            AdminMarketplaceOperationsService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListLoadsAsync(ct), http, loc, shared))
            .WithName("AdminListOperationalLoads")
            .WithSummary("Lists operational loads with active holds, publishing cycles, attachments, and status history.")
            .Produces<ApiResponse<IReadOnlyList<AdminLoadOperationRecordDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<AdminLoadOperationRecordDto>>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<IReadOnlyList<AdminLoadOperationRecordDto>>>(StatusCodes.Status403Forbidden);

        group.MapGet("/loads/{loadId:guid}", async (
            Guid loadId,
            AdminMarketplaceOperationsService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetLoadDetailsAsync(loadId, ct), http, loc, shared))
            .WithName("AdminGetOperationalLoadDetails")
            .WithSummary("Retrieves full moderation details for a single operational load.")
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status404NotFound);

        group.MapPost("/loads/{loadId:guid}/holds", async (
            Guid loadId,
            PlaceLoadHoldRequest request,
            AdminMarketplaceOperationsService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.PlaceHoldAsync(loadId, request, ct), http, loc, shared))
            .WithName("AdminPlaceLoadHold")
            .WithSummary("Places a role-scoped Operational or Financial hold on a load and suspends its active publishing cycle.")
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status409Conflict);

        group.MapPost("/loads/{loadId:guid}/holds/{holdId:guid}/lift", async (
            Guid loadId,
            Guid holdId,
            LiftLoadHoldRequest request,
            AdminMarketplaceOperationsService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.LiftHoldAsync(loadId, holdId, request, ct), http, loc, shared))
            .WithName("AdminLiftLoadHold")
            .WithSummary("Lifts an active hold and resumes the load/cycle only when no other active holds remain.")
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status409Conflict);

        group.MapPost("/loads/{loadId:guid}/cycles/{publishingCycleId:guid}/close", async (
            Guid loadId,
            Guid publishingCycleId,
            CloseCycleByAdminRequest request,
            AdminMarketplaceOperationsService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.CloseCycleByAdminAsync(loadId, publishingCycleId, request, ct),
                http, loc, shared))
            .WithName("AdminClosePublishingCycle")
            .WithSummary("Administratively closes an active or suspended publishing cycle (ClosedByAdmin) with CycleVersion concurrency.")
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status409Conflict);

        group.MapPost("/loads/{loadId:guid}/bids/{bidId:guid}/disqualify", async (
            Guid loadId,
            Guid bidId,
            DisqualifyBidRequest request,
            AdminMarketplaceOperationsService svc,
            HttpContext http,
            IStringLocalizer<MarketplaceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.DisqualifyBidAsync(loadId, bidId, request, ct),
                http, loc, shared))
            .WithName("AdminDisqualifyBid")
            .WithSummary("Disqualifies an offending Pending bid (DisqualifiedByAdmin) with BidVersion optimistic concurrency.")
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<AdminLoadOperationRecordDto>>(StatusCodes.Status409Conflict);

        return endpoints;
    }
}
