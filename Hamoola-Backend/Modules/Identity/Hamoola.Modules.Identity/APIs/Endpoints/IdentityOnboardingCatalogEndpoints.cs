using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Identity.Application.Features.Nationalities;
using Hamoola.Modules.Identity.Application.Features.Portals;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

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
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(includeInactive ?? false, cancellationToken);
            return result.ToHttpResult(IdentityErrors.PortalsListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Lists Hamoola platform portals and supported authentication methods.");

        group.MapGet("/terms/active", async (
            string? targetRole,
            GetActiveTermsHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(targetRole, cancellationToken);
            return result.ToHttpResult(IdentityErrors.TermsGetActiveSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Gets the active bilingual terms version required for onboarding by target role.");

        group.MapGet("/nationalities", async (
            bool? includeInactive,
            GetNationalitiesHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(includeInactive ?? false, cancellationToken);
            return result.ToHttpResult(IdentityErrors.NationalitiesListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .WithSummary("Lists supported Arab nationalities.")
        .WithDescription("Returns active Arab nationalities (or all when includeInactive=true) for KYC dropdowns.");

        group.MapGet("/countries", async (
            GetNationalitiesHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.GetCountriesAsync(cancellationToken);
            return result.ToHttpResult(IdentityErrors.NationalitiesListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .WithSummary("Lists active countries with international dial codes and mobile length bounds.");

        group.MapGet("/nationalities/{code}", async (
            string code,
            GetNationalitiesHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.GetByCodeAsync(code, cancellationToken);
            return result.ToHttpResult(IdentityErrors.NationalityGetByCodeSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Retrieves a nationality reference entry by ISO alpha-2 code.")
        .WithDescription("Looks up a single Arab nationality entry by its ISO 3166-1 alpha-2 code.");
    }
}
