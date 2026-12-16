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
    public static void MapAdministrationStaffRoutes(this IEndpointRouteBuilder endpoints)
    {
        var staffViewPolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}administration.staff.view";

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
    }
}
