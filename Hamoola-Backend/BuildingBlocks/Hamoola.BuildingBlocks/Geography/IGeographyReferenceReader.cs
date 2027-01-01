namespace Hamoola.BuildingBlocks.Geography;

/// <summary>
/// Narrow read-only Geography &amp; Catalog reference contract in <c>BuildingBlocks</c> consumed by
/// <c>TransportRequests</c> and <c>Marketplace</c> without cross-schema table coupling.
/// </summary>
public interface IGeographyReferenceReader
{
    Task<GeoRegionSummary?> GetVerifiedRegionAsync(Guid regionId, CancellationToken ct = default);
    Task<GeoCitySummary?> GetVerifiedCityAsync(Guid cityId, CancellationToken ct = default);
    Task<GeoDistrictSummary?> GetVerifiedDistrictAsync(Guid districtId, CancellationToken ct = default);
    Task<GeoLogisticsHubSummary?> GetVerifiedLogisticsHubAsync(Guid hubId, CancellationToken ct = default);
    Task<GeoLogisticsHubAccessPointSummary?> GetVerifiedLogisticsHubAccessPointAsync(Guid accessPointId, CancellationToken ct = default);
    Task<IReadOnlyList<Guid>> ExpandRegionHierarchyIdsAsync(Guid regionId, CancellationToken ct = default);
    Task<bool> IsActiveCurrencyAsync(string currencyCode, CancellationToken ct = default);
    Task<bool> IsActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default);
    Task<CatalogCargoCategorySummary?> GetActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default);
    Task<CatalogCargoItemTypeSummary?> GetActiveCargoItemTypeAsync(Guid itemTypeId, CancellationToken ct = default);
    Task<bool> IsActiveCargoItemTypeForCategoryAsync(Guid itemTypeId, Guid categoryId, bool commercialEligible, CancellationToken ct = default);
    Task<bool> IsCargoCategoryEligibleAsync(Guid categoryId, bool commercialEligible, CancellationToken ct = default);
    Task<bool> IsActiveTruckSpecAsync(Guid truckTypeId, Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default);
    Task<bool> DoesTruckSpecRequireTemperatureAsync(Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default);
    Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetActiveHandlingRequirementsAsync(
        IReadOnlyCollection<Guid> requirementIds,
        CancellationToken ct = default);
    Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetMandatoryHandlingRequirementsForSpecAsync(
        Guid? bodyTypeId,
        Guid? trailerTypeId,
        CancellationToken ct = default);
    Task<bool> IsActiveVehiclePresetAsync(Guid presetId, CancellationToken ct = default);
    Task<bool> IsActiveWeightUnitAsync(Guid unitId, CancellationToken ct = default);
    Task<CatalogPackagingUnitSummary?> GetActivePackagingUnitAsync(Guid packagingUnitId, CancellationToken ct = default);
    Task<CatalogDocumentTypeSummary?> GetActiveDocumentTypeAsync(Guid documentTypeId, CancellationToken ct = default);
    Task<CatalogDocumentTypeSummary?> GetDocumentTypeByIdAsync(Guid documentTypeId, CancellationToken ct = default) =>
        GetActiveDocumentTypeAsync(documentTypeId, ct);
    Task<IReadOnlyList<CatalogDocumentRequirementRuleSummary>> GetActiveDocumentRequirementRulesAsync(CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<CatalogDocumentRequirementRuleSummary>>([]);
    Task<CatalogSearchMatchIds> FindCatalogIdsBySearchTermAsync(string searchTerm, CancellationToken ct = default) =>
        Task.FromResult(CatalogSearchMatchIds.Empty);
}

