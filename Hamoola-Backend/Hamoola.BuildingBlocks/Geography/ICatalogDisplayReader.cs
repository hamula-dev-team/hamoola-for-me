namespace Hamoola.BuildingBlocks.Geography;

/// <summary>
/// Batch display-label reader for Administration catalogs consumed by Admin operations projections.
/// </summary>
public interface ICatalogDisplayReader
{
    Task<CatalogDisplayLabelsDto> GetDisplayLabelsAsync(
        CatalogDisplayLookupRequest request,
        CancellationToken ct = default);
}

public sealed record CatalogDisplayLookupRequest(
    IReadOnlyCollection<Guid> RegionIds,
    IReadOnlyCollection<Guid> CityIds,
    IReadOnlyCollection<Guid> LogisticsHubIds,
    IReadOnlyCollection<Guid> CargoCategoryIds,
    IReadOnlyCollection<Guid> TruckTypeIds,
    IReadOnlyCollection<Guid> BodyTypeIds,
    IReadOnlyCollection<Guid> TrailerTypeIds,
    IReadOnlyCollection<Guid> DocumentTypeIds);

public sealed record CatalogDisplayLabelsDto(
    IReadOnlyDictionary<Guid, string> RegionsAr,
    IReadOnlyDictionary<Guid, string> CitiesAr,
    IReadOnlyDictionary<Guid, string> LogisticsHubsAr,
    IReadOnlyDictionary<Guid, string> CargoCategoriesAr,
    IReadOnlyDictionary<Guid, string> TruckTypesAr,
    IReadOnlyDictionary<Guid, string> BodyTypesAr,
    IReadOnlyDictionary<Guid, string> TrailerTypesAr,
    IReadOnlyDictionary<Guid, string> DocumentTypesAr);
