using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Administration.Application.Features.SystemSettings;
using Hamoola.Modules.Administration.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.Modules.Administration.APIs.Endpoints;

internal static class SystemSettingsEndpoints
{
    public sealed record UpdateSystemSettingRequest(
        string ValueText,
        int ExpectedVersion,
        string? Reason);

    public static void MapAdministrationRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/administration/system-settings")
            .WithTags("Administration - System Settings");

        group.MapGet("/", async (
            string? category,
            GetSystemSettingsHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(category, cancellationToken);
            return result.ToHttpResult(AdministrationErrors.SystemSettingsListSuccess, localization);
        }).RequireAuthorization($"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}administration.settings.view");

        group.MapGet("/{key}", async (
            string key,
            GetSystemSettingsHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.GetByKeyAsync(key, cancellationToken);
            return result.ToHttpResult(AdministrationErrors.SystemSettingsGetByKeySuccess, localization);
        }).RequireAuthorization($"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}administration.settings.view");

        group.MapPut("/{key}", async (
            string key,
            UpdateSystemSettingRequest request,
            HttpContext httpContext,
            UpdateSystemSettingHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var sub = httpContext.User.FindFirst(HamoolaAuthConstants.SubjectClaim)?.Value;
            _ = Guid.TryParse(sub, out var staffId);

            var result = await handler.HandleAsync(
                new UpdateSystemSettingCommand(key, request.ValueText, request.ExpectedVersion, staffId, request.Reason),
                cancellationToken);
            return result.ToHttpResult(AdministrationErrors.SystemSettingsUpdateSuccess, localization);
        }).RequireAuthorization($"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}administration.settings.manage");
    }
}
