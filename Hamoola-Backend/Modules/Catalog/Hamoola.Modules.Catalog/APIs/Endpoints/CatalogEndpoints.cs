using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.Modules.Catalog.Application.Features.LicenseCompatibilities;
using Hamoola.Modules.Catalog.Application.Features.Nationalities;
using Hamoola.Modules.Catalog.Application.Features.VehicleBodyTypes;
using Hamoola.Modules.Catalog.Application.Features.VehicleUnitTypes;
using Hamoola.Modules.Catalog.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.Modules.Catalog.APIs.Endpoints;

internal static class CatalogEndpoints
{
    public static void MapCatalogRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/catalog")
            .WithTags("Catalog");

        group.MapGet("/nationalities", async (
            bool? includeInactive,
            GetNationalitiesHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(includeInactive ?? false, cancellationToken);
            return result.ToHttpResult(CatalogErrors.NationalitiesListSuccess, localization);
        });

        group.MapGet("/nationalities/{code}", async (
            string code,
            GetNationalitiesHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.GetByCodeAsync(code, cancellationToken);
            return result.ToHttpResult(CatalogErrors.NationalityGetByCodeSuccess, localization);
        });

        group.MapGet("/vehicle-unit-types", async (
            bool? includeInactive,
            GetVehicleUnitTypesHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(includeInactive ?? false, cancellationToken);
            return result.ToHttpResult(CatalogErrors.VehicleUnitTypesListSuccess, localization);
        });

        group.MapGet("/vehicle-body-types", async (
            bool? includeInactive,
            GetVehicleBodyTypesHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(includeInactive ?? false, cancellationToken);
            return result.ToHttpResult(CatalogErrors.VehicleBodyTypesListSuccess, localization);
        });

        group.MapGet("/license-compatibilities", async (
            string? licenseCategory,
            bool? includeInactive,
            GetLicenseCompatibilitiesHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(licenseCategory, includeInactive ?? false, cancellationToken);
            return result.ToHttpResult(CatalogErrors.LicenseCompatibilitiesListSuccess, localization);
        });

        group.MapGet("/license-compatibilities/check", async (
            string? licenseCategory,
            string? transportUnitType,
            GetLicenseCompatibilitiesHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.CheckAsync(licenseCategory, transportUnitType, cancellationToken);
            return result.ToHttpResult(CatalogErrors.LicenseCompatibilitiesCheckSuccess, localization);
        });
    }
}
