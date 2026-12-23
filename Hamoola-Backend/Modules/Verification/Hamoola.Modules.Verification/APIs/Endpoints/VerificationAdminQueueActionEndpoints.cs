using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Verification.Application.Features.AdminQueue;
using Hamoola.Modules.Verification.Domain;
using Hamoola.Modules.Verification.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Verification.APIs.Endpoints;

internal static class VerificationAdminQueueActionEndpoints
{
    /// <summary>Request payload for administratively closing a pending verification request.</summary>
    public sealed record CloseVerificationRequestBody(
        string? Reason,
        int? AssignmentVersion);

    /// <summary>Request payload for approving a verification request with optional final corrected values.</summary>
    public sealed record ApproveVerificationRequestBody(
        IReadOnlyDictionary<string, string>? VerifiedData,
        int? AssignmentVersion);

    /// <summary>Request payload for rejecting a verification request with mandatory applicant-facing reason.</summary>
    public sealed record RejectVerificationRequestBody(
        string Reason,
        int? AssignmentVersion);

    public static void MapVerificationAdminQueueActionRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/verification/admin/requests")
            .WithTags("Verification - Admin Decisions");

        var manageVerificationPolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}verification.manage";
        var superAdminPolicy = HamoolaAuthConstants.PolicyAdminSuperAdmin;

        group.MapPost("/{requestId:guid}/takeover", async (
            Guid requestId,
            ICurrentActorContext actorContext,
            TakeoverVerificationRequestHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(new TakeoverVerificationCommand(requestId, staffId), cancellationToken);
            return result.ToHttpResult(VerificationErrors.AdminQueueTakeoverSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Transfers an active review lease immediately to the Super Admin.")
        .RequireAuthorization(superAdminPolicy);

        group.MapPost("/{requestId:guid}/close", async (
            Guid requestId,
            CloseVerificationRequestBody? body,
            ICurrentActorContext actorContext,
            CloseVerificationRequestHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(
                new CloseVerificationCommand(requestId, staffId, body?.Reason, body?.AssignmentVersion),
                cancellationToken);
            return result.ToHttpResult(VerificationErrors.AdminQueueCloseSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Administratively closes a pending verification request without modifying verified profiles.")
        .RequireAuthorization(superAdminPolicy);

        group.MapPost("/{requestId:guid}/approve", async (
            Guid requestId,
            ApproveVerificationRequestBody? body,
            ICurrentActorContext actorContext,
            ApproveVerificationRequestHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(
                new ApproveVerificationCommand(requestId, staffId, body?.VerifiedData, body?.AssignmentVersion),
                cancellationToken);
            return result.ToHttpResult(VerificationErrors.AdminApproveSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Approves a claimed verification request and persists authoritative profile records.")
        .RequireAuthorization(manageVerificationPolicy);

        group.MapPost("/{requestId:guid}/reject", async (
            Guid requestId,
            RejectVerificationRequestBody body,
            ICurrentActorContext actorContext,
            RejectVerificationRequestHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(
                new RejectVerificationCommand(requestId, staffId, body.Reason, body.AssignmentVersion),
                cancellationToken);
            return result.ToHttpResult(VerificationErrors.AdminRejectSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Rejects a claimed verification request with a mandatory reason and logs audit entry.")
        .RequireAuthorization(manageVerificationPolicy);
    }
}
