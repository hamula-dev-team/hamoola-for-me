using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Publishing;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.TransportRequests.APIs;

/// <summary>HTTP endpoints for shipper/partner load drafts, locations, and marketplace publishing.</summary>
internal static class TransportRequestsEndpoints
{
    public static IEndpointRouteBuilder MapTransportRequestsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/transport-requests/loads")
            .WithTags("TransportRequests - Loads");

        group.MapGet("/", async (
            string? status,
            string? search,
            string? sortBy,
            int? page,
            int? pageSize,
            LoadDraftsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.ListAsync(status, search, sortBy, page, pageSize, ct),
                http,
                loc,
                shared))
            .WithName("ListLoads")
            .WithSummary("Lists the authenticated owner's loads and drafts with filtering, search, sorting, and pagination.")
            .Produces<ApiResponse<PagedLoadsDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<PagedLoadsDto>>(StatusCodes.Status401Unauthorized);

        group.MapPost("/drafts", async (
            UpsertLoadDraftRequest request,
            LoadDraftsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateDraftAsync(request, ct),
                d => $"/api/v1/transport-requests/loads/{d.LoadId}",
                http,
                loc,
                shared))
            .WithName("CreateLoadDraft")
            .WithSummary("Creates a load draft with validated multi-level route stops (Cities, Districts, Logistics Hubs, or ExactPin+Region).")
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapGet("/{loadId:guid}", async (
            Guid loadId,
            bool? draftOnly,
            LoadDraftsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetByIdAsync(loadId, draftOnly ?? false, ct), http, loc, shared))
            .WithName("GetLoadById")
            .WithSummary("Retrieves a load and its ordered pickup/dropoff locations for the owner or admin.")
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status409Conflict);

        group.MapPut("/{loadId:guid}", async (
            Guid loadId,
            UpsertLoadDraftRequest request,
            LoadDraftsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateDraftAsync(loadId, request, ct), http, loc, shared))
            .WithName("UpdateLoadDraft")
            .WithSummary("Updates a Draft load and optionally replaces its route stops with optimistic concurrency.")
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapDelete("/{loadId:guid}", async (
            Guid loadId,
            string? rowVersion,
            string? reason,
            LoadDraftsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.DeleteDraftAsync(loadId, rowVersion, reason, ct), http, loc, shared))
            .WithName("DeleteLoadDraft")
            .WithSummary("Soft-deletes a Draft load prior to publishing (Owner-only).")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<bool>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<bool>>(StatusCodes.Status409Conflict);

        group.MapPut("/{loadId:guid}/locations", async (
            Guid loadId,
            ReplaceLoadLocationsRequest request,
            LoadDraftsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReplaceLocationsAsync(loadId, request, ct), http, loc, shared))
            .WithName("ReplaceLoadLocations")
            .WithSummary("Replaces ordered pickup and dropoff stops on a Draft load with optimistic concurrency control.")
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPost("/{loadId:guid}/publish", async (
            Guid loadId,
            PublishLoadRequest request,
            PublishLoadService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.PublishAsync(loadId, request, ct), http, loc, shared))
            .WithName("PublishLoad")
            .WithSummary("Publishes a verified Draft load into an immutable Marketplace snapshot and queues CustomLocationSuggestedV1 Outbox events.")
            .Produces<ApiResponse<PublishLoadResponseDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<PublishLoadResponseDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<PublishLoadResponseDto>>(StatusCodes.Status422UnprocessableEntity);

        return endpoints;
    }
}
