using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Geography;
using Hamoola.Modules.Administration.Resources;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Cities;

/// <summary>Handles Settlement/City catalog queries and commands with GIS spatial validation and protected "Other" invariants.</summary>
internal sealed class CitiesService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    ISpatialValidationQuery spatialQuery,
    IStringLocalizer<AdministrationResource> localizer,
    TimeProvider timeProvider)
{
    public const string CatalogKey = "CITIES";

    public Task<Result<IReadOnlyList<CityDto>>> ListByRegionAsync(Guid regionId, CancellationToken ct)
        => QueryCitiesAsync(countryId: null, regionId: regionId, excludeOtherOption: false, ct);

    public Task<Result<IReadOnlyList<CityDto>>> ListByCountryAsync(
        Guid countryId,
        Guid? regionId,
        bool excludeOtherOption,
        CancellationToken ct)
        => QueryCitiesAsync(countryId, regionId, excludeOtherOption, ct);

    private async Task<Result<IReadOnlyList<CityDto>>> QueryCitiesAsync(
        Guid? countryId,
        Guid? regionId,
        bool excludeOtherOption,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<CityDto>>.Failure(accessErr);
        }

        var query = db.Cities.AsNoTracking();
        if (countryId.HasValue)
        {
            query = query.Where(c => db.Regions.Any(r => r.RegionId == c.RegionId && r.CountryId == countryId.Value));
        }

        if (regionId.HasValue)
        {
            query = query.Where(c => c.RegionId == regionId.Value
                || db.Regions.Any(r => r.RegionId == c.RegionId && r.ParentRegionId == regionId.Value));
        }

        if (excludeOtherOption)
        {
            query = query.Where(c => !c.IsOtherOption);
        }

        var items = await query
            .OrderBy(c => c.IsOtherOption)
            .ThenBy(c => c.SortOrder)
            .ThenBy(c => c.NameAr)
            .Select(c => new CityDto(
                c.CityId,
                c.RegionId,
                c.NameAr,
                c.NameEn,
                c.CenterLatitude,
                c.CenterLongitude,
                c.GeofenceRadiusKm,
                c.IsOtherOption,
                c.SortOrder,
                c.IsActive,
                db.Districts.Count(d => d.CityId == c.CityId),
                c.RowVersion.ToString(),
                c.SettlementKind,
                c.DataSource,
                c.VerificationStatus,
                c.VerificationNotes,
                null,
                c.TimeZoneId))
            .ToListAsync(ct);

        return Result<IReadOnlyList<CityDto>>.Success(items);
    }

    public async Task<Result<CityDto>> CreateAsync(CityUpsertRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CityDto>.Failure(accessErr);
        }

        if (ValidateInput(request) is { } validationErr)
        {
            return Result<CityDto>.Failure(validationErr);
        }

        var region = await db.Regions.AsNoTracking().FirstOrDefaultAsync(r => r.RegionId == request.RegionId, ct);
        if (region is null)
        {
            return Result<CityDto>.Failure(
                new DomainError("Administration.Geography.Regions.NotFound", ErrorKind.NotFound));
        }

        var settlementKind = string.IsNullOrWhiteSpace(request.SettlementKind) ? "City" : request.SettlementKind.Trim();
        var spatial = await spatialQuery.ValidateCoordinatesAsync(
            region.CountryId,
            region.RegionId,
            request.CenterLatitude,
            request.CenterLongitude,
            settlementKind,
            ct);

        if (spatial.IsHardBlocked)
        {
            return Result<CityDto>.Failure(
                new DomainError(spatial.ErrorCode ?? "Administration.Geography.Spatial.OutsideCountry", ErrorKind.Unprocessable));
        }

        var verificationStatus = string.IsNullOrWhiteSpace(request.VerificationStatus)
            ? spatial.RecommendedVerificationStatus
            : request.VerificationStatus.Trim();
        var spatialWarning = spatial.HasWarning && spatial.WarningCode is not null
            ? localizer[spatial.WarningCode].Value
            : null;

        var nowUtc = timeProvider.GetUtcNow();
        var city = City.Create(
            request.RegionId,
            request.NameAr,
            request.NameEn,
            request.CenterLatitude,
            request.CenterLongitude,
            request.GeofenceRadiusKm,
            request.SortOrder,
            nowUtc,
            settlementKind: settlementKind,
            dataSource: string.IsNullOrWhiteSpace(request.DataSource) ? "Manual" : request.DataSource,
            verificationStatus: verificationStatus,
            verificationNotes: request.VerificationNotes,
            timeZoneId: request.TimeZoneId);

        db.Cities.Add(city);
        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "City",
            city.CityId,
            "CITY_CREATED",
            $"Created {city.SettlementKind} {city.NameEn}",
            previousState: null,
            newState: new
            {
                city.RegionId,
                city.SettlementKind,
                city.NameAr,
                city.NameEn,
                city.CenterLatitude,
                city.CenterLongitude,
                city.GeofenceRadiusKm,
                city.TimeZoneId,
                city.DataSource,
                city.VerificationStatus,
            },
            nowUtc,
            ct);

        await db.SaveChangesAsync(ct);

        return Result<CityDto>.Success(ToDto(city, 0, spatialWarning));
    }

    public async Task<Result<CityDto>> UpdateAsync(Guid cityId, CityUpsertRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CityDto>.Failure(accessErr);
        }

        if (ValidateInput(request) is { } validationErr)
        {
            return Result<CityDto>.Failure(validationErr);
        }

        var city = await db.Cities.FirstOrDefaultAsync(c => c.CityId == cityId, ct);
        if (city is null)
        {
            return Result<CityDto>.Failure(
                new DomainError("Administration.Geography.Cities.NotFound", ErrorKind.NotFound));
        }

        if (city.IsOtherOption)
        {
            return Result<CityDto>.Failure(
                new DomainError("Administration.Geography.Cities.OtherOptionProtected", ErrorKind.Unprocessable));
        }

        if (mutationSupport.ApplyExpectedRowVersion(city, request.RowVersion) is { } versionErr)
        {
            return Result<CityDto>.Failure(versionErr);
        }

        var region = await db.Regions.AsNoTracking().FirstOrDefaultAsync(r => r.RegionId == request.RegionId, ct);
        if (region is null)
        {
            return Result<CityDto>.Failure(
                new DomainError("Administration.Geography.Regions.NotFound", ErrorKind.NotFound));
        }

        var settlementKind = string.IsNullOrWhiteSpace(request.SettlementKind) ? city.SettlementKind : request.SettlementKind.Trim();
        var spatial = await spatialQuery.ValidateCoordinatesAsync(
            region.CountryId,
            region.RegionId,
            request.CenterLatitude,
            request.CenterLongitude,
            settlementKind,
            ct);

        if (spatial.IsHardBlocked)
        {
            return Result<CityDto>.Failure(
                new DomainError(spatial.ErrorCode ?? "Administration.Geography.Spatial.OutsideCountry", ErrorKind.Unprocessable));
        }

        var verificationStatus = string.IsNullOrWhiteSpace(request.VerificationStatus)
            ? spatial.RecommendedVerificationStatus
            : request.VerificationStatus.Trim();
        var spatialWarning = spatial.HasWarning && spatial.WarningCode is not null
            ? localizer[spatial.WarningCode].Value
            : null;

        var previousState = new
        {
            city.RegionId,
            city.SettlementKind,
            city.NameAr,
            city.NameEn,
            city.CenterLatitude,
            city.CenterLongitude,
            city.GeofenceRadiusKm,
            city.VerificationStatus,
            city.SortOrder,
        };

        var nowUtc = timeProvider.GetUtcNow();
        city.Update(
            request.RegionId,
            request.NameAr,
            request.NameEn,
            request.CenterLatitude,
            request.CenterLongitude,
            request.GeofenceRadiusKm,
            request.SortOrder,
            nowUtc,
            settlementKind,
            request.DataSource,
            verificationStatus,
            request.VerificationNotes,
            request.TimeZoneId);

        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "City",
            city.CityId,
            "CITY_UPDATED",
            $"Updated {city.SettlementKind} {city.NameEn}",
            previousState,
            new
            {
                city.RegionId,
                city.SettlementKind,
                city.NameAr,
                city.NameEn,
                city.CenterLatitude,
                city.CenterLongitude,
                city.GeofenceRadiusKm,
                city.TimeZoneId,
                city.VerificationStatus,
                city.SortOrder,
            },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<CityDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        var districtsCount = await db.Districts.AsNoTracking()
            .CountAsync(d => d.CityId == city.CityId, ct);

        return Result<CityDto>.Success(ToDto(city, districtsCount, spatialWarning));
    }

    private static CityDto ToDto(City city, int districtsCount, string? spatialWarning) => new(
        city.CityId,
        city.RegionId,
        city.NameAr,
        city.NameEn,
        city.CenterLatitude,
        city.CenterLongitude,
        city.GeofenceRadiusKm,
        city.IsOtherOption,
        city.SortOrder,
        city.IsActive,
        districtsCount,
        city.RowVersion.ToString(),
        city.SettlementKind,
        city.DataSource,
        city.VerificationStatus,
        city.VerificationNotes,
        spatialWarning,
        city.TimeZoneId);

    private static DomainError? ValidateInput(CityUpsertRequest request)
    {
        if (request.RegionId == Guid.Empty)
        {
            return new DomainError("Administration.Geography.Cities.RegionRequired", ErrorKind.Unprocessable);
        }

        if (string.IsNullOrWhiteSpace(request.NameAr) || string.IsNullOrWhiteSpace(request.NameEn))
        {
            return new DomainError("Administration.Geography.Cities.RequiredNames", ErrorKind.Unprocessable);
        }

        if (request.CenterLatitude is < -90m or > 90m || request.CenterLongitude is < -180m or > 180m)
        {
            return new DomainError("Administration.Geography.Cities.InvalidCoordinates", ErrorKind.Unprocessable);
        }

        if (request.GeofenceRadiusKm <= 0m)
        {
            return new DomainError("Administration.Geography.Cities.InvalidRadius", ErrorKind.Unprocessable);
        }

        if (!IanaTimeZoneId.IsValid(request.TimeZoneId))
        {
            return new DomainError("Administration.Geography.InvalidTimeZoneId", ErrorKind.Validation);
        }

        if (!string.IsNullOrWhiteSpace(request.SettlementKind)
            && !GeographyGovernanceConstants.SettlementKinds.Contains(request.SettlementKind.Trim()))
        {
            return new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation);
        }

        if (!string.IsNullOrWhiteSpace(request.DataSource)
            && !GeographyGovernanceConstants.DataSources.Contains(request.DataSource.Trim()))
        {
            return new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation);
        }

        if (!string.IsNullOrWhiteSpace(request.VerificationStatus)
            && !GeographyGovernanceConstants.VerificationStatuses.Contains(request.VerificationStatus.Trim()))
        {
            return new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation);
        }

        return null;
    }
}
