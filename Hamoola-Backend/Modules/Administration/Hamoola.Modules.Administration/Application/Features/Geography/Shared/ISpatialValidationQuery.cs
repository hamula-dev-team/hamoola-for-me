namespace Hamoola.Modules.Administration.Application.Features.Geography.Shared;

/// <summary>Result of validating coordinates against PostGIS authoritative country/region boundaries.</summary>
public sealed record SpatialValidationResult(
    bool IsHardBlocked,
    bool HasWarning,
    string? ErrorCode,
    string? WarningCode,
    string RecommendedVerificationStatus,
    Guid? MatchedCountryId,
    string? MatchedCountryIso2,
    string? MatchedCountryNameAr,
    Guid? MatchedRegionId,
    string? MatchedRegionNameAr,
    Guid? MatchedSubRegionId,
    string? MatchedSubRegionNameAr,
    double? DistanceToAssignedBoundaryMeters);

/// <summary>Application abstraction over PostGIS boundary checks, advisory locking, and GeoJSON boundary imports.</summary>
internal interface ISpatialValidationQuery
{
    Task<SpatialValidationResult> ValidateCoordinatesAsync(
        Guid countryId,
        Guid regionId,
        decimal latitude,
        decimal longitude,
        string targetEntityKind,
        CancellationToken ct);

    Task<Guid?> FindMatchingGeoSuggestionAsync(
        Guid countryId,
        Guid parentRegionId,
        Guid? parentCityId,
        string targetLevel,
        string normalizedEnteredName,
        decimal latitude,
        decimal longitude,
        double radiusMeters,
        CancellationToken ct,
        string? normalizedPendingParentCityName = null);

    Task ExecuteInTransactionAsync(
        string advisoryLockKey,
        Func<CancellationToken, Task> action,
        CancellationToken ct);

    Task<string?> GetSimplifiedBoundaryGeoJsonAsync(
        string targetLevel,
        Guid targetId,
        CancellationToken ct);

    Task<PublicSpatialResolveDto> ResolveCoordinatesAsync(
        decimal latitude,
        decimal longitude,
        CancellationToken ct);
}

/// <summary>Public read-only spatial reverse-lookup result for map pins in ShipperWeb/ShipperApp.</summary>
public sealed record PublicSpatialResolveDto(
    bool MatchedInCatalog,
    decimal Latitude,
    decimal Longitude,
    ResolvedCountryDto? Country,
    ResolvedRegionDto? PrimaryRegion,
    ResolvedRegionDto? SubRegion,
    ResolvedNearestCityDto? NearestCity,
    IReadOnlyList<ResolvedNearbyHubDto> NearbyHubs);

public sealed record ResolvedCountryDto(
    Guid CountryId,
    string IsoAlpha2,
    string NameAr,
    string NameEn,
    string PrimaryRegionLabelAr,
    string PrimaryRegionLabelEn,
    string? SecondaryRegionLabelAr,
    string? SecondaryRegionLabelEn);

public sealed record ResolvedRegionDto(
    Guid RegionId,
    string NameAr,
    string NameEn,
    short AdminLevel);

public sealed record ResolvedNearestCityDto(
    Guid CityId,
    Guid RegionId,
    string NameAr,
    string NameEn,
    double DistanceKm);

public sealed record ResolvedNearbyHubDto(
    Guid HubId,
    Guid RegionId,
    Guid? CityId,
    string HubKind,
    string NameAr,
    string NameEn,
    double DistanceKm);
