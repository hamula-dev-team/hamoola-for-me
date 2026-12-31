using System.Text.Json.Serialization;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Shared;

/// <summary>Current synchronization version numbers for each geography catalog table.</summary>
public sealed record GeographyVersionsDto(
    [property: JsonPropertyName("COUNTRIES")] long Countries,
    [property: JsonPropertyName("REGIONS")] long Regions,
    [property: JsonPropertyName("CITIES")] long Cities,
    [property: JsonPropertyName("DISTRICTS")] long Districts,
    [property: JsonPropertyName("LOGISTICS_HUBS")] long LogisticsHubs = 1,
    [property: JsonPropertyName("LOGISTICS_HUB_ACCESS_POINTS")] long LogisticsHubAccessPoints = 1);

/// <summary>Platform country catalog item returned to AdminWeb and API consumers.</summary>
public sealed record CountryDto(
    Guid CountryId,
    string IsoAlpha2,
    string IsoAlpha3,
    string DialCode,
    string NameAr,
    string NameEn,
    int SortOrder,
    bool IsActive,
    int RegionsCount,
    int ActiveCitiesCount,
    string RowVersion,
    string PrimaryRegionLabelAr = "المنطقة الإدارية",
    string PrimaryRegionLabelEn = "Administrative Region",
    string? SecondaryRegionLabelAr = null,
    string? SecondaryRegionLabelEn = null,
    string BoundaryQuality = "None",
    Guid? BoundaryImportBatchId = null,
    string DataSource = "Manual",
    string VerificationStatus = "NeedsReview",
    string? VerificationNotes = null);

/// <summary>Governorate / administrative region item (Level 1 or Level 2) belonging to a country.</summary>
public sealed record RegionDto(
    Guid RegionId,
    Guid CountryId,
    string NameAr,
    string NameEn,
    int SortOrder,
    bool IsActive,
    int ActiveCitiesCount,
    string RowVersion,
    Guid? ParentRegionId = null,
    short AdminLevel = 1,
    short? ParentAdminLevel = null,
    string BoundaryQuality = "None",
    Guid? BoundaryImportBatchId = null,
    string DataSource = "Manual",
    string VerificationStatus = "NeedsReview",
    string? VerificationNotes = null,
    int SubRegionsCount = 0,
    int ActiveHubsCount = 0);

/// <summary>Platform settlement/city catalog item with GIS center coordinates and verification status.</summary>
public sealed record CityDto(
    Guid CityId,
    Guid RegionId,
    string NameAr,
    string NameEn,
    decimal CenterLatitude,
    decimal CenterLongitude,
    decimal GeofenceRadiusKm,
    bool IsOtherOption,
    int SortOrder,
    bool IsActive,
    int DistrictsCount,
    string RowVersion,
    string SettlementKind = "City",
    string DataSource = "Manual",
    string VerificationStatus = "NeedsReview",
    string? VerificationNotes = null,
    string? SpatialWarning = null,
    string? TimeZoneId = null);

/// <summary>Sub-city district or sector catalog item with optional GIS override.</summary>
public sealed record DistrictDto(
    Guid DistrictId,
    Guid CityId,
    string NameAr,
    string NameEn,
    decimal? CenterLatitude,
    decimal? CenterLongitude,
    decimal? GeofenceRadiusKm,
    bool IsOtherOption,
    int SortOrder,
    bool IsActive,
    string RowVersion,
    string LocalUnitKind = "Neighborhood",
    string DataSource = "Manual",
    string VerificationStatus = "NeedsReview",
    string? VerificationNotes = null,
    string? SpatialWarning = null);

/// <summary>Public shared logistics facility representation (Port, Border Crossing, Industrial Zone).</summary>
public sealed record LogisticsHubDto(
    Guid HubId,
    Guid RegionId,
    Guid? CityId,
    string HubKind,
    string NameAr,
    string NameEn,
    decimal CenterLatitude,
    decimal CenterLongitude,
    decimal GeofenceRadiusKm,
    int SortOrder,
    bool IsActive,
    string DataSource,
    string VerificationStatus,
    string? VerificationNotes,
    string RowVersion,
    string? SpatialWarning = null,
    string? TimeZoneId = null);

/// <summary>Physical access point / gate (1:N) inside a Logistics Hub.</summary>
public sealed record LogisticsHubAccessPointDto(
    Guid AccessPointId,
    Guid HubId,
    string AccessPointKind,
    string NameAr,
    string NameEn,
    decimal Latitude,
    decimal Longitude,
    bool IsPrimary,
    string? TruckAccessNotes,
    int SortOrder,
    bool IsActive,
    string VerificationStatus,
    string? VerificationNotes,
    string RowVersion);

