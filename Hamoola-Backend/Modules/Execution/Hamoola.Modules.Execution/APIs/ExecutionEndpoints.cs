using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Execution.Application.Features.Claims;
using Hamoola.Modules.Execution.Application.Features.Execution;
using Hamoola.Modules.Execution.Application.Features.Ratings;
using Hamoola.Modules.Execution.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Execution.APIs;

internal static class ExecutionEndpoints
{
    public static void MapExecutionEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var exec = endpoints.MapGroup("/api/v1/execution")
            .WithTags("Execution — PH06-PH09 Dispatch, Tracking, ePOD & Claims");

        exec.MapGet("/my-assignments", async (
            string? status,
            string? search,
            int? page,
            int? pageSize,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await service.ListMyAssignmentsAsync(
                status, search, page is > 0 ? page.Value : 1, pageSize is > 0 ? pageSize.Value : 20, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<TripAssignmentSummaryDto>>.Ok(
                res.Value.Items, meta: res.Value.Meta, traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

        exec.MapGet("/fleet-snapshot", async (
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await service.GetMyFleetSnapshotAsync(ct), http, loc, shared));

        exec.MapGet("/loads/{loadId:guid}", async (
            Guid loadId,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.GetExecutionByLoadAsync(loadId, adminView: false, ct), http, loc, shared));

        exec.MapPost("/loads/{loadId:guid}/assign", async (
            Guid loadId,
            AssignDriverVehicleRequest request,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.AssignDriverAndVehicleAsync(loadId, request, ct), http, loc, shared));

        exec.MapPost("/loads/{loadId:guid}/milestones", async (
            Guid loadId,
            AdvanceMilestoneRequest request,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.AdvanceMilestoneAsync(loadId, request, ct), http, loc, shared));

        exec.MapPost("/loads/{loadId:guid}/exceptions", async (
            Guid loadId,
            ReportExecutionExceptionRequest request,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.ReportExceptionAsync(loadId, request, ct), http, loc, shared));

        exec.MapPost("/loads/{loadId:guid}/epod/files", async (
            Guid loadId,
            IFormFile file,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            await using var ms = new MemoryStream();
            await file.CopyToAsync(ms, ct);
            return EndpointResultMapper.ToCreated(
                await service.UploadEpodFileAsync(loadId, file.FileName, file.ContentType ?? "application/octet-stream", ms.ToArray(), ct),
                f => $"/api/v1/execution/loads/{loadId}/epod/files/{f.FileId}/download",
                http, loc, shared);
        }).DisableAntiforgery();

        exec.MapGet("/loads/{loadId:guid}/epod/files/{fileId:guid}/download", async (
            Guid loadId,
            Guid fileId,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await service.DownloadEpodFileAsync(loadId, fileId, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            var stream = res.Value!;
            return Results.File(stream.Content, stream.MimeType, stream.FileName);
        });

        exec.MapPost("/loads/{loadId:guid}/epod/submit", async (
            Guid loadId,
            SubmitDeliveryProofRequest request,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.SubmitDeliveryProofAsync(loadId, request, ct), http, loc, shared));

        exec.MapPost("/loads/{loadId:guid}/otp/regenerate", async (
            Guid loadId,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.RegenerateOwnerOtpAsync(loadId, ct), http, loc, shared));

        exec.MapPost("/loads/{loadId:guid}/delivery/confirm", async (
            Guid loadId,
            ConfirmShipperDeliveryRequest request,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.ConfirmDeliveryByShipperAsync(loadId, request, ct), http, loc, shared));

        exec.MapPost("/loads/{loadId:guid}/post-closure-claims", async (
            Guid loadId,
            FilePostClosureClaimRequest request,
            PostClosureClaimsService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await service.FileClaimAsync(loadId, request, ct),
                c => $"/api/v1/execution/admin/post-closure-claims/{c.ClaimId}",
                http, loc, shared));

        exec.MapPost("/post-closure-claims/{claimId:guid}/evidence", async (
            Guid claimId,
            IFormFile file,
            PostClosureClaimsService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            await using var ms = new MemoryStream();
            await file.CopyToAsync(ms, ct);
            return EndpointResultMapper.ToCreated(
                await service.UploadClaimEvidenceAsync(claimId, file.FileName, file.ContentType ?? "application/octet-stream", ms.ToArray(), ct),
                f => $"/api/v1/execution/post-closure-claims/{claimId}/evidence/{f.FileId}",
                http, loc, shared);
        }).DisableAntiforgery();

        exec.MapGet("/carriers/{providerAccountId:guid}/reliability", async (
            Guid providerAccountId,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.GetCarrierReliabilityAsync(providerAccountId, ct), http, loc, shared));

        exec.MapPost("/loads/{loadId:guid}/rating", async (
            Guid loadId,
            SubmitTripRatingRequest request,
            TripRatingsService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await service.SubmitRatingAsync(loadId, request, ct),
                r => $"/api/v1/execution/carriers/{r.RatedProviderAccountId}/ratings",
                http, loc, shared));

        exec.MapGet("/carriers/{providerAccountId:guid}/ratings", async (
            Guid providerAccountId,
            TripRatingsService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.GetCarrierRatingsSummaryAsync(providerAccountId, ct), http, loc, shared));

        // ── Admin Control Tower ───────────────────────────────────────────────
        var admin = exec.MapGroup("/admin").WithTags("Admin — Execution Control Tower & Claims");

        admin.MapGet("/executive-summary", async (
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.GetAdminExecutiveSummaryAsync(ct), http, loc, shared));

        admin.MapGet("/assignments", async (
            string? status,
            bool? exceptionsOnly,
            string? search,
            int? page,
            int? pageSize,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await service.ListAdminAssignmentsAsync(
                status, exceptionsOnly, search, page is > 0 ? page.Value : 1, pageSize is > 0 ? pageSize.Value : 20, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<TripAssignmentSummaryDto>>.Ok(
                res.Value.Items, meta: res.Value.Meta, traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

        admin.MapGet("/loads/{loadId:guid}", async (
            Guid loadId,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.GetExecutionByLoadAsync(loadId, adminView: true, ct), http, loc, shared));

        admin.MapPost("/loads/{loadId:guid}/exceptions/resolve", async (
            Guid loadId,
            ResolveExecutionExceptionRequest request,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.ResolveExceptionByAdminAsync(loadId, request, ct), http, loc, shared));

        admin.MapPost("/loads/{loadId:guid}/override-delivery", async (
            Guid loadId,
            AdminDeliveryOverrideRequest request,
            TripExecutionService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.OverrideDeliveryBySuperAdminAsync(loadId, request, ct), http, loc, shared));

        admin.MapGet("/post-closure-claims", async (
            string? status,
            string? search,
            int? page,
            int? pageSize,
            PostClosureClaimsService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await service.ListAdminClaimsAsync(
                status, search, page is > 0 ? page.Value : 1, pageSize is > 0 ? pageSize.Value : 20, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<PostClosureClaimDto>>.Ok(
                res.Value.Items, meta: res.Value.Meta, traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

        admin.MapGet("/post-closure-claims/{claimId:guid}", async (
            Guid claimId,
            PostClosureClaimsService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.GetAdminClaimByIdAsync(claimId, ct), http, loc, shared));

        admin.MapPost("/post-closure-claims/{claimId:guid}/investigate", async (
            Guid claimId,
            InvestigatePostClosureClaimRequest request,
            PostClosureClaimsService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.InvestigateClaimAsync(claimId, request, ct), http, loc, shared));

        admin.MapPost("/post-closure-claims/{claimId:guid}/decide", async (
            Guid claimId,
            DecidePostClosureClaimRequest request,
            PostClosureClaimsService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.DecideClaimAsync(claimId, request, ct), http, loc, shared));

        admin.MapGet("/ratings", async (
            string? moderationStatus,
            string? search,
            int? page,
            int? pageSize,
            TripRatingsService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await service.ListAdminRatingsAsync(
                moderationStatus, search, page is > 0 ? page.Value : 1, pageSize is > 0 ? pageSize.Value : 20, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<TripRatingDto>>.Ok(
                res.Value.Items, meta: res.Value.Meta, traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

        admin.MapPost("/ratings/{ratingId:guid}/moderate", async (
            Guid ratingId,
            ModerateTripRatingRequest request,
            TripRatingsService service,
            HttpContext http,
            IStringLocalizer<ExecutionResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.ModerateRatingAsync(ratingId, request, ct), http, loc, shared));
    }
}
