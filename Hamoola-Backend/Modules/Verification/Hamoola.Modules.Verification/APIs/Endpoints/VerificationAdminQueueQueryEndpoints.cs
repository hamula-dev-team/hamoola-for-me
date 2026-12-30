using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Application.Features.AdminQueue;
using Hamoola.Modules.Verification.Domain;
using Hamoola.Modules.Verification.Resources;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Verification.APIs.Endpoints;

internal static class VerificationAdminQueueQueryEndpoints
{
    /// <summary>Request payload for releasing an active claim back to the verification queue.</summary>
    public sealed record ReturnRequestBody(
        int? AssignmentVersion,
        bool VoluntaryClose = false);

    public static void MapVerificationAdminQueueQueryRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/verification/admin/requests")
            .WithTags("Verification - Admin Queue");

        var viewQueuePolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}verification.view";
        var manageVerificationPolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}verification.manage";
        var superAdminPolicy = HamoolaAuthConstants.PolicyAdminSuperAdmin;

        group.MapGet("/stream", async (
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IVerificationQueueRealtimeStream realtimeStream,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            if (staffId == Guid.Empty)
            {
                return Results.Unauthorized();
            }

            if (!realtimeStream.TrySubscribe(staffId, out var subscriptionId, out var reader))
            {
                httpContext.Response.Headers.RetryAfter = "5";
                return Results.Json(
                    ApiResponse.Fail(
                        "Verification.AdminQueue.SseLimitExceeded",
                        "Too many active real-time queue stream connections for this staff member.",
                        traceId: EndpointResultMapper.ResolveTraceId(httpContext)),
                    statusCode: StatusCodes.Status429TooManyRequests);
            }

            httpContext.Response.Headers.ContentType = "text/event-stream; charset=utf-8";
            httpContext.Response.Headers.CacheControl = "no-cache, no-transform";
            httpContext.Response.Headers["X-Accel-Buffering"] = "no";

            try
            {
                await httpContext.Response.WriteAsync(": connected\n\n", cancellationToken);
                await httpContext.Response.Body.FlushAsync(cancellationToken);

                while (!cancellationToken.IsCancellationRequested)
                {
                    using var keepaliveCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                    keepaliveCts.CancelAfter(TimeSpan.FromSeconds(20));

                    try
                    {
                        var reason = await reader.ReadAsync(keepaliveCts.Token);
                        var payload = JsonSerializer.Serialize(new { reason });
                        await httpContext.Response.WriteAsync(
                            $"event: queue_changed\ndata: {payload}\n\n",
                            cancellationToken);
                        await httpContext.Response.Body.FlushAsync(cancellationToken);
                    }
                    catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
                    {
                        await httpContext.Response.WriteAsync(": keepalive\n\n", cancellationToken);
                        await httpContext.Response.Body.FlushAsync(cancellationToken);
                    }
                }
            }
            catch (OperationCanceledException)
            {
                // Client disconnected normally
            }
            finally
            {
                realtimeStream.Unsubscribe(subscriptionId);
            }

            return Results.Empty;
        })
        .WithSummary("Streams real-time queue change notifications (SSE) to active Verification Center sessions.")
        .RequireAuthorization(viewQueuePolicy);

        group.MapGet("/summary", async (
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IAuthorizationService authorizationService,
            GetAdminVerificationQueueSummaryHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var isSuperAdmin = (await authorizationService.AuthorizeAsync(httpContext.User, superAdminPolicy)).Succeeded;
            var result = await handler.HandleAsync(staffId, isSuperAdmin, cancellationToken);
            return result.ToHttpResult(VerificationErrors.AdminQueueSummarySuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Returns queue tab counters and active review policy settings for the caller.")
        .RequireAuthorization(viewQueuePolicy);

        group.MapGet("/", async (
            string? status,
            string? requestType,
            string? scope,
            string? pathway,
            int? page,
            int? pageSize,
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IAuthorizationService authorizationService,
            ListAdminVerificationRequestsHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var isSuperAdmin = (await authorizationService.AuthorizeAsync(httpContext.User, superAdminPolicy)).Succeeded;
            var result = await handler.HandleAsync(
                status,
                requestType,
                scope,
                pathway,
                staffId,
                isSuperAdmin,
                page ?? 1,
                pageSize ?? 50,
                cancellationToken);
            return result.ToHttpResult(VerificationErrors.AdminQueueListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Lists verification queue requests with FIFO ordering and pagination (AVAILABLE, MINE, TEAM, REJECTED, HISTORY).")
        .RequireAuthorization(viewQueuePolicy);

        group.MapGet("/{requestId:guid}", async (
            Guid requestId,
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IAuthorizationService authorizationService,
            GetAdminVerificationRequestDetailHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var isSuperAdmin = (await authorizationService.AuthorizeAsync(httpContext.User, superAdminPolicy)).Succeeded;
            var result = await handler.HandleAsync(requestId, staffId, isSuperAdmin, cancellationToken);
            return result.ToHttpResult(VerificationErrors.AdminQueueGetDetailSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Gets full details for a single verification request with colleague isolation enforced.")
        .RequireAuthorization(viewQueuePolicy);

        group.MapPost("/{requestId:guid}/pick", async (
            Guid requestId,
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IAuthorizationService authorizationService,
            PickVerificationRequestHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var isSuperAdmin = (await authorizationService.AuthorizeAsync(httpContext.User, superAdminPolicy)).Succeeded;
            var result = await handler.HandleAsync(new PickVerificationCommand(requestId, staffId), isSuperAdmin, cancellationToken);
            return result.ToHttpResult(VerificationErrors.AdminQueuePickSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Claims an available verification request exclusively for review with bounded lease.")
        .RequireAuthorization(manageVerificationPolicy);

        group.MapPost("/notices/{requestId:guid}/acknowledge", async (
            Guid requestId,
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            AcknowledgeStaffQueueNoticeHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(staffId, requestId, cancellationToken);
            return result.ToHttpResult(VerificationErrors.AdminQueueNoticeAckSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Dismisses a pending queue revocation or timeout notice for the signed-in officer.")
        .RequireAuthorization(viewQueuePolicy);

        group.MapPost("/{requestId:guid}/return", async (
            Guid requestId,
            ReturnRequestBody? body,
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IAuthorizationService authorizationService,
            ReturnVerificationRequestHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var isSuperAdmin = (await authorizationService.AuthorizeAsync(httpContext.User, superAdminPolicy)).Succeeded;
            var result = await handler.HandleAsync(
                new ReturnVerificationCommand(
                    requestId,
                    staffId,
                    body?.AssignmentVersion,
                    body?.VoluntaryClose ?? false),
                isSuperAdmin,
                cancellationToken);
            return result.ToHttpResult(VerificationErrors.AdminQueueReturnSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Unlocks an assigned verification request back to the available queue (Super Admin force-unlock or active assignee voluntary close).")
        .RequireAuthorization(manageVerificationPolicy);

        group.MapGet("/{requestId:guid}/audit-events", async (
            Guid requestId,
            int? page,
            int? pageSize,
            HttpContext httpContext,
            VerificationAuditEventsHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.ListAsync(requestId, page ?? 1, pageSize ?? 50, cancellationToken);
            return result.ToHttpResult(VerificationErrors.AdminQueueGetDetailSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Lists immutable audit events for a verification dossier.")
        .RequireAuthorization(viewQueuePolicy);

        var reasonsGroup = endpoints.MapGroup("/api/v1/verification/admin/rejection-reasons")
            .WithTags("Verification - Rejection Reasons");

        reasonsGroup.MapGet("/", async (
            bool? activeOnly,
            HttpContext httpContext,
            RejectionReasonsHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.ListAsync(activeOnly ?? true, cancellationToken);
            return result.ToHttpResult(VerificationErrors.RejectionReasonsListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Lists structured verification rejection reasons.")
        .RequireAuthorization(viewQueuePolicy);

        reasonsGroup.MapPut("/", async (
            UpsertRejectionReasonRequest body,
            ICurrentActorContext actorContext,
            HttpContext httpContext,
            RejectionReasonsHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.UpsertAsync(body, actorContext.ActorUserId, cancellationToken);
            return result.ToHttpResult(VerificationErrors.RejectionReasonsUpsertSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Creates or updates a structured verification rejection reason (SuperAdmin only).")
        .RequireAuthorization(superAdminPolicy);
    }
}
