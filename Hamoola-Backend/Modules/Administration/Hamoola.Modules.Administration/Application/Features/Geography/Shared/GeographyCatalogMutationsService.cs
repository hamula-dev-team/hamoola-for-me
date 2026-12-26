using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Cities;
using Hamoola.Modules.Administration.Application.Features.Geography.Countries;
using Hamoola.Modules.Administration.Application.Features.Geography.Districts;
using Hamoola.Modules.Administration.Application.Features.Geography.Regions;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Shared;

/// <summary>Handles cross-level Geography catalog operations: activation toggles and display reordering.</summary>
internal sealed class GeographyCatalogMutationsService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public async Task<Result> ToggleActiveAsync(
        string level,
        Guid id,
        ToggleGeographyActiveRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result.Failure(accessErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var error = level.Trim().ToLowerInvariant() switch
        {
            "countries" => await ToggleCountryAsync(id, request, nowUtc, ct),
            "regions" => await ToggleRegionAsync(id, request, nowUtc, ct),
            "cities" => await ToggleCityAsync(id, request, nowUtc, ct),
            "districts" => await ToggleDistrictAsync(id, request, nowUtc, ct),
            "logistics-hubs" => await ToggleLogisticsHubAsync(id, request, nowUtc, ct),
            _ => new DomainError("Administration.Geography.LevelNotImplemented", ErrorKind.NotFound),
        };

        if (error is not null)
        {
            return Result.Failure(error);
        }

        try
        {
            await db.SaveChangesAsync(ct);
            return Result.Success();
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }
    }

    public async Task<Result> ReorderAsync(
        string level,
        ReorderGeographyRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result.Failure(accessErr);
        }

        if (request.OrderedIds is null || request.OrderedIds.Count == 0)
        {
            return Result.Failure(
                new DomainError("Administration.Geography.Reorder.EmptyList", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var orderMap = request.OrderedIds
            .Select((entityId, index) => (entityId, sortOrder: index + 1))
            .ToDictionary(x => x.entityId, x => x.sortOrder);

        switch (level.Trim().ToLowerInvariant())
        {
            case "countries":
                var countries = await db.Countries.Where(c => orderMap.Keys.Contains(c.CountryId)).ToListAsync(ct);
                foreach (var country in countries) country.SetSortOrder(orderMap[country.CountryId], nowUtc);
                await mutationSupport.BumpCatalogVersionOnlyAsync(CountriesService.CatalogKey, nowUtc, ct);
                break;

            case "regions":
                var regions = await db.Regions.Where(r => orderMap.Keys.Contains(r.RegionId)).ToListAsync(ct);
                foreach (var region in regions) region.SetSortOrder(orderMap[region.RegionId], nowUtc);
                await mutationSupport.BumpCatalogVersionOnlyAsync(RegionsService.CatalogKey, nowUtc, ct);
                break;

            case "cities":
                var cities = await db.Cities.Where(c => orderMap.Keys.Contains(c.CityId) && !c.IsOtherOption).ToListAsync(ct);
                foreach (var city in cities) city.SetSortOrder(orderMap[city.CityId], nowUtc);
                await mutationSupport.BumpCatalogVersionOnlyAsync(CitiesService.CatalogKey, nowUtc, ct);
                break;

            case "districts":
                var districts = await db.Districts.Where(d => orderMap.Keys.Contains(d.DistrictId) && !d.IsOtherOption).ToListAsync(ct);
                foreach (var district in districts) district.SetSortOrder(orderMap[district.DistrictId], nowUtc);
                await mutationSupport.BumpCatalogVersionOnlyAsync(DistrictsService.CatalogKey, nowUtc, ct);
                break;

            case "logistics-hubs":
                var hubs = await db.LogisticsHubs.Where(h => orderMap.Keys.Contains(h.HubId)).ToListAsync(ct);
                foreach (var hub in hubs) hub.SetSortOrder(orderMap[hub.HubId], nowUtc);
                await mutationSupport.BumpCatalogVersionOnlyAsync("LOGISTICS_HUBS", nowUtc, ct);
                break;

            default:
                return Result.Failure(
                    new DomainError("Administration.Geography.LevelNotImplemented", ErrorKind.NotFound));
        }

        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    private async Task<DomainError?> ToggleCountryAsync(
        Guid id,
        ToggleGeographyActiveRequest request,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var country = await db.Countries.FirstOrDefaultAsync(c => c.CountryId == id, ct);
        if (country is null)
        {
            return new DomainError("Administration.Geography.Countries.NotFound", ErrorKind.NotFound);
        }

        if (mutationSupport.ApplyExpectedRowVersion(country, request.RowVersion) is { } versionErr)
        {
            return versionErr;
        }

        var previousActive = country.IsActive;
        country.SetActive(request.IsActive, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            CountriesService.CatalogKey,
            "Country",
            country.CountryId,
            request.IsActive ? "COUNTRY_ACTIVATED" : "COUNTRY_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} country {country.IsoAlpha2}",
            new { IsActive = previousActive },
            new { country.IsActive },
            nowUtc,
            ct);

        return null;
    }

    private async Task<DomainError?> ToggleRegionAsync(
        Guid id,
        ToggleGeographyActiveRequest request,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var region = await db.Regions.FirstOrDefaultAsync(r => r.RegionId == id, ct);
        if (region is null)
        {
            return new DomainError("Administration.Geography.Regions.NotFound", ErrorKind.NotFound);
        }

        if (mutationSupport.ApplyExpectedRowVersion(region, request.RowVersion) is { } versionErr)
        {
            return versionErr;
        }

        var previousActive = region.IsActive;
        region.SetActive(request.IsActive, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            RegionsService.CatalogKey,
            "Region",
            region.RegionId,
            request.IsActive ? "REGION_ACTIVATED" : "REGION_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} region {region.NameEn}",
            new { IsActive = previousActive },
            new { region.IsActive },
            nowUtc,
            ct);

        return null;
    }

    private async Task<DomainError?> ToggleCityAsync(
        Guid id,
        ToggleGeographyActiveRequest request,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var city = await db.Cities.FirstOrDefaultAsync(c => c.CityId == id, ct);
        if (city is null)
        {
            return new DomainError("Administration.Geography.Cities.NotFound", ErrorKind.NotFound);
        }

        if (city.IsOtherOption && !request.IsActive)
        {
            return new DomainError("Administration.Geography.Cities.OtherOptionProtected", ErrorKind.Unprocessable);
        }

        if (mutationSupport.ApplyExpectedRowVersion(city, request.RowVersion) is { } versionErr)
        {
            return versionErr;
        }

        var previousActive = city.IsActive;
        city.SetActive(request.IsActive, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            CitiesService.CatalogKey,
            "City",
            city.CityId,
            request.IsActive ? "CITY_ACTIVATED" : "CITY_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} city {city.NameEn}",
            new { IsActive = previousActive },
            new { city.IsActive },
            nowUtc,
            ct);

        return null;
    }

    private async Task<DomainError?> ToggleDistrictAsync(
        Guid id,
        ToggleGeographyActiveRequest request,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var district = await db.Districts.FirstOrDefaultAsync(d => d.DistrictId == id, ct);
        if (district is null)
        {
            return new DomainError("Administration.Geography.Districts.NotFound", ErrorKind.NotFound);
        }

        if (district.IsOtherOption && !request.IsActive)
        {
            return new DomainError("Administration.Geography.Districts.OtherOptionProtected", ErrorKind.Unprocessable);
        }

        if (mutationSupport.ApplyExpectedRowVersion(district, request.RowVersion) is { } versionErr)
        {
            return versionErr;
        }

        var previousActive = district.IsActive;
        district.SetActive(request.IsActive, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            DistrictsService.CatalogKey,
            "District",
            district.DistrictId,
            request.IsActive ? "DISTRICT_ACTIVATED" : "DISTRICT_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} district {district.NameEn}",
            new { IsActive = previousActive },
            new { district.IsActive },
            nowUtc,
            ct);

        return null;
    }

    private async Task<DomainError?> ToggleLogisticsHubAsync(
        Guid id,
        ToggleGeographyActiveRequest request,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var hub = await db.LogisticsHubs.FirstOrDefaultAsync(h => h.HubId == id, ct);
        if (hub is null)
        {
            return new DomainError("Administration.Geography.Hubs.NotFound", ErrorKind.NotFound);
        }

        if (mutationSupport.ApplyExpectedRowVersion(hub, request.RowVersion) is { } versionErr)
        {
            return versionErr;
        }

        var previousActive = hub.IsActive;
        hub.SetActive(request.IsActive, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            "LOGISTICS_HUBS",
            "LogisticsHub",
            hub.HubId,
            request.IsActive ? "LOGISTICS_HUB_ACTIVATED" : "LOGISTICS_HUB_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} hub {hub.NameEn}",
            new { IsActive = previousActive },
            new { hub.IsActive },
            nowUtc,
            ct);

        return null;
    }

    public async Task<Result> VerifyAsync(
        string level,
        Guid id,
        VerifyGeographyEntityRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result.Failure(accessErr);
        }

        var status = request.VerificationStatus?.Trim() ?? string.Empty;
        if (status is not ("Verified" or "NeedsReview" or "Draft"))
        {
            return Result.Failure(new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var error = level.Trim().ToLowerInvariant() switch
        {
            "countries" => await VerifyCountryAsync(id, status, request, nowUtc, ct),
            "regions" => await VerifyRegionAsync(id, status, request, nowUtc, ct),
            "cities" => await VerifyCityAsync(id, status, request, nowUtc, ct),
            "districts" => await VerifyDistrictAsync(id, status, request, nowUtc, ct),
            "logistics-hubs" => await VerifyHubAsync(id, status, request, nowUtc, ct),
            _ => new DomainError("Administration.Geography.LevelNotImplemented", ErrorKind.NotFound),
        };

        if (error is not null)
        {
            return Result.Failure(error);
        }

        try
        {
            await db.SaveChangesAsync(ct);
            return Result.Success();
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }
    }

    private async Task<DomainError?> VerifyCountryAsync(Guid id, string status, VerifyGeographyEntityRequest req, DateTimeOffset nowUtc, CancellationToken ct)
    {
        var entity = await db.Countries.FirstOrDefaultAsync(c => c.CountryId == id, ct);
        if (entity is null) return new DomainError("Administration.Geography.Countries.NotFound", ErrorKind.NotFound);
        if (mutationSupport.ApplyExpectedRowVersion(entity, req.RowVersion) is { } err) return err;
        var prev = entity.VerificationStatus;
        entity.Update(entity.IsoAlpha2, entity.IsoAlpha3, entity.DialCode, entity.NameAr, entity.NameEn, entity.SortOrder, nowUtc,
            verificationStatus: status, verificationNotes: req.VerificationNotes ?? entity.VerificationNotes);
        await mutationSupport.BumpVersionAndAuditAsync(CountriesService.CatalogKey, "Country", entity.CountryId,
            "COUNTRY_VERIFICATION_UPDATED", $"Updated country {entity.IsoAlpha2} verification to {status}",
            new { VerificationStatus = prev }, new { VerificationStatus = status }, nowUtc, ct, req.VerificationNotes);
        return null;
    }

    private async Task<DomainError?> VerifyRegionAsync(Guid id, string status, VerifyGeographyEntityRequest req, DateTimeOffset nowUtc, CancellationToken ct)
    {
        var entity = await db.Regions.FirstOrDefaultAsync(r => r.RegionId == id, ct);
        if (entity is null) return new DomainError("Administration.Geography.Regions.NotFound", ErrorKind.NotFound);
        if (mutationSupport.ApplyExpectedRowVersion(entity, req.RowVersion) is { } err) return err;
        var prev = entity.VerificationStatus;
        entity.Update(entity.CountryId, entity.NameAr, entity.NameEn, entity.SortOrder, nowUtc,
            parentRegionId: entity.ParentRegionId, verificationStatus: status, verificationNotes: req.VerificationNotes ?? entity.VerificationNotes);
        await mutationSupport.BumpVersionAndAuditAsync(RegionsService.CatalogKey, "Region", entity.RegionId,
            "REGION_VERIFICATION_UPDATED", $"Updated region {entity.NameEn} verification to {status}",
            new { VerificationStatus = prev }, new { VerificationStatus = status }, nowUtc, ct, req.VerificationNotes);
        return null;
    }

    private async Task<DomainError?> VerifyCityAsync(Guid id, string status, VerifyGeographyEntityRequest req, DateTimeOffset nowUtc, CancellationToken ct)
    {
        var entity = await db.Cities.FirstOrDefaultAsync(c => c.CityId == id, ct);
        if (entity is null) return new DomainError("Administration.Geography.Cities.NotFound", ErrorKind.NotFound);
        if (mutationSupport.ApplyExpectedRowVersion(entity, req.RowVersion) is { } err) return err;
        var prev = entity.VerificationStatus;
        entity.SetVerification(status, req.VerificationNotes ?? entity.VerificationNotes, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(CitiesService.CatalogKey, "City", entity.CityId,
            "CITY_VERIFICATION_UPDATED", $"Updated city {entity.NameEn} verification to {status}",
            new { VerificationStatus = prev }, new { VerificationStatus = status }, nowUtc, ct, req.VerificationNotes);
        return null;
    }

    private async Task<DomainError?> VerifyDistrictAsync(Guid id, string status, VerifyGeographyEntityRequest req, DateTimeOffset nowUtc, CancellationToken ct)
    {
        var entity = await db.Districts.FirstOrDefaultAsync(d => d.DistrictId == id, ct);
        if (entity is null) return new DomainError("Administration.Geography.Districts.NotFound", ErrorKind.NotFound);
        if (mutationSupport.ApplyExpectedRowVersion(entity, req.RowVersion) is { } err) return err;
        var prev = entity.VerificationStatus;
        entity.SetVerification(status, req.VerificationNotes ?? entity.VerificationNotes, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(DistrictsService.CatalogKey, "District", entity.DistrictId,
            "DISTRICT_VERIFICATION_UPDATED", $"Updated district {entity.NameEn} verification to {status}",
            new { VerificationStatus = prev }, new { VerificationStatus = status }, nowUtc, ct, req.VerificationNotes);
        return null;
    }

    private async Task<DomainError?> VerifyHubAsync(Guid id, string status, VerifyGeographyEntityRequest req, DateTimeOffset nowUtc, CancellationToken ct)
    {
        var entity = await db.LogisticsHubs.FirstOrDefaultAsync(h => h.HubId == id, ct);
        if (entity is null) return new DomainError("Administration.Geography.Hubs.NotFound", ErrorKind.NotFound);
        if (mutationSupport.ApplyExpectedRowVersion(entity, req.RowVersion) is { } err) return err;
        var prev = entity.VerificationStatus;
        entity.SetVerification(status, req.VerificationNotes ?? entity.VerificationNotes, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync("LOGISTICS_HUBS", "LogisticsHub", entity.HubId,
            "LOGISTICS_HUB_VERIFICATION_UPDATED", $"Updated hub {entity.NameEn} verification to {status}",
            new { VerificationStatus = prev }, new { VerificationStatus = status }, nowUtc, ct, req.VerificationNotes);
        return null;
    }
}
