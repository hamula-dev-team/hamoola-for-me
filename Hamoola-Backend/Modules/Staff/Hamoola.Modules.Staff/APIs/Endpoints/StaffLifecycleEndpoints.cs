using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Staff.Application.Features.Staff;
using Hamoola.Modules.Staff.Domain;
using Hamoola.Modules.Staff.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Staff.APIs.Endpoints;

internal static class StaffLifecycleEndpoints
{
    /// <summary>Request payload for updating a staff member's department and permission grants/revocations.</summary>
    public sealed record UpdateAdminStaffAccessRequest(
        string DepartmentCode,
        IReadOnlyList<string>? RoleCodes,
        IReadOnlyList<string>? DirectPermissionCodes,
        DateTimeOffset ExpectedUpdatedAt,
        string? AuditReason = null,
        string? RowVersion = null,
        IReadOnlyList<string>? DeniedPermissionCodes = null);

    /// <summary>Request payload for changing a staff member's employment status.</summary>
    public sealed record ChangeAdminStaffStatusRequest(
        string EmploymentStatus,
        string? StatusReason,
        DateTimeOffset ExpectedUpdatedAt,
        string AuditReason,
        string? RowVersion = null);

    /// <summary>Request payload for resetting a staff member's password.</summary>
    public sealed record ResetAdminStaffPasswordRequest(
        string NewPassword,
        DateTimeOffset ExpectedUpdatedAt,
        string AuditReason,
        string? RowVersion = null);

    /// <summary>Request payload for clearing temporary failed-login lockouts.</summary>
    public sealed record UnlockAdminStaffRequest(
        DateTimeOffset ExpectedUpdatedAt,
        string AuditReason,
        string? RowVersion = null);

    public static void MapStaffLifecycleRoutes(this IEndpointRouteBuilder endpoints)
    {
        var staffManagePolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}staff.manage";

        var staffGroup = endpoints.MapGroup("/api/v1/staff/members")
            .WithTags("Staff - Lifecycle & Security");

        staffGroup.MapPut("/{staffId:guid}/access", async (
            Guid staffId,
            UpdateAdminStaffAccessRequest request,
            ICurrentActorContext actorContext,
            UpdateAdminStaffAccessHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var actorStaffId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(
                new UpdateAdminStaffAccessCommand(
                    staffId,
                    request.DepartmentCode,
                    request.RoleCodes,
                    request.DirectPermissionCodes,
                    request.ExpectedUpdatedAt,
                    actorStaffId,
                    request.AuditReason,
                    request.RowVersion,
                    request.DeniedPermissionCodes),
                cancellationToken);

            return result.ToHttpResult(StaffErrors.StaffUpdateAccessSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Updates a staff member's department, approved role, and scoped permissions.")
        .RequireAuthorization(staffManagePolicy);

        staffGroup.MapPatch("/{staffId:guid}/status", async (
            Guid staffId,
            ChangeAdminStaffStatusRequest request,
            ICurrentActorContext actorContext,
            ChangeAdminStaffStatusHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var actorStaffId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(
                new ChangeAdminStaffStatusCommand(
                    staffId,
                    request.EmploymentStatus,
                    request.StatusReason,
                    request.ExpectedUpdatedAt,
                    actorStaffId,
                    request.AuditReason,
                    request.RowVersion),
                cancellationToken);

            return result.ToHttpResult(StaffErrors.StaffChangeStatusSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Updates employment lifecycle status (Active, OnLeave, Suspended, Terminated).")
        .RequireAuthorization(staffManagePolicy);

        staffGroup.MapPost("/{staffId:guid}/reset-password", async (
            Guid staffId,
            ResetAdminStaffPasswordRequest request,
            ICurrentActorContext actorContext,
            ResetAdminStaffPasswordHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var actorStaffId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(
                new ResetAdminStaffPasswordCommand(
                    staffId,
                    request.NewPassword,
                    request.ExpectedUpdatedAt,
                    actorStaffId,
                    request.AuditReason,
                    request.RowVersion),
                cancellationToken);

            return result.ToHttpResult(StaffErrors.StaffResetPasswordSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Resets a staff member's password and clears temporary login lockouts.")
        .RequireAuthorization(staffManagePolicy);

        staffGroup.MapPost("/{staffId:guid}/unlock", async (
            Guid staffId,
            UnlockAdminStaffRequest request,
            ICurrentActorContext actorContext,
            UnlockAdminStaffHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var actorStaffId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(
                new UnlockAdminStaffCommand(
                    staffId,
                    request.ExpectedUpdatedAt,
                    actorStaffId,
                    request.AuditReason,
                    request.RowVersion),
                cancellationToken);

            return result.ToHttpResult(StaffErrors.StaffUnlockSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Clears failed login attempts and temporary lockouts for an active staff account.")
        .RequireAuthorization(staffManagePolicy);
    }
}
