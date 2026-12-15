using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.Modules.Administration.Application.Features.SystemSettings;
using Hamoola.Modules.Administration.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.Modules.Administration.APIs.Endpoints;

internal static class SystemSettingsEndpoints
{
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
        });

        group.MapGet("/{key}", async (
            string key,
            GetSystemSettingsHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.GetByKeyAsync(key, cancellationToken);
            return result.ToHttpResult(AdministrationErrors.SystemSettingsGetByKeySuccess, localization);
        });
    }
}
