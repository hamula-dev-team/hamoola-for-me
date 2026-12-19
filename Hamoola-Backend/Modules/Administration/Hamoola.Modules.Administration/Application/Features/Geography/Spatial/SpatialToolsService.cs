using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Resources;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Spatial;

/// <summary>
/// Provides coordinate spatial validation previews, simplified boundary geometry previews,
/// and Catalog/Spatial readiness summaries per country.
/// </summary>
internal sealed class SpatialToolsService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    ISpatialValidationQuery spatialQuery,
    IStringLocalizer<AdministrationResource> localizer)
{
    public async Task<Result<SpatialValidatePreviewResponse>> ValidatePreviewAsync(
        SpatialValidatePreviewRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<SpatialValidatePreviewResponse>.Failure(accessErr);
        }

        if (request.Latitude is < -90m or > 90m || request.Longitude is < -180m or > 180m)
        {
            return Result<SpatialValidatePreviewResponse>.Failure(
                new DomainError("Administration.Geography.Cities.InvalidCoordinates", ErrorKind.Unprocessable));
        }

        var result = await spatialQuery.ValidateCoordinatesAsync(
            request.CountryId,
            request.RegionId,
            request.Latitude,
            request.Longitude,
            request.TargetEntityKind.Trim(),
            ct);

        string? message = null;
        var msgKey = result.ErrorCode ?? result.WarningCode;
        if (!string.IsNullOrWhiteSpace(msgKey))
        {
            message = localizer[msgKey].Value;
        }

        return Result<SpatialValidatePreviewResponse>.Success(new SpatialValidatePreviewResponse(
            result.IsHardBlocked,
            result.HasWarning,
            message,
            result.RecommendedVerificationStatus,
            result.MatchedCountryId,
            result.MatchedCountryIso2,
            result.MatchedCountryNameAr,
            result.MatchedRegionId,
            result.MatchedRegionNameAr,
            result.MatchedSubRegionId,
            result.MatchedSubRegionNameAr,
            result.DistanceToAssignedBoundaryMeters));
    }

    /// <summary>
    /// Legacy direct boundary overwrite endpoint is permanently disabled to protect approved production boundaries.
    /// All boundary updates must pass through the Fetch Draft -> Review -> Explicit Approve workflow.
    /// </summary>
    public Task<Result<GeoImportBatchSummaryDto>> ImportBoundaryAsync(
        BoundaryImportRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Task.FromResult(Result<GeoImportBatchSummaryDto>.Failure(accessErr));
        }

        _ = request;
        _ = ct;
        return Task.FromResult(Result<GeoImportBatchSummaryDto>.Failure(
            new DomainError("Administration.Geography.Boundaries.DirectOverwriteDisabled", ErrorKind.Conflict)));
    }

    public async Task<Result<GeographyCoverageSummaryDto>> GetCoverageSummaryAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<GeographyCoverageSummaryDto>.Failure(accessErr);
        }

        var countries = await db.Countries
            .AsNoTracking()
            .OrderBy(c => c.SortOrder)
            .Select(c => new CountryCoverageSummaryDto(
                c.CountryId,
                c.IsoAlpha2,
                c.NameAr,
                c.NameEn,
                c.BoundaryQuality,
                c.VerificationStatus,
                db.Regions.Count(r => r.CountryId == c.CountryId && r.AdminLevel == 1),
                db.Regions.Count(r => r.CountryId == c.CountryId && r.AdminLevel == 2),
                db.Regions.Count(r => r.CountryId == c.CountryId && r.BoundaryQuality != "None"),
                db.Cities.Count(city =>
                    city.VerificationStatus == "Verified" &&
                    city.IsActive &&
                    db.Regions.Any(r => r.RegionId == city.RegionId && r.CountryId == c.CountryId)),
                db.Districts.Count(d =>
                    d.VerificationStatus == "Verified" &&
                    d.IsActive &&
                    db.Cities.Any(city => city.CityId == d.CityId && db.Regions.Any(r => r.RegionId == city.RegionId && r.CountryId == c.CountryId))),
                db.LogisticsHubs.Count(h =>
                    h.VerificationStatus == "Verified" &&
                    h.IsActive &&
                    db.Regions.Any(r => r.RegionId == h.RegionId && r.CountryId == c.CountryId)),
                db.Cities.Count(city =>
                    city.VerificationStatus == "NeedsReview" &&
                    db.Regions.Any(r => r.RegionId == city.RegionId && r.CountryId == c.CountryId))
                + db.LogisticsHubs.Count(h =>
                    h.VerificationStatus == "NeedsReview" &&
                    db.Regions.Any(r => r.RegionId == h.RegionId && r.CountryId == c.CountryId)),
                db.CustomLocationSuggestions.Count(s => s.CountryId == c.CountryId && s.Status == "Pending")))
            .ToListAsync(ct);

        var batches = await db.GeoImportBatches
            .AsNoTracking()
            .OrderByDescending(b => b.ImportedAtUtc)
            .Take(10)
            .Select(b => new GeoImportBatchSummaryDto(
                b.BatchId,
                b.SourceName,
                b.SourceVersion,
                b.LicenseCode,
                b.AttributionText,
                b.ScopeNotes,
                b.RecordsAffectedCount,
                b.ImportedAtUtc))
            .ToListAsync(ct);

        return Result<GeographyCoverageSummaryDto>.Success(new GeographyCoverageSummaryDto(countries, batches));
    }

    public async Task<Result<BoundaryPreviewGeoJsonDto>> GetBoundaryPreviewAsync(
        string targetLevel,
        Guid targetId,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<BoundaryPreviewGeoJsonDto>.Failure(accessErr);
        }

        var normalized = targetLevel.Trim().ToLowerInvariant();
        if (normalized is not ("country" or "region"))
        {
            return Result<BoundaryPreviewGeoJsonDto>.Failure(
                new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation));
        }

        var geoJson = await spatialQuery.GetSimplifiedBoundaryGeoJsonAsync(normalized, targetId, ct);
        return Result<BoundaryPreviewGeoJsonDto>.Success(new BoundaryPreviewGeoJsonDto(
            targetId,
            normalized == "country" ? "Country" : "Region",
            geoJson));
    }
}
