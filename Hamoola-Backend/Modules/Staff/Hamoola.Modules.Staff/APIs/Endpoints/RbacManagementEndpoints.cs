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

internal static class RbacManagementEndpoints
{
    /// <summary>Request payload for creating a new administrative department and its default role.</summary>
    public sealed record CreateDepartmentRequest(
        string? Code,
        string NameAr,
        string NameEn,
        string DefaultRoleNameAr,
        string DefaultRoleNameEn,
        IReadOnlyList<string>? PermissionCodes);

    /// <summary>Request payload for updating a department's names, active flag, default role title, and permissions.</summary>
    public sealed record UpdateDepartmentRequest(
        string NameAr,
        string NameEn,
        bool IsActive,
        string DefaultRoleNameAr,
        string DefaultRoleNameEn,
        IReadOnlyList<string>? PermissionCodes,
        string? RowVersion = null);

    /// <summary>Request payload for creating an approved role inside a department.</summary>
    public sealed record CreateRoleRequest(
        string? Code,
        string DepartmentCode,
        string NameAr,
        string NameEn,
        IReadOnlyList<string>? PermissionCodes);

    /// <summary>Request payload for updating a department-scoped role and its approved permissions.</summary>
    public sealed record UpdateRoleRequest(
        string NameAr,
        string NameEn,
        bool IsActive,
        IReadOnlyList<string>? PermissionCodes,
        string? RowVersion = null);

    /// <summary>Request payload for enabling/disabling or renaming an existing operational permission.</summary>
    public sealed record UpdatePermissionRequest(
        string NameAr,
        string NameEn,
        string DepartmentCode,
        bool IsActive,
        string? RowVersion = null);

    public static void MapRbacManagementRoutes(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapPost("/api/v1/staff/departments", async (
            CreateDepartmentRequest request,
            ICurrentActorContext actorContext,
            CreateDepartmentHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(
                new CreateDepartmentCommand(
                    request.Code,
                    request.NameAr,
                    request.NameEn,
                    request.DefaultRoleNameAr,
                    request.DefaultRoleNameEn,
                    request.PermissionCodes,
                    actorContext.ActorUserId ?? Guid.Empty),
                cancellationToken);

            return result.ToHttpResult(StaffErrors.RbacDepartmentCreateSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Staff - Members & RBAC")
        .WithSummary("Creates a new administrative department with its default role and permissions (SUPER_ADMIN only).")
        .RequireAuthorization(HamoolaAuthConstants.PolicyAdminSuperAdmin);

        endpoints.MapPut("/api/v1/staff/departments/{departmentCode}", async (
            string departmentCode,
            UpdateDepartmentRequest request,
            ICurrentActorContext actorContext,
            UpdateDepartmentHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(
                new UpdateDepartmentCommand(
                    departmentCode,
                    request.NameAr,
                    request.NameEn,
                    request.IsActive,
                    request.DefaultRoleNameAr,
                    request.DefaultRoleNameEn,
                    request.PermissionCodes,
                    actorContext.ActorUserId ?? Guid.Empty,
                    request.RowVersion),
                cancellationToken);

            return result.ToHttpResult(StaffErrors.RbacDepartmentUpdateSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Staff - Members & RBAC")
        .WithSummary("Updates department names, active state, default role title, and role permissions (SUPER_ADMIN only).")
        .RequireAuthorization(HamoolaAuthConstants.PolicyAdminSuperAdmin);

        endpoints.MapPost("/api/v1/staff/roles", async (
            CreateRoleRequest request,
            ICurrentActorContext actorContext,
            CreateRoleHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(
                new CreateRoleCommand(
                    request.Code,
                    request.DepartmentCode,
                    request.NameAr,
                    request.NameEn,
                    request.PermissionCodes,
                    actorContext.ActorUserId ?? Guid.Empty),
                cancellationToken);

            return result.ToHttpResult(StaffErrors.RbacRoleCreateSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Staff - Members & RBAC")
        .WithSummary("Creates an approved role scoped to an operational department (SUPER_ADMIN only).")
        .RequireAuthorization(HamoolaAuthConstants.PolicyAdminSuperAdmin);

        endpoints.MapPut("/api/v1/staff/roles/{roleCode}", async (
            string roleCode,
            UpdateRoleRequest request,
            ICurrentActorContext actorContext,
            UpdateRoleHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(
                new UpdateRoleCommand(
                    roleCode,
                    request.NameAr,
                    request.NameEn,
                    request.IsActive,
                    request.PermissionCodes,
                    actorContext.ActorUserId ?? Guid.Empty,
                    request.RowVersion),
                cancellationToken);

            return result.ToHttpResult(StaffErrors.RbacRoleUpdateSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Staff - Members & RBAC")
        .WithSummary("Updates a department-scoped role and its approved operational permissions (SUPER_ADMIN only).")
        .RequireAuthorization(HamoolaAuthConstants.PolicyAdminSuperAdmin);

        endpoints.MapPatch("/api/v1/staff/permissions/{permissionCode}", async (
            string permissionCode,
            UpdatePermissionRequest request,
            ICurrentActorContext actorContext,
            UpdatePermissionHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(
                new UpdatePermissionCommand(
                    permissionCode,
                    request.NameAr,
                    request.NameEn,
                    request.DepartmentCode,
                    request.IsActive,
                    actorContext.ActorUserId ?? Guid.Empty,
                    request.RowVersion),
                cancellationToken);

            return result.ToHttpResult(StaffErrors.RbacPermissionUpdateSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Staff - Members & RBAC")
        .WithSummary("Toggles active state or updates display names and owning department for an existing permission (SUPER_ADMIN only).")
        .RequireAuthorization(HamoolaAuthConstants.PolicyAdminSuperAdmin);
    }
}