public sealed record LogisticsHubAccessPointUpsertRequest(
    string AccessPointKind,
    string NameAr,
    string NameEn,
    decimal Latitude,
    decimal Longitude,
    bool IsPrimary,
    string? TruckAccessNotes = null,
    int SortOrder = 0,
    string? VerificationStatus = null,
    string? VerificationNotes = null,
    string? RowVersion = null);

public sealed record VerifyGeographyEntityRequest(
    string VerificationStatus,
    string? VerificationNotes = null,
    string? RowVersion = null);

/// <summary>Aggregated custom location suggestion awaiting supervisor review in AdminWeb.</summary>
public sealed record CustomLocationSuggestionDto(
    Guid SuggestionId,
    Guid CountryId,
    Guid ParentRegionId,
    Guid? ParentCityId,
    string TargetLevel,
    string EnteredName,
    string CoordBucket,
    decimal? SampleLatitude,
    decimal? SampleLongitude,
    int OccurrenceCount,
    string Status,
    string? ResolutionReason,
    Guid? ResolvedCityId,
    Guid? ResolvedDistrictId,
    Guid? ResolvedHubId,
    bool HasMixedCoordAvailability,
    DateTimeOffset LastSeenAtUtc,
    DateTimeOffset CreatedAtUtc,
    string RowVersion,
    string? PendingParentCityName = null,
    string? SampleLandmark = null);

/// <summary>Catalog and spatial readiness breakdown per country (Administration domain only).</summary>
public sealed record CountryCoverageSummaryDto(
    Guid CountryId,
    string IsoAlpha2,
    string NameAr,
    string NameEn,
    string BoundaryQuality,
    string VerificationStatus,
    int RegionsLevel1Count,
    int RegionsLevel2Count,
    int RegionsWithBoundaryCount,
    int VerifiedCitiesCount,
    int VerifiedDistrictsCount,
    int VerifiedHubsCount,
    int NeedsReviewTotalCount,
    int PendingSuggestionsCount);

public sealed record GeoImportBatchSummaryDto(
    Guid BatchId,
    string SourceName,
    string SourceVersion,
    string LicenseCode,
    string AttributionText,
    string? ScopeNotes,
    int RecordsAffectedCount,
    DateTimeOffset ImportedAtUtc);

public sealed record GeographyCoverageSummaryDto(
    IReadOnlyList<CountryCoverageSummaryDto> Countries,
    IReadOnlyList<GeoImportBatchSummaryDto> RecentBatches);

public sealed record CountryUpsertRequest(
    string IsoAlpha2,
    string IsoAlpha3,
    string DialCode,
    string NameAr,
    string NameEn,
    int SortOrder,
    string? RowVersion = null,
    string? PrimaryRegionLabelAr = null,
    string? PrimaryRegionLabelEn = null,
    string? SecondaryRegionLabelAr = null,
    string? SecondaryRegionLabelEn = null,
    string? DataSource = null,
    string? VerificationStatus = null,
    string? VerificationNotes = null);

public sealed record RegionUpsertRequest(
    Guid CountryId,
    string NameAr,
    string NameEn,
    int SortOrder,
    string? RowVersion = null,
    Guid? ParentRegionId = null,
    string? DataSource = null,
    string? VerificationStatus = null,
    string? VerificationNotes = null);

public sealed record CityUpsertRequest(
    Guid RegionId,
    string NameAr,
    string NameEn,
    decimal CenterLatitude,
    decimal CenterLongitude,
    decimal GeofenceRadiusKm,
    int SortOrder,
    string? RowVersion = null,
    string? SettlementKind = null,
    string? DataSource = null,
    string? VerificationStatus = null,
    string? VerificationNotes = null,
    string? TimeZoneId = null);

public sealed record DistrictUpsertRequest(
    Guid CityId,
    string NameAr,
    string NameEn,
    decimal? CenterLatitude,
    decimal? CenterLongitude,
    decimal? GeofenceRadiusKm,
    int SortOrder,
    string? RowVersion = null,
    string? LocalUnitKind = null,
    string? DataSource = null,
    string? VerificationStatus = null,
    string? VerificationNotes = null);

public sealed record LogisticsHubUpsertRequest(
    Guid RegionId,
    Guid? CityId,
    string HubKind,
    string NameAr,
    string NameEn,
    decimal CenterLatitude,
    decimal CenterLongitude,
    decimal GeofenceRadiusKm,
    int SortOrder,
    string? RowVersion = null,
    string? DataSource = null,
    string? VerificationStatus = null,
    string? VerificationNotes = null,
    string? TimeZoneId = null);

public sealed record SpatialValidatePreviewRequest(
    Guid CountryId,
    Guid RegionId,
    decimal Latitude,
    decimal Longitude,
    string TargetEntityKind = "City");

