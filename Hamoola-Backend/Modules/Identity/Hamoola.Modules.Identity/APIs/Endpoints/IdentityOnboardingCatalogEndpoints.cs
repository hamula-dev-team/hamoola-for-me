using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.Modules.Identity.Application.Features.Portals;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.Modules.Identity.APIs.Endpoints;

internal static class IdentityOnboardingCatalogEndpoints
{
    public static void MapIdentityRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/identity")
            .WithTags("Identity");

        group.MapGet("/portals", async (
            bool? includeInactive,
            GetPortalsHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(includeInactive ?? false, cancellationToken);
            return result.ToHttpResult(IdentityErrors.PortalsListSuccess, localization);
        });

        group.MapGet("/terms/active", async (
            string? targetRole,
            GetActiveTermsHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(targetRole, cancellationToken);
            return result.ToHttpResult(IdentityErrors.TermsGetActiveSuccess, localization);
        });
    }
}
