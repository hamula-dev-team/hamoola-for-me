using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;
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

        group.MapGet("/dashboard-summary", async (
            ShipperDashboardSummaryService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetSummaryAsync(ct), http, loc, shared))
            .WithName("GetShipperDashboardSummary")
            .WithSummary("Returns bounded real-time load counts and recent loads for the ShipperWeb dashboard.")
            .Produces<ApiResponse<ShipperDashboardSummaryDto>>(StatusCodes.Status200OK);

        group.MapGet("/batches", async (
            BulkLoadCreationService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListMyBatchesAsync(ct), http, loc, shared))
            .WithName("ListLoadCreationBatches")
            .WithSummary("Lists the authenticated owner's PH01 Bulk Load Creation batches with per-status counters.")
            .Produces<ApiResponse<IReadOnlyList<BulkBatchSummaryDto>>>(StatusCodes.Status200OK);

        group.MapPost("/bulk-drafts", async (
            BulkCreateDraftsRequest request,
            BulkLoadCreationService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var idemHeader = http.Request.Headers["Idempotency-Key"].FirstOrDefault();
            return EndpointResultMapper.ToCreated(
                await svc.BulkCreateDraftsAsync(request, idemHeader, ct),
                r => $"/api/v1/transport-requests/loads?batchId={r.CreationBatchId}",
                http,
                loc,
                shared);
        })
            .WithName("BulkCreateLoadDrafts")
            .WithSummary("Atomically creates 1..N independent draft loads (PH01 Bulk Load Creation) with Idempotency-Key + PayloadHash guard and physical attachment copying.")
            .Produces<ApiResponse<BulkCreateDraftsResultDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<BulkCreateDraftsResultDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<BulkCreateDraftsResultDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapGet("/", async (
            string? status,
            string? search,
            string? sortBy,
            int? page,
            int? pageSize,
            Guid? batchId,
            string? loadSource,
            LoadDraftsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.ListAsync(status, search, sortBy, page, pageSize, ct, batchId, loadSource),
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

        group.MapPost("/{loadId:guid}/duplicate", async (
            Guid loadId,
            LoadDraftsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.DuplicateDraftAsync(loadId, ct),
                d => $"/api/v1/transport-requests/loads/{d.LoadId}",
                http,
                loc,
                shared))
            .WithName("DuplicateLoadDraft")
            .WithSummary("Creates an independent Draft copy of a load including locations, items, handling rules, and physical attachment copies.")
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<LoadDetailDto>>(StatusCodes.Status404NotFound)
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

        group.MapPut("/{loadId:guid}/items", async (
            Guid loadId,
            ReplaceLoadItemsRequest request,
            LoadDraftsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReplaceItemsAsync(loadId, request, ct), http, loc, shared))
            .WithName("ReplaceLoadItems")
            .WithSummary("Replaces cargo item lines on a Draft load with packaging validation and weight aggregation.")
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

        group.MapGet("/{loadId:guid}/marketplace-overview", async (
            Guid loadId,
            PublishLoadService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetMarketplaceOverviewAsync(loadId, ct), http, loc, shared))
            .WithName("GetLoadMarketplaceOverview")
            .WithSummary("Retrieves owner-only marketplace cycle status, active holds, and bids with BidRevisionHistory strictly masked.")
            .Produces<ApiResponse<OwnerMarketplaceOverviewDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<OwnerMarketplaceOverviewDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<OwnerMarketplaceOverviewDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<OwnerMarketplaceOverviewDto>>(StatusCodes.Status409Conflict);

        group.MapPost("/{loadId:guid}/close-bidding", async (
            Guid loadId,
            CloseLoadBiddingRequest request,
            PublishLoadService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.CloseBiddingAsync(loadId, request, ct), http, loc, shared))
            .WithName("CloseLoadBidding")
            .WithSummary("Manually closes OpenBidding on the active publishing cycle (BiddingClosed) with CycleVersion concurrency protection.")
            .Produces<ApiResponse<OwnerCycleStatusResult>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<OwnerCycleStatusResult>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<OwnerCycleStatusResult>>(StatusCodes.Status409Conflict);

        group.MapPost("/{loadId:guid}/republish", async (
            Guid loadId,
            PublishLoadRequest request,
            PublishLoadService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.RepublishAsync(loadId, request, ct), http, loc, shared))
            .WithName("RepublishLoad")
            .WithSummary("Explicitly republishes a load into a new publishing cycle after BiddingExpired, BiddingClosed, or ClosedByAdmin when no active holds exist.")
            .Produces<ApiResponse<PublishLoadResponseDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<PublishLoadResponseDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<PublishLoadResponseDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<PublishLoadResponseDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapGet("/{loadId:guid}/dispatch-documents", async (
            Guid loadId,
            LoadAttachmentsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetDispatchDocumentsAsync(loadId, ct), http, loc, shared))
            .WithName("GetLoadDispatchDocuments")
            .WithSummary("Returns dispatch document requirements (from immutable publish snapshot or safe legacy mode) and upload/replace eligibility.")
            .Produces<ApiResponse<LoadDispatchDocumentsDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<LoadDispatchDocumentsDto>>(StatusCodes.Status403Forbidden);

        group.MapGet("/{loadId:guid}/attachments", async (
            Guid loadId,
            LoadAttachmentsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(loadId, ct), http, loc, shared))
            .WithName("ListLoadAttachments")
            .WithSummary("Lists visible cargo photos and owner/admin supporting documents for a load.")
            .Produces<ApiResponse<IReadOnlyList<LoadAttachmentDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<LoadAttachmentDto>>>(StatusCodes.Status403Forbidden);

        group.MapPost("/{loadId:guid}/attachments", async (
            Guid loadId,
            HttpRequest httpReq,
            LoadAttachmentsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            if (!httpReq.HasFormContentType)
            {
                return EndpointResultMapper.ToOk(
                    Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.AttachmentMultipartRequired", ErrorKind.Validation)),
                    http, loc, shared);
            }

            var form = await httpReq.ReadFormAsync(ct);
            var file = form.Files.GetFile("file") ?? form.Files.FirstOrDefault();
            if (file is null || file.Length <= 0)
            {
                return EndpointResultMapper.ToOk(
                    Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.AttachmentEmptyOrInvalidName", ErrorKind.Validation)),
                    http, loc, shared);
            }

            if (file.Length > 26_214_400)
            {
                return EndpointResultMapper.ToOk(
                    Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.AttachmentSizeExceeded", ErrorKind.Unprocessable)),
                    http, loc, shared);
            }

            await using var ms = new MemoryStream((int)file.Length);
            await file.CopyToAsync(ms, ct);
            var category = form["attachmentCategory"].ToString();
            Guid? docTypeId = Guid.TryParse(form["documentTypeId"].ToString(), out var parsedDocId) ? parsedDocId : null;
            var customDocName = form["customDocumentTypeName"].ToString();

            var res = await svc.UploadAsync(
                loadId,
                new UploadLoadAttachmentCommand(category, docTypeId, customDocName, file.FileName, ms.ToArray()),
                ct);

            return res.IsSuccess
                ? EndpointResultMapper.ToCreated(res, a => $"/api/v1/transport-requests/loads/{loadId}/attachments/{a.AttachmentId}", http, loc, shared)
                : EndpointResultMapper.ToOk(res, http, loc, shared);
        })
        .DisableAntiforgery()
        .WithName("UploadLoadAttachment")
        .WithSummary("Uploads a CargoPhoto or SupportingDocument with magic-byte verification, SHA-256 deduplication, and governance limits.")
        .Produces<ApiResponse<LoadAttachmentDto>>(StatusCodes.Status201Created)
        .Produces<ApiResponse<LoadAttachmentDto>>(StatusCodes.Status409Conflict)
        .Produces<ApiResponse<LoadAttachmentDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPost("/{loadId:guid}/attachments/{attachmentId:guid}/replace", async (
            Guid loadId,
            Guid attachmentId,
            HttpRequest httpReq,
            LoadAttachmentsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            if (!httpReq.HasFormContentType)
            {
                return EndpointResultMapper.ToOk(
                    Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.AttachmentMultipartRequired", ErrorKind.Validation)),
                    http, loc, shared);
            }

            var form = await httpReq.ReadFormAsync(ct);
            var file = form.Files.GetFile("file") ?? form.Files.FirstOrDefault();
            if (file is null || file.Length <= 0)
            {
                return EndpointResultMapper.ToOk(
                    Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.AttachmentEmptyOrInvalidName", ErrorKind.Validation)),
                    http, loc, shared);
            }

            if (file.Length > 26_214_400)
            {
                return EndpointResultMapper.ToOk(
                    Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.AttachmentSizeExceeded", ErrorKind.Unprocessable)),
                    http, loc, shared);
            }

            await using var ms = new MemoryStream((int)file.Length);
            await file.CopyToAsync(ms, ct);
            var customDocName = form["customDocumentTypeName"].ToString();
            var expectedRowVersion = form["expectedLoadRowVersion"].ToString();

            var res = await svc.ReplaceAsync(
                loadId,
                attachmentId,
                new UploadLoadAttachmentCommand("SupportingDocument", null, customDocName, file.FileName, ms.ToArray()),
                string.IsNullOrWhiteSpace(expectedRowVersion) ? null : expectedRowVersion,
                ct);

            return EndpointResultMapper.ToOk(res, http, loc, shared);
        })
        .DisableAntiforgery()
        .WithName("ReplaceLoadAttachment")
        .WithSummary("Safely replaces an existing SupportingDocument atomically without losing the previous file on failure; respects LegalHold and row lock.")
        .Produces<ApiResponse<LoadAttachmentDto>>(StatusCodes.Status200OK)
        .Produces<ApiResponse<LoadAttachmentDto>>(StatusCodes.Status403Forbidden)
        .Produces<ApiResponse<LoadAttachmentDto>>(StatusCodes.Status409Conflict)
        .Produces<ApiResponse<LoadAttachmentDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPatch("/{loadId:guid}/attachments/{attachmentId:guid}", async (
            Guid loadId,
            Guid attachmentId,
            UpdateLoadAttachmentRequest request,
            LoadAttachmentsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateMetadataAsync(loadId, attachmentId, request, ct), http, loc, shared))
            .WithName("UpdateLoadAttachmentMetadata")
            .WithSummary("Updates optional custom document name or display order for a Draft attachment.")
            .Produces<ApiResponse<LoadAttachmentDto>>(StatusCodes.Status200OK);

        group.MapDelete("/{loadId:guid}/attachments/{attachmentId:guid}", async (
            Guid loadId,
            Guid attachmentId,
            LoadAttachmentsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.DeleteAsync(loadId, attachmentId, ct), http, loc, shared))
            .WithName("DeleteLoadAttachment")
            .WithSummary("Soft-deletes a Draft attachment and cleans up its vault object.")
            .Produces<ApiResponse<AttachmentDeletionResultDto>>(StatusCodes.Status200OK);

        group.MapGet("/{loadId:guid}/attachments/{attachmentId:guid}/content", async (
            Guid loadId,
            Guid attachmentId,
            bool? download,
            LoadAttachmentsService svc,
            HttpContext http,
            IStringLocalizer<TransportRequestsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await svc.GetContentAsync(loadId, attachmentId, ct);
            if (!res.IsSuccess)
            {
                return EndpointResultMapper.ToOk(Result<bool>.Failure(res.Error!), http, loc, shared);
            }
            var content = res.Value!;
            http.Response.Headers["X-Content-Type-Options"] = "nosniff";
            http.Response.Headers["Cache-Control"] = "private, no-store";
            var disposition = new Microsoft.Net.Http.Headers.ContentDispositionHeaderValue(
                download == true || content.ForceAttachment ? "attachment" : "inline");
            try
            {
                disposition.SetHttpFileName(content.FileName);
            }
            catch (FormatException)
            {
                disposition.SetHttpFileName("attachment");
            }
            http.Response.Headers.ContentDisposition = disposition.ToString();
            return Results.Stream(content.Stream, content.MimeType, enableRangeProcessing: true);
        })
        .WithName("GetLoadAttachmentContent")
        .WithSummary("Streams attachment binary content with strict CargoPhoto vs pre-escrow SupportingDocument access control.")
        .Produces(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status403Forbidden)
        .Produces(StatusCodes.Status404NotFound);

        return endpoints;
    }
}
