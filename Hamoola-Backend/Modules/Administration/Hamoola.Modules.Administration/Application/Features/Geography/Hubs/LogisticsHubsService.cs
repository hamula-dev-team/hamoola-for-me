using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Geography;
using Hamoola.Modules.Administration.Resources;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Hubs;

/// <summary>Handles public shared Logistics Hubs (Ports, Border Crossings, Industrial Zones).</summary>
internal sealed class LogisticsHubsService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    ISpatialValidationQuery spatialQuery,
    IStringLocalizer<AdministrationResource> localizer,
    TimeProvider timeProvider)
{
    public const string CatalogKey = "LOGISTICS_HUBS";

    public Task<Result<IReadOnlyList<LogisticsHubDto>>> ListByRegionAsync(
        Guid regionId,
        string? hubKind,
        CancellationToken ct)
        => QueryHubsAsync(countryId: null, regionId: regionId, hubKind: hubKind, ct);

    public Task<Result<IReadOnlyList<LogisticsHubDto>>> ListByCountryAsync(
        Guid countryId,
        Guid? regionId,
        string? hubKind,
        CancellationToken ct)
        => QueryHubsAsync(countryId, regionId, hubKind, ct);

    private async Task<Result<IReadOnlyList<LogisticsHubDto>>> QueryHubsAsync(
        Guid? countryId,
        Guid? regionId,
        string? hubKind,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<LogisticsHubDto>>.Failure(accessErr);
        }

        var query = db.LogisticsHubs.AsNoTracking();
        if (countryId.HasValue)
        {
            query = query.Where(h => db.Regions.Any(r => r.RegionId == h.RegionId && r.CountryId == countryId.Value));
        }

        if (regionId.HasValue)
        {
            query = query.Where(h => h.RegionId == regionId.Value
                || db.Regions.Any(r => r.RegionId == h.RegionId && r.ParentRegionId == regionId.Value));
        }

        if (!string.IsNullOrWhiteSpace(hubKind))
        {
            var normalizedKind = hubKind.Trim();
            query = query.Where(h => h.HubKind == normalizedKind);
        }

        var items = await query
            .OrderBy(h => h.SortOrder)
            .ThenBy(h => h.NameAr)
            .Select(h => ToDto(h, null))
            .ToListAsync(ct);

        return Result<IReadOnlyList<LogisticsHubDto>>.Success(items);
    }

    public async Task<Result<LogisticsHubDto>> CreateAsync(
        LogisticsHubUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<LogisticsHubDto>.Failure(accessErr);
        }

        if (ValidateInput(request) is { } validationErr)
        {
            return Result<LogisticsHubDto>.Failure(validationErr);
        }

        var region = await db.Regions.AsNoTracking().FirstOrDefaultAsync(r => r.RegionId == request.RegionId, ct);
        if (region is null)
        {
            return Result<LogisticsHubDto>.Failure(
                new DomainError("Administration.Geography.Regions.NotFound", ErrorKind.NotFound));
        }

        if (await ValidateOptionalCityAsync(request.CityId, request.RegionId, ct) is { } cityErr)
        {
            return Result<LogisticsHubDto>.Failure(cityErr);
        }

        var spatial = await spatialQuery.ValidateCoordinatesAsync(
            region.CountryId,
            region.RegionId,
            request.CenterLatitude,
            request.CenterLongitude,
            request.HubKind.Trim(),
            ct);

        if (spatial.IsHardBlocked)
        {
            return Result<LogisticsHubDto>.Failure(
                new DomainError(spatial.ErrorCode ?? "Administration.Geography.Spatial.OutsideCountry", ErrorKind.Unprocessable));
        }

        var verificationStatus = string.IsNullOrWhiteSpace(request.VerificationStatus)
            ? spatial.RecommendedVerificationStatus
            : request.VerificationStatus.Trim();
        var spatialWarning = spatial.HasWarning && spatial.WarningCode is not null
            ? localizer[spatial.WarningCode].Value
            : null;

        var nowUtc = timeProvider.GetUtcNow();
        var hub = LogisticsHub.Create(
            request.RegionId,
            request.CityId,
            request.HubKind,
            request.NameAr,
            request.NameEn,
            request.CenterLatitude,
            request.CenterLongitude,
            request.GeofenceRadiusKm,
            request.SortOrder,
            nowUtc,
            dataSource: string.IsNullOrWhiteSpace(request.DataSource) ? "Manual" : request.DataSource,
            verificationStatus: verificationStatus,
            verificationNotes: request.VerificationNotes,
            timeZoneId: request.TimeZoneId);

        db.LogisticsHubs.Add(hub);
        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "LogisticsHub",
            hub.HubId,
            "LOGISTICS_HUB_CREATED",
            $"Created {hub.HubKind} {hub.NameEn}",
            previousState: null,
            newState: new
            {
                hub.RegionId,
                hub.CityId,
                hub.HubKind,
                hub.NameAr,
                hub.NameEn,
                hub.CenterLatitude,
                hub.CenterLongitude,
                hub.TimeZoneId,
                hub.VerificationStatus,
            },
            nowUtc,
            ct);

        await db.SaveChangesAsync(ct);

        return Result<LogisticsHubDto>.Success(ToDto(hub, spatialWarning));
    }

    public async Task<Result<LogisticsHubDto>> UpdateAsync(
        Guid hubId,
        LogisticsHubUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<LogisticsHubDto>.Failure(accessErr);
        }

        if (ValidateInput(request) is { } validationErr)
        {
            return Result<LogisticsHubDto>.Failure(validationErr);
        }

        var hub = await db.LogisticsHubs.FirstOrDefaultAsync(h => h.HubId == hubId, ct);
        if (hub is null)
        {
            return Result<LogisticsHubDto>.Failure(
                new DomainError("Administration.Geography.Hubs.NotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(hub, request.RowVersion) is { } versionErr)
        {
            return Result<LogisticsHubDto>.Failure(versionErr);
        }

        var region = await db.Regions.AsNoTracking().FirstOrDefaultAsync(r => r.RegionId == request.RegionId, ct);
        if (region is null)
        {
            return Result<LogisticsHubDto>.Failure(
                new DomainError("Administration.Geography.Regions.NotFound", ErrorKind.NotFound));
        }

        if (await ValidateOptionalCityAsync(request.CityId, request.RegionId, ct) is { } cityErr)
        {
            return Result<LogisticsHubDto>.Failure(cityErr);
        }

        var spatial = await spatialQuery.ValidateCoordinatesAsync(
            region.CountryId,
            region.RegionId,
            request.CenterLatitude,
            request.CenterLongitude,
            request.HubKind.Trim(),
            ct);

        if (spatial.IsHardBlocked)
        {
            return Result<LogisticsHubDto>.Failure(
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
            hub.RegionId,
            hub.CityId,
            hub.HubKind,
            hub.NameAr,
            hub.NameEn,
            hub.CenterLatitude,
            hub.CenterLongitude,
            hub.VerificationStatus,
            hub.SortOrder,
        };

        var nowUtc = timeProvider.GetUtcNow();
        hub.Update(
            request.RegionId,
            request.CityId,
            request.HubKind,
            request.NameAr,
            request.NameEn,
            request.CenterLatitude,
            request.CenterLongitude,
            request.GeofenceRadiusKm,
            request.SortOrder,
            nowUtc,
            request.DataSource,
            verificationStatus,
            request.VerificationNotes,
            request.TimeZoneId);

        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "LogisticsHub",
            hub.HubId,
            "LOGISTICS_HUB_UPDATED",
            $"Updated {hub.HubKind} {hub.NameEn}",
            previousState,
            new
            {
                hub.RegionId,
                hub.CityId,
                hub.HubKind,
                hub.NameAr,
                hub.NameEn,
                hub.CenterLatitude,
                hub.CenterLongitude,
                hub.TimeZoneId,
                hub.VerificationStatus,
                hub.SortOrder,
            },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<LogisticsHubDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<LogisticsHubDto>.Success(ToDto(hub, spatialWarning));
    }

    private async Task<DomainError?> ValidateOptionalCityAsync(
        Guid? cityId,
        Guid regionId,
        CancellationToken ct)
    {
        if (!cityId.HasValue)
        {
            return null;
        }

        var city = await db.Cities.AsNoTracking().FirstOrDefaultAsync(c => c.CityId == cityId.Value, ct);
        if (city is null)
        {
            return new DomainError("Administration.Geography.Cities.NotFound", ErrorKind.NotFound);
        }

        if (city.RegionId != regionId)
        {
            return new DomainError("Administration.Geography.Hubs.CityRegionMismatch", ErrorKind.Unprocessable);
        }

        if (city.IsOtherOption)
        {
            return new DomainError("Administration.Geography.Hubs.CannotLinkOtherCity", ErrorKind.Unprocessable);
        }

        return null;
    }

    internal static LogisticsHubDto ToDto(LogisticsHub hub, string? spatialWarning) => new(
        hub.HubId,
        hub.RegionId,
        hub.CityId,
        hub.HubKind,
        hub.NameAr,
        hub.NameEn,
        hub.CenterLatitude,
        hub.CenterLongitude,
        hub.GeofenceRadiusKm,
        hub.SortOrder,
        hub.IsActive,
        hub.DataSource,
        hub.VerificationStatus,
        hub.VerificationNotes,
        hub.RowVersion.ToString(),
        spatialWarning,
        hub.TimeZoneId);

    private static DomainError? ValidateInput(LogisticsHubUpsertRequest request)
    {
        if (request.RegionId == Guid.Empty)
        {
            return new DomainError("Administration.Geography.Cities.RegionRequired", ErrorKind.Unprocessable);
        }

        if (!GeographyGovernanceConstants.HubKinds.Contains(request.HubKind?.Trim() ?? string.Empty))
        {
            return new DomainError("Administration.Geography.Hubs.InvalidKind", ErrorKind.Validation);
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
