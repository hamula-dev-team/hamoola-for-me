using Hamoola.BuildingBlocks.Contracts;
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

internal static class StaffCatalogAndDirectoryEndpoints
{
    /// <summary>Request payload for onboarding a new internal staff member.</summary>
    public sealed record CreateAdminStaffRequest(
        string FullNameAr,
        string FullNameEn,
        string Email,
        string DepartmentCode,
        string InitialPassword,
        IReadOnlyList<string>? RoleCodes,
        IReadOnlyList<string>? DirectPermissionCodes,
        string AuditReason,
        string? RoleCode = null);

    public static void MapStaffCatalogAndDirectoryRoutes(this IEndpointRouteBuilder endpoints)
    {
        var staffViewPolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}staff.view";
        var staffManagePolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}staff.manage";
        var catalogReadPolicy = $"{HamoolaAuthConstants.AdminAnyPermissionPolicyPrefix}staff.view,rbac.view";

        endpoints.MapGet("/api/v1/staff/departments", async (
            ICurrentActorContext actorContext,
            GetDepartmentsHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(cancellationToken, actorContext.ActorUserId);
            return result.ToHttpResult(StaffErrors.DepartmentsListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Staff - Members & RBAC")
        .WithSummary("Lists approved internal departments scoped to the actor's hierarchy level.")
        .RequireAuthorization(catalogReadPolicy);

        endpoints.MapGet("/api/v1/staff/roles", async (
            ICurrentActorContext actorContext,
            GetRolesCatalogHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(cancellationToken, actorContext.ActorUserId);
            return result.ToHttpResult(StaffErrors.RolesListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Staff - Members & RBAC")
        .WithSummary("Lists approved department-scoped roles and bundled permission codes.")
        .RequireAuthorization(catalogReadPolicy);

        endpoints.MapGet("/api/v1/staff/permissions", async (
            ICurrentActorContext actorContext,
            GetPermissionsCatalogHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(cancellationToken, actorContext.ActorUserId);
            return result.ToHttpResult(StaffErrors.PermissionsListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Staff - Members & RBAC")
        .WithSummary("Lists simplified operational permissions visible to the actor.")
        .RequireAuthorization(catalogReadPolicy);

        var staffGroup = endpoints.MapGroup("/api/v1/staff/members")
            .WithTags("Staff - Members & RBAC");

        staffGroup.MapGet("/", async (
            string? departmentCode,
            string? status,
            string? employmentStatus,
            string? search,
            int? page,
            int? pageSize,
            ICurrentActorContext actorContext,
            GetStaffDirectoryHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var effectiveStatus = !string.IsNullOrWhiteSpace(status) ? status : employmentStatus;
            var result = await handler.HandleAsync(
                departmentCode,
                effectiveStatus,
                search,
                cancellationToken,
                actorContext.ActorUserId,
                page,
                pageSize);
            return result.ToHttpResult(StaffErrors.StaffListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Lists internal staff members strictly below the actor's hierarchy level.")
        .RequireAuthorization(staffViewPolicy);

        staffGroup.MapGet("/{staffId:guid}", async (
            Guid staffId,
            ICurrentActorContext actorContext,
            GetStaffDetailHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(staffId, cancellationToken, actorContext.ActorUserId);
            return result.ToHttpResult(StaffErrors.StaffGetByIdSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Gets full profile, roles, and effective permission breakdown for a subordinate staff member.")
        .RequireAuthorization(staffViewPolicy);

        staffGroup.MapPost("/", async (
            CreateAdminStaffRequest request,
            ICurrentActorContext actorContext,
            CreateAdminStaffHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var actorStaffId = actorContext.ActorUserId ?? Guid.Empty;
            var requestedRoleCode = !string.IsNullOrWhiteSpace(request.RoleCode)
                ? request.RoleCode
                : request.RoleCodes?.FirstOrDefault(r => !string.IsNullOrWhiteSpace(r));

            var result = await handler.HandleAsync(
                new CreateAdminStaffCommand(
                    request.FullNameAr,
                    request.FullNameEn,
                    request.Email,
                    request.DepartmentCode,
                    request.InitialPassword,
                    request.DirectPermissionCodes,
                    actorStaffId,
                    request.AuditReason,
                    requestedRoleCode),
                cancellationToken);

            if (result.IsSuccess)
            {
                var traceId = EndpointResultMapper.ResolveTraceId(httpContext);
                var message = EndpointResultMapper.ResolveText(
                    localizer,
                    sharedLocalizer,
                    StaffErrors.StaffCreateSuccess,
                    null,
                    "Common.Success");

                return Results.Created(
                    $"/api/v1/staff/members/{result.Value.Id}",
                    ApiResponse.Ok(result.Value, message, null, traceId, StaffErrors.StaffCreateSuccess));
            }

            return result.Error.ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Creates a new staff member with generated employee code and approved department role.")
        .RequireAuthorization(staffManagePolicy);
    }
}
