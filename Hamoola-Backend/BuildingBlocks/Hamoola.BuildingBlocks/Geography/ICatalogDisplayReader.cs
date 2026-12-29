namespace Hamoola.BuildingBlocks.Geography;

/// <summary>
/// Batch display-label reader for Administration catalogs consumed by Admin operations projections.
/// </summary>
public interface ICatalogDisplayReader
{
    Task<CatalogDisplayLabelsDto> GetDisplayLabelsAsync(
        CatalogDisplayLookupRequest request,
        CancellationToken ct = default);

    /// <summary>Resolves active catalog labels and verified geographic labels for public marketplace display.</summary>
    Task<PublicCatalogLabels> GetPublicLabelsAsync(
        CatalogDisplayLookupRequest request,
        CancellationToken ct = default);
}

/// <summary>A bilingual name supplied by the authoritative catalog.</summary>
public sealed record CatalogDisplayName(string Ar, string En);

/// <summary>Labels eligible for public display. Missing entries must never fall back to user-entered text.</summary>
public sealed record PublicCatalogLabels(
    IReadOnlyDictionary<Guid, CatalogDisplayName> Regions,
    IReadOnlyDictionary<Guid, CatalogDisplayName> Cities,
    IReadOnlyDictionary<Guid, CatalogDisplayName> LogisticsHubs,
    IReadOnlyDictionary<Guid, CatalogDisplayName> CargoCategories,
    IReadOnlyDictionary<Guid, CatalogDisplayName> TruckTypes,
    IReadOnlyDictionary<Guid, CatalogDisplayName>? LogisticsHubAccessPoints = null,
    IReadOnlyDictionary<Guid, CatalogDisplayName>? BodyTypes = null,
    IReadOnlyDictionary<Guid, CatalogDisplayName>? TrailerTypes = null,
    IReadOnlyDictionary<Guid, CatalogDisplayName>? HandlingRequirements = null,
    IReadOnlyDictionary<Guid, CatalogDisplayName>? CargoItemTypes = null,
    IReadOnlySet<Guid>? RestrictedOrHazardousCargoCategoryIds = null,
    IReadOnlySet<Guid>? RestrictedOrHazardousCargoItemTypeIds = null);

public sealed record CatalogDisplayLookupRequest(
    IReadOnlyCollection<Guid> RegionIds,
    IReadOnlyCollection<Guid> CityIds,
    IReadOnlyCollection<Guid> LogisticsHubIds,
    IReadOnlyCollection<Guid> CargoCategoryIds,
    IReadOnlyCollection<Guid> TruckTypeIds,
    IReadOnlyCollection<Guid> BodyTypeIds,
    IReadOnlyCollection<Guid> TrailerTypeIds,
    IReadOnlyCollection<Guid> DocumentTypeIds,
    IReadOnlyCollection<Guid>? LogisticsHubAccessPointIds = null,
    IReadOnlyCollection<Guid>? HandlingRequirementIds = null,
    IReadOnlyCollection<Guid>? CargoItemTypeIds = null,
    IReadOnlyCollection<Guid>? PackagingUnitIds = null,
    IReadOnlyCollection<Guid>? DistrictIds = null);

public sealed record CatalogDisplayLabelsDto(
    IReadOnlyDictionary<Guid, string> RegionsAr,
    IReadOnlyDictionary<Guid, string> CitiesAr,
    IReadOnlyDictionary<Guid, string> LogisticsHubsAr,
    IReadOnlyDictionary<Guid, string> CargoCategoriesAr,
    IReadOnlyDictionary<Guid, string> TruckTypesAr,
    IReadOnlyDictionary<Guid, string> BodyTypesAr,
    IReadOnlyDictionary<Guid, string> TrailerTypesAr,
    IReadOnlyDictionary<Guid, string> DocumentTypesAr,
    IReadOnlyDictionary<Guid, string>? HandlingRequirementsAr = null,
    IReadOnlyDictionary<Guid, string>? CargoItemTypesAr = null,
    IReadOnlyDictionary<Guid, string>? PackagingUnitsAr = null,
    IReadOnlyDictionary<Guid, string>? DistrictsAr = null);
