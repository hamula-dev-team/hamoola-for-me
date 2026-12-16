using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Administration.Application.Features.Staff;
using Hamoola.Modules.Administration.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.Modules.Administration.APIs.Endpoints;

internal static class StaffEndpoints
{
    public sealed record CreateAdminStaffRequest(
        string FullNameAr,
        string FullNameEn,
        string JobTitleAr,
        string JobTitleEn,
        string Email,
        string DepartmentCode,
        string InitialPassword,
        IReadOnlyList<string> RoleCodes,
        IReadOnlyList<string>? DirectPermissionCodes,
        string AuditReason);

    public sealed record UpdateAdminStaffAccessRequest(
        string DepartmentCode,
        IReadOnlyList<string> RoleCodes,
        IReadOnlyList<string>? DirectPermissionCodes,
        DateTimeOffset ExpectedUpdatedAt,
        string AuditReason);

    public sealed record ChangeAdminStaffStatusRequest(
        string EmploymentStatus,
        string? StatusReason,
        DateTimeOffset ExpectedUpdatedAt,
        string AuditReason);

    public sealed record ResetAdminStaffPasswordRequest(
        string NewPassword,
        DateTimeOffset ExpectedUpdatedAt,
        string AuditReason);

    public sealed record UnlockAdminStaffRequest(
        DateTimeOffset ExpectedUpdatedAt,
        string AuditReason);

