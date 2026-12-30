using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Verification.Application.Abstractions;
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

    /// <summary>Request payload for deciding sections of a unified verification dossier atomically.</summary>
    public sealed record DecideDossierRequestBody(
        IReadOnlyList<AdminSectionDecisionInput> SectionDecisions,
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

        group.MapPost("/{requestId:guid}/decide", async (
            Guid requestId,
            DecideDossierRequestBody body,
            ICurrentActorContext actorContext,
            DecideDossierHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(
                new DecideDossierCommand(requestId, staffId, body.SectionDecisions, body.AssignmentVersion),
                cancellationToken);
            return result.ToHttpResult(VerificationErrors.AdminApproveSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Atomically approves or rejects individual sections of a claimed verification dossier.")
        .RequireAuthorization(manageVerificationPolicy);
    }
}