public sealed record SpatialValidatePreviewResponse(
    bool IsHardBlocked,
    bool HasWarning,
    string? WarningMessage,
    string RecommendedVerificationStatus,
    Guid? MatchedCountryId,
    string? MatchedCountryIso2,
    string? MatchedCountryNameAr,
    Guid? MatchedRegionId,
    string? MatchedRegionNameAr,
    Guid? MatchedSubRegionId,
    string? MatchedSubRegionNameAr,
    double? DistanceToAssignedBoundaryMeters);

public sealed record BoundaryImportRequest(
    string TargetLevel,
    Guid TargetId,
    string GeoJsonGeometry,
    string BoundaryQuality,
    string SourceName,
    string SourceVersion,
    string LicenseCode,
    string AttributionText,
    string? ScopeNotes = null);

/// <summary>Simplified server boundary polygon GeoJSON for AdminWeb map overlay rendering (excluded from mobile sync).</summary>
public sealed record BoundaryPreviewGeoJsonDto(
    Guid TargetId,
    string TargetLevel,
    string? GeoJsonGeometry);

public sealed record PromoteCustomSuggestionRequest(
    string TargetLevel,
    Guid RegionId,
    Guid? CityId,
    string? HubKind,
    string? SettlementKind,
    string? LocalUnitKind,
    string NameAr,
    string NameEn,
    decimal? CenterLatitude,
    decimal? CenterLongitude,
    decimal? GeofenceRadiusKm,
    string? ResolutionReason,
    string? RowVersion = null);

public sealed record MergeCustomSuggestionRequest(
    string TargetLevel,
    Guid TargetEntityId,
    string ResolutionReason,
    string? RowVersion = null);

public sealed record ArchiveCustomSuggestionRequest(
    string ResolutionReason,
    string? RowVersion = null);

public sealed record ReopenCustomSuggestionRequest(
    string? RowVersion = null);

public sealed record ToggleGeographyActiveRequest(
    bool IsActive,
    string? RowVersion = null);

public sealed record ReorderGeographyRequest(
    IReadOnlyList<Guid> OrderedIds);

/// <summary>Delta catalog synchronization response consumed by ShipperApp and DriverApp local SQLite caches (excludes boundary_geom).</summary>
public sealed record GeographySyncResponseDto(
    bool UpToDate,
    GeographyVersionsDto Versions,
    IReadOnlyList<SyncCountryItemDto>? Countries,
    IReadOnlyList<SyncRegionItemDto>? Regions,
    IReadOnlyList<SyncCityItemDto>? Cities,
    IReadOnlyList<SyncDistrictItemDto>? Districts,
    IReadOnlyList<SyncLogisticsHubItemDto>? LogisticsHubs = null,
    IReadOnlyList<SyncLogisticsHubAccessPointItemDto>? LogisticsHubAccessPoints = null);

public sealed record SyncLogisticsHubAccessPointItemDto(
    Guid AccessPointId,
    Guid HubId,
    string AccessPointKind,
    string NameAr,
    string NameEn,
    decimal Latitude,
    decimal Longitude,
    bool IsPrimary,
    int SortOrder);

public sealed record SyncCountryItemDto(
    Guid CountryId,
    string IsoAlpha2,
    string IsoAlpha3,
    string DialCode,
    string NameAr,
    string NameEn,
    int SortOrder,
    string PrimaryRegionLabelAr = "المنطقة الإدارية",
    string PrimaryRegionLabelEn = "Administrative Region",
    string? SecondaryRegionLabelAr = null,
    string? SecondaryRegionLabelEn = null);

public sealed record SyncRegionItemDto(
    Guid RegionId,
    Guid CountryId,
    string NameAr,
    string NameEn,
    string NormalizedSearchText,
    int SortOrder,
    Guid? ParentRegionId = null,
    short AdminLevel = 1);

public sealed record SyncCityItemDto(
    Guid CityId,
    Guid RegionId,
    string NameAr,
    string NameEn,
    string NormalizedSearchText,
    decimal CenterLatitude,
    decimal CenterLongitude,
    decimal GeofenceRadiusKm,
    bool IsOtherOption,
    int SortOrder,
    string SettlementKind = "City",
    string? TimeZoneId = null);

public sealed record SyncDistrictItemDto(
    Guid DistrictId,
    Guid CityId,
    string NameAr,
    string NameEn,
    string NormalizedSearchText,
    decimal? CenterLatitude,
    decimal? CenterLongitude,
    decimal? GeofenceRadiusKm,
    bool IsOtherOption,
    int SortOrder,
    string LocalUnitKind = "Neighborhood");

public sealed record SyncLogisticsHubItemDto(
    Guid HubId,
    Guid RegionId,
    Guid? CityId,
    string HubKind,
    string NameAr,
    string NameEn,
    string NormalizedSearchText,
    decimal CenterLatitude,
    decimal CenterLongitude,
    decimal GeofenceRadiusKm,
    int SortOrder,
    string? TimeZoneId = null);