    public static void MapAdministrationStaffRoutes(this IEndpointRouteBuilder endpoints)
    {
        var staffViewPolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}administration.staff.view";
        var staffManagePolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}administration.staff.manage";

        endpoints.MapGet("/api/v1/administration/departments", async (
            GetDepartmentsHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(cancellationToken);
            return result.ToHttpResult(AdministrationErrors.DepartmentsListSuccess, localization);
        })
        .WithTags("Administration - Staff")
        .RequireAuthorization(staffViewPolicy);

        endpoints.MapGet("/api/v1/administration/roles", async (
            GetRolesCatalogHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(cancellationToken);
            return result.ToHttpResult(AdministrationErrors.RolesListSuccess, localization);
        })
        .WithTags("Administration - Staff")
        .RequireAuthorization(staffViewPolicy);

        endpoints.MapGet("/api/v1/administration/permissions", async (
            GetPermissionsCatalogHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(cancellationToken);
            return result.ToHttpResult(AdministrationErrors.PermissionsListSuccess, localization);
        })
        .WithTags("Administration - Staff")
        .RequireAuthorization(staffViewPolicy);

        var staffGroup = endpoints.MapGroup("/api/v1/administration/staff")
            .WithTags("Administration - Staff");

        staffGroup.MapGet("/", async (
            string? departmentCode,
            string? status,
            string? search,
            GetStaffDirectoryHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(departmentCode, status, search, cancellationToken);
            return result.ToHttpResult(AdministrationErrors.StaffListSuccess, localization);
        }).RequireAuthorization(staffViewPolicy);

        staffGroup.MapGet("/{staffId:guid}", async (
            Guid staffId,
            GetStaffDetailHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(staffId, cancellationToken);
            return result.ToHttpResult(AdministrationErrors.StaffGetByIdSuccess, localization);
        }).RequireAuthorization(staffViewPolicy);

        staffGroup.MapPost("/", async (
            CreateAdminStaffRequest request,
            HttpContext httpContext,
            CreateAdminStaffHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var sub = httpContext.User.FindFirst(HamoolaAuthConstants.SubjectClaim)?.Value;
            _ = Guid.TryParse(sub, out var actorStaffId);

            var result = await handler.HandleAsync(
                new CreateAdminStaffCommand(
                    request.FullNameAr,
                    request.FullNameEn,
                    request.JobTitleAr,
                    request.JobTitleEn,
                    request.Email,
                    request.DepartmentCode,
                    request.InitialPassword,
                    request.RoleCodes,
                    request.DirectPermissionCodes,
                    actorStaffId,
                    request.AuditReason),
                cancellationToken);

            if (result.IsSuccess)
            {
                var message = localization.Resolve(AdministrationErrors.StaffCreateSuccess, fallbackCode: "Common.Success");
                return Results.Created(
                    $"/api/v1/administration/staff/{result.Value.Id}",
                    ApiResponse.Ok(AdministrationErrors.StaffCreateSuccess, message, result.Value));
            }

            return result.Error.ToErrorHttpResult(localization);
        }).RequireAuthorization(staffManagePolicy);

        staffGroup.MapPut("/{staffId:guid}/access", async (
            Guid staffId,
            UpdateAdminStaffAccessRequest request,
            HttpContext httpContext,
            UpdateAdminStaffAccessHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var sub = httpContext.User.FindFirst(HamoolaAuthConstants.SubjectClaim)?.Value;
            _ = Guid.TryParse(sub, out var actorStaffId);

            var result = await handler.HandleAsync(
                new UpdateAdminStaffAccessCommand(
                    staffId,
                    request.DepartmentCode,
                    request.RoleCodes,
                    request.DirectPermissionCodes,
                    request.ExpectedUpdatedAt,
                    actorStaffId,
                    request.AuditReason),
                cancellationToken);

            return result.ToHttpResult(AdministrationErrors.StaffUpdateAccessSuccess, localization);
        }).RequireAuthorization(staffManagePolicy);

        staffGroup.MapPatch("/{staffId:guid}/status", async (
            Guid staffId,
            ChangeAdminStaffStatusRequest request,
            HttpContext httpContext,
            ChangeAdminStaffStatusHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var sub = httpContext.User.FindFirst(HamoolaAuthConstants.SubjectClaim)?.Value;
            _ = Guid.TryParse(sub, out var actorStaffId);

            var result = await handler.HandleAsync(
                new ChangeAdminStaffStatusCommand(
                    staffId,
                    request.EmploymentStatus,
                    request.StatusReason,
                    request.ExpectedUpdatedAt,
                    actorStaffId,
                    request.AuditReason),
                cancellationToken);

            return result.ToHttpResult(AdministrationErrors.StaffChangeStatusSuccess, localization);
        }).RequireAuthorization(staffManagePolicy);

        staffGroup.MapPost("/{staffId:guid}/reset-password", async (
            Guid staffId,
            ResetAdminStaffPasswordRequest request,
            HttpContext httpContext,
            ResetAdminStaffPasswordHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var sub = httpContext.User.FindFirst(HamoolaAuthConstants.SubjectClaim)?.Value;
            _ = Guid.TryParse(sub, out var actorStaffId);

            var result = await handler.HandleAsync(
                new ResetAdminStaffPasswordCommand(
                    staffId,
                    request.NewPassword,
                    request.ExpectedUpdatedAt,
                    actorStaffId,
                    request.AuditReason),
                cancellationToken);

            return result.ToHttpResult(AdministrationErrors.StaffResetPasswordSuccess, localization);
        }).RequireAuthorization(staffManagePolicy);

        staffGroup.MapPost("/{staffId:guid}/unlock", async (
            Guid staffId,
            UnlockAdminStaffRequest request,
            HttpContext httpContext,
            UnlockAdminStaffHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var sub = httpContext.User.FindFirst(HamoolaAuthConstants.SubjectClaim)?.Value;
            _ = Guid.TryParse(sub, out var actorStaffId);

            var result = await handler.HandleAsync(
                new UnlockAdminStaffCommand(
                    staffId,
                    request.ExpectedUpdatedAt,
                    actorStaffId,
                    request.AuditReason),
                cancellationToken);

            return result.ToHttpResult(AdministrationErrors.StaffUnlockSuccess, localization);
        }).RequireAuthorization(staffManagePolicy);
    }
}