public sealed record CatalogSearchMatchIds(
    IReadOnlyList<Guid> RegionIds,
    IReadOnlyList<Guid> CityIds,
    IReadOnlyList<Guid> LogisticsHubIds,
    IReadOnlyList<Guid> CargoCategoryIds,
    IReadOnlyList<Guid> CargoItemTypeIds)
{
    public static readonly CatalogSearchMatchIds Empty = new([], [], [], [], []);
    public bool HasAny =>
        RegionIds.Count > 0 || CityIds.Count > 0 || LogisticsHubIds.Count > 0
        || CargoCategoryIds.Count > 0 || CargoItemTypeIds.Count > 0;
}

public sealed record GeoRegionSummary(
    Guid RegionId,
    Guid CountryId,
    string CountryIsoAlpha2,
    string CountryNameAr,
    string CountryNameEn,
    Guid? ParentRegionId,
    short AdminLevel,
    string NameAr,
    string NameEn,
    string? ParentNameAr,
    string? ParentNameEn);

public sealed record GeoCitySummary(
    Guid CityId,
    Guid RegionId,
    string SettlementKind,
    string NameAr,
    string NameEn,
    decimal CenterLatitude,
    decimal CenterLongitude,
    bool IsOtherOption);

public sealed record GeoDistrictSummary(
    Guid DistrictId,
    Guid CityId,
    string LocalUnitKind,
    string NameAr,
    string NameEn,
    decimal? CenterLatitude,
    decimal? CenterLongitude,
    bool IsOtherOption);

public sealed record GeoLogisticsHubSummary(
    Guid HubId,
    Guid RegionId,
    Guid? CityId,
    string HubKind,
    string NameAr,
    string NameEn,
    decimal CenterLatitude,
    decimal CenterLongitude);

public sealed record GeoLogisticsHubAccessPointSummary(
    Guid AccessPointId,
    Guid HubId,
    string AccessPointKind,
    string NameAr,
    string NameEn,
    decimal Latitude,
    decimal Longitude,
    bool IsPrimary);

public sealed record CatalogPackagingUnitSummary(
    Guid PackagingUnitId,
    string Code,
    bool RequiresCustomDescription,
    bool VisibleToIndividualShipper);

public sealed record CatalogCargoCategorySummary(
    Guid CargoCategoryId,
    string Code,
    bool IsPhotoRequired,
    bool RequiresCustomDescription,
    bool VisibleToIndividualShipper = true,
    bool VisibleToCommercialShipper = true,
    bool VisibleToTransportPartner = true,
    bool IsRestrictedOrHazardous = false);

public sealed record CatalogCargoItemTypeSummary(
    Guid CargoItemTypeId,
    Guid CargoCategoryId,
    string Code,
    string NameAr,
    string NameEn,
    string? HsCodePrefix,
    bool VisibleToIndividualShipper,
    bool VisibleToCommercialShipper,
    bool IsRestrictedOrHazardous,
    bool RequiresSpecialHandlingNotice);

public sealed record CatalogDocumentTypeSummary(
    Guid DocumentTypeId,
    string Code,
    bool RequiresCustomDescription,
    bool VisibleToIndividualShipper,
    bool IsActive = true);

public sealed record CatalogDocumentRequirementRuleSummary(
    Guid RuleId,
    Guid DocumentTypeId,
    string DocumentTypeCode,
    string TriggerKind,
    Guid? TriggerRefId,
    string RequirementStage,
    bool VisibleToIndividualShipper = true,
    string? DocumentTypeNameAr = null,
    string? DocumentTypeNameEn = null,
    string? NotesAr = null,
    string? NotesEn = null,
    bool RequiresCustomDescription = false);

public sealed record CatalogHandlingRequirementSummary(
    Guid RequirementId,
    string Code,
    string NameAr,
    string NameEn,
    bool AppliesToAllVehicles,
    bool RequiresCustomDescription,
    bool VisibleToIndividualShipper,
    IReadOnlyList<Guid> CompatibleBodyTypeIds,
    IReadOnlyList<Guid> CompatibleTrailerTypeIds,
    IReadOnlyList<Guid> MandatoryBodyTypeIds,
    IReadOnlyList<Guid> MandatoryTrailerTypeIds);
