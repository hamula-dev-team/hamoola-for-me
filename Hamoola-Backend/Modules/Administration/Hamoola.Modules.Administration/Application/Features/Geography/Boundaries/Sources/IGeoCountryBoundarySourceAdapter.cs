using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Domain.Geography;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;

/// <summary>Fetches a registered provider's national boundary without requiring a country-specific coverage rule.</summary>
internal interface IGeoCountryBoundarySourceAdapter
{
    string AdapterKey { get; }

    Task<Result<GeoSourceFetchResult>> FetchCountryBoundaryAsync(
        GeoSource source,
        string countryIso2,
        string countryIso3,
        CancellationToken ct);
}
