using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Geography;
using Hamoola.Modules.Administration.Resources;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Districts;

/// <summary>Handles District/Uzlah catalog queries and commands with optional paired GIS bounds and spatial validation.</summary>
internal sealed class DistrictsService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    ISpatialValidationQuery spatialQuery,
    IStringLocalizer<AdministrationResource> localizer,
    TimeProvider timeProvider)
{
    public const string CatalogKey = "DISTRICTS";

    public async Task<Result<IReadOnlyList<DistrictDto>>> ListByCityAsync(Guid cityId, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<DistrictDto>>.Failure(accessErr);
        }

        var items = await db.Districts
            .AsNoTracking()
            .Where(d => d.CityId == cityId)
            .OrderBy(d => d.IsOtherOption)
            .ThenBy(d => d.SortOrder)
            .ThenBy(d => d.NameAr)
            .Select(d => new DistrictDto(
                d.DistrictId,
                d.CityId,
                d.NameAr,
                d.NameEn,
                d.CenterLatitude,
                d.CenterLongitude,
                d.GeofenceRadiusKm,
                d.IsOtherOption,
                d.SortOrder,
                d.IsActive,
                d.RowVersion.ToString(),
                d.LocalUnitKind,
                d.DataSource,
                d.VerificationStatus,
                d.VerificationNotes))
            .ToListAsync(ct);

        return Result<IReadOnlyList<DistrictDto>>.Success(items);
    }

    public async Task<Result<DistrictDto>> CreateAsync(DistrictUpsertRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<DistrictDto>.Failure(accessErr);
        }

        if (ValidateInput(request) is { } validationErr)
        {
            return Result<DistrictDto>.Failure(validationErr);
        }

        var cityInfo = await (
            from c in db.Cities.AsNoTracking()
            join r in db.Regions.AsNoTracking() on c.RegionId equals r.RegionId
            where c.CityId == request.CityId
            select new { c.CityId, r.RegionId, r.CountryId })
            .FirstOrDefaultAsync(ct);

        if (cityInfo is null)
        {
            return Result<DistrictDto>.Failure(
                new DomainError("Administration.Geography.Cities.NotFound", ErrorKind.NotFound));
        }

        string? spatialWarning = null;
        var verificationStatus = string.IsNullOrWhiteSpace(request.VerificationStatus)
            ? "Verified"
            : request.VerificationStatus.Trim();

        if (request.CenterLatitude.HasValue && request.CenterLongitude.HasValue)
        {
            var spatial = await spatialQuery.ValidateCoordinatesAsync(
                cityInfo.CountryId,
                cityInfo.RegionId,
                request.CenterLatitude.Value,
                request.CenterLongitude.Value,
                "District",
                ct);

            if (spatial.IsHardBlocked)
            {
                return Result<DistrictDto>.Failure(
                    new DomainError(spatial.ErrorCode ?? "Administration.Geography.Spatial.OutsideCountry", ErrorKind.Unprocessable));
            }

            if (string.IsNullOrWhiteSpace(request.VerificationStatus))
            {
                verificationStatus = spatial.RecommendedVerificationStatus;
            }
            if (spatial.HasWarning && spatial.WarningCode is not null)
            {
                spatialWarning = localizer[spatial.WarningCode].Value;
            }
        }

        var nowUtc = timeProvider.GetUtcNow();
        var district = District.Create(
            request.CityId,
            request.NameAr,
            request.NameEn,
            request.CenterLatitude,
            request.CenterLongitude,
            request.GeofenceRadiusKm,
            request.SortOrder,
            nowUtc,
            localUnitKind: string.IsNullOrWhiteSpace(request.LocalUnitKind) ? "Neighborhood" : request.LocalUnitKind,
            dataSource: string.IsNullOrWhiteSpace(request.DataSource) ? "Manual" : request.DataSource,
            verificationStatus: verificationStatus,
            verificationNotes: request.VerificationNotes);

        db.Districts.Add(district);
        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "District",
            district.DistrictId,
            "DISTRICT_CREATED",
            $"Created {district.LocalUnitKind} {district.NameEn}",
            previousState: null,
            newState: new
            {
                district.CityId,
                district.LocalUnitKind,
                district.NameAr,
                district.NameEn,
                district.CenterLatitude,
                district.CenterLongitude,
                district.GeofenceRadiusKm,
                district.VerificationStatus,
            },
            nowUtc,
            ct);

        await db.SaveChangesAsync(ct);

        return Result<DistrictDto>.Success(ToDto(district, spatialWarning));
    }

    public async Task<Result<DistrictDto>> UpdateAsync(Guid districtId, DistrictUpsertRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<DistrictDto>.Failure(accessErr);
        }

        if (ValidateInput(request) is { } validationErr)
        {
            return Result<DistrictDto>.Failure(validationErr);
        }

        var district = await db.Districts.FirstOrDefaultAsync(d => d.DistrictId == districtId, ct);
        if (district is null)
        {
            return Result<DistrictDto>.Failure(
                new DomainError("Administration.Geography.Districts.NotFound", ErrorKind.NotFound));
        }

        if (district.IsOtherOption)
        {
            return Result<DistrictDto>.Failure(
                new DomainError("Administration.Geography.Districts.OtherOptionProtected", ErrorKind.Unprocessable));
        }

        if (mutationSupport.ApplyExpectedRowVersion(district, request.RowVersion) is { } versionErr)
        {
            return Result<DistrictDto>.Failure(versionErr);
        }

        var cityInfo = await (
            from c in db.Cities.AsNoTracking()
            join r in db.Regions.AsNoTracking() on c.RegionId equals r.RegionId
            where c.CityId == request.CityId
            select new { c.CityId, r.RegionId, r.CountryId })
            .FirstOrDefaultAsync(ct);

        if (cityInfo is null)
        {
            return Result<DistrictDto>.Failure(
                new DomainError("Administration.Geography.Cities.NotFound", ErrorKind.NotFound));
        }

        string? spatialWarning = null;
        var verificationStatus = string.IsNullOrWhiteSpace(request.VerificationStatus)
            ? district.VerificationStatus
            : request.VerificationStatus.Trim();

        if (request.CenterLatitude.HasValue && request.CenterLongitude.HasValue)
        {
            var spatial = await spatialQuery.ValidateCoordinatesAsync(
                cityInfo.CountryId,
                cityInfo.RegionId,
                request.CenterLatitude.Value,
                request.CenterLongitude.Value,
                "District",
                ct);

            if (spatial.IsHardBlocked)
            {
                return Result<DistrictDto>.Failure(
                    new DomainError(spatial.ErrorCode ?? "Administration.Geography.Spatial.OutsideCountry", ErrorKind.Unprocessable));
            }

            if (string.IsNullOrWhiteSpace(request.VerificationStatus))
            {
                verificationStatus = spatial.RecommendedVerificationStatus;
            }
            if (spatial.HasWarning && spatial.WarningCode is not null)
            {
                spatialWarning = localizer[spatial.WarningCode].Value;
            }
        }

        var previousState = new
        {
            district.CityId,
            district.LocalUnitKind,
            district.NameAr,
            district.NameEn,
            district.CenterLatitude,
            district.CenterLongitude,
            district.GeofenceRadiusKm,
            district.VerificationStatus,
            district.SortOrder,
        };

        var nowUtc = timeProvider.GetUtcNow();
        district.Update(
            request.CityId,
            request.NameAr,
            request.NameEn,
            request.CenterLatitude,
            request.CenterLongitude,
            request.GeofenceRadiusKm,
            request.SortOrder,
            nowUtc,
            request.LocalUnitKind,
            request.DataSource,
            verificationStatus,
            request.VerificationNotes);

        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "District",
            district.DistrictId,
            "DISTRICT_UPDATED",
            $"Updated {district.LocalUnitKind} {district.NameEn}",
            previousState,
            new
            {
                district.CityId,
                district.LocalUnitKind,
                district.NameAr,
                district.NameEn,
                district.CenterLatitude,
                district.CenterLongitude,
                district.GeofenceRadiusKm,
                district.VerificationStatus,
                district.SortOrder,
            },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<DistrictDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<DistrictDto>.Success(ToDto(district, spatialWarning));
    }

    private static DistrictDto ToDto(District district, string? spatialWarning) => new(
        district.DistrictId,
        district.CityId,
        district.NameAr,
        district.NameEn,
        district.CenterLatitude,
        district.CenterLongitude,
        district.GeofenceRadiusKm,
        district.IsOtherOption,
        district.SortOrder,
        district.IsActive,
        district.RowVersion.ToString(),
        district.LocalUnitKind,
        district.DataSource,
        district.VerificationStatus,
        district.VerificationNotes,
        spatialWarning);

    private static DomainError? ValidateInput(DistrictUpsertRequest request)
    {
        if (request.CityId == Guid.Empty)
        {
            return new DomainError("Administration.Geography.Districts.CityRequired", ErrorKind.Unprocessable);
        }

        if (string.IsNullOrWhiteSpace(request.NameAr) || string.IsNullOrWhiteSpace(request.NameEn))
        {
            return new DomainError("Administration.Geography.Districts.RequiredNames", ErrorKind.Unprocessable);
        }

        if (request.CenterLatitude.HasValue != request.CenterLongitude.HasValue)
        {
            return new DomainError("Administration.Geography.Districts.CoordinatePairRequired", ErrorKind.Unprocessable);
        }

        if (request.CenterLatitude.HasValue
            && (request.CenterLatitude.Value is < -90m or > 90m
                || request.CenterLongitude!.Value is < -180m or > 180m))
        {
            return new DomainError("Administration.Geography.Districts.InvalidCoordinates", ErrorKind.Unprocessable);
        }

        if (request.GeofenceRadiusKm.HasValue && request.GeofenceRadiusKm.Value <= 0m)
        {
            return new DomainError("Administration.Geography.Districts.InvalidRadius", ErrorKind.Unprocessable);
        }

        if (!string.IsNullOrWhiteSpace(request.LocalUnitKind)
            && !GeographyGovernanceConstants.LocalUnitKinds.Contains(request.LocalUnitKind.Trim()))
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
