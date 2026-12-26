using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Administration.Application.Features.Geography.Cities;
using Hamoola.Modules.Administration.Application.Features.Geography.Countries;
using Hamoola.Modules.Administration.Application.Features.Geography.Districts;
using Hamoola.Modules.Administration.Application.Features.Geography.Regions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.APIs;

/// <summary>Minimal API endpoints for managing Administration Geography catalogs (Countries, Regions, Cities &amp; Districts).</summary>
internal static class GeographyEndpoints
{
    public static RouteGroupBuilder MapGeographyEndpoints(this RouteGroupBuilder adminGroup)
    {
        var geo = adminGroup.MapGroup("/catalogs/geography")
            .WithTags("Administration - Geography");

        geo.MapGet("/versions", async (
            CountriesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetVersionsAsync(ct), http, loc, shared))
            .WithName("GetGeographyCatalogVersions")
            .WithSummary("Retrieves current synchronization version counters for Geography catalogs.")
            .Produces<ApiResponse<GeographyVersionsDto>>(StatusCodes.Status200OK);

        geo.MapGet("/countries", async (
            CountriesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(ct), http, loc, shared))
            .WithName("ListGeographyCountries")
            .WithSummary("Lists all configured countries ordered by display sort order with coverage counts.")
            .Produces<ApiResponse<IReadOnlyList<CountryDto>>>(StatusCodes.Status200OK);

        geo.MapPost("/countries", async (
            CountryUpsertRequest request,
            CountriesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                c => $"/api/v1/admin/catalogs/geography/countries/{c.CountryId}",
                http,
                loc,
                shared))
            .WithName("CreateGeographyCountry")
            .WithSummary("Creates a new platform country catalog entry.")
            .Produces<ApiResponse<CountryDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<CountryDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<CountryDto>>(StatusCodes.Status422UnprocessableEntity);

        geo.MapPut("/countries/{id:guid}", async (
            Guid id,
            CountryUpsertRequest request,
            CountriesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateGeographyCountry")
            .WithSummary("Updates a country entry with optimistic concurrency verification via rowVersion.")
            .Produces<ApiResponse<CountryDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<CountryDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<CountryDto>>(StatusCodes.Status409Conflict);

        geo.MapGet("/countries/{countryId:guid}/regions", async (
            Guid countryId,
            short? adminLevel,
            Guid? parentRegionId,
            RegionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListByCountryAsync(countryId, adminLevel, parentRegionId, ct), http, loc, shared))
            .WithName("ListGeographyRegions")
            .WithSummary("Lists administrative Level-1 and optional Level-2 regions belonging to a specific country.")
            .Produces<ApiResponse<IReadOnlyList<RegionDto>>>(StatusCodes.Status200OK);

        geo.MapPost("/regions", async (
            RegionUpsertRequest request,
            RegionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                r => $"/api/v1/admin/catalogs/geography/regions/{r.RegionId}",
                http,
                loc,
                shared))
            .WithName("CreateGeographyRegion")
            .WithSummary("Creates a new region/governorate under an existing country.")
            .Produces<ApiResponse<RegionDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<RegionDto>>(StatusCodes.Status404NotFound);

        geo.MapPut("/regions/{id:guid}", async (
            Guid id,
            RegionUpsertRequest request,
            RegionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateGeographyRegion")
            .WithSummary("Updates a region/governorate with optimistic concurrency verification via rowVersion.")
            .Produces<ApiResponse<RegionDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<RegionDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<RegionDto>>(StatusCodes.Status409Conflict);

        geo.MapGet("/countries/{countryId:guid}/cities", async (
            Guid countryId,
            Guid? regionId,
            bool? excludeOtherOption,
            CitiesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.ListByCountryAsync(countryId, regionId, excludeOtherOption ?? false, ct),
                http, loc, shared))
            .WithName("ListGeographyCitiesByCountry")
            .WithSummary("Lists cities/villages across a country with optional region filter.")
            .Produces<ApiResponse<IReadOnlyList<CityDto>>>(StatusCodes.Status200OK);

        geo.MapGet("/regions/{regionId:guid}/cities", async (
            Guid regionId,
            CitiesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListByRegionAsync(regionId, ct), http, loc, shared))
            .WithName("ListGeographyCities")
            .WithSummary("Lists cities belonging to a specific region/governorate with district counts.")
            .Produces<ApiResponse<IReadOnlyList<CityDto>>>(StatusCodes.Status200OK);

        geo.MapPost("/cities", async (
            CityUpsertRequest request,
            CitiesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                c => $"/api/v1/admin/catalogs/geography/cities/{c.CityId}",
                http,
                loc,
                shared))
            .WithName("CreateGeographyCity")
            .WithSummary("Creates a new city entry with geofence center coordinates under an existing region.")
            .Produces<ApiResponse<CityDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<CityDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<CityDto>>(StatusCodes.Status422UnprocessableEntity);

        geo.MapPut("/cities/{id:guid}", async (
            Guid id,
            CityUpsertRequest request,
            CitiesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateGeographyCity")
            .WithSummary("Updates a city entry or geofence coordinates with optimistic concurrency via rowVersion.")
            .Produces<ApiResponse<CityDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<CityDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<CityDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<CityDto>>(StatusCodes.Status422UnprocessableEntity);

        geo.MapGet("/cities/{cityId:guid}/districts", async (
            Guid cityId,
            DistrictsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListByCityAsync(cityId, ct), http, loc, shared))
            .WithName("ListGeographyDistricts")
            .WithSummary("Lists districts/zones belonging to a specific city.")
            .Produces<ApiResponse<IReadOnlyList<DistrictDto>>>(StatusCodes.Status200OK);

        geo.MapPost("/districts", async (
            DistrictUpsertRequest request,
            DistrictsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                d => $"/api/v1/admin/catalogs/geography/districts/{d.DistrictId}",
                http,
                loc,
                shared))
            .WithName("CreateGeographyDistrict")
            .WithSummary("Creates a new district entry under an existing city with optional geofence override.")
            .Produces<ApiResponse<DistrictDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<DistrictDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<DistrictDto>>(StatusCodes.Status422UnprocessableEntity);

        geo.MapPut("/districts/{id:guid}", async (
            Guid id,
            DistrictUpsertRequest request,
            DistrictsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateGeographyDistrict")
            .WithSummary("Updates a district entry with optimistic concurrency verification via rowVersion.")
            .Produces<ApiResponse<DistrictDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<DistrictDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<DistrictDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<DistrictDto>>(StatusCodes.Status422UnprocessableEntity);

        geo.MapPatch("/{level}/{id:guid}/active", async (
            string level,
            Guid id,
            ToggleGeographyActiveRequest request,
            GeographyCatalogMutationsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleActiveAsync(level, id, request, ct), http, loc, shared))
            .WithName("ToggleGeographyActive")
            .WithSummary("Activates or deactivates a geography catalog entry (protected fallback rows cannot be disabled).")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        geo.MapPatch("/{level}/{id:guid}/verify", async (
            string level,
            Guid id,
            VerifyGeographyEntityRequest request,
            GeographyCatalogMutationsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.VerifyAsync(level, id, request, ct), http, loc, shared))
            .WithName("VerifyGeographyCatalogItem")
            .WithSummary("Explicitly approves or changes the verification status of a geography catalog entry.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        geo.MapPut("/{level}/reorder", async (
            string level,
            ReorderGeographyRequest request,
            GeographyCatalogMutationsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderAsync(level, request, ct), http, loc, shared))
            .WithName("ReorderGeographyCatalog")
            .WithSummary("Persists custom display sort order across a geography catalog level.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        geo.MapLogisticsHubEndpoints();
        geo.MapSpatialAndSuggestionEndpoints();
        geo.MapBoundaryGovernanceEndpoints();

        return geo;
    }
}
