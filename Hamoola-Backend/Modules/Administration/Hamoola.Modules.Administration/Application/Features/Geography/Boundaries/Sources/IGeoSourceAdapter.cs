using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Domain.Geography;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;

/// <summary>Single normalized boundary polygon feature extracted from an external geographic provider.</summary>
public sealed record ExternalBoundaryFeature(
    string ExternalCode,
    string? ExternalParentCode,
    string? ExternalName,
    string GeometryGeoJson);

/// <summary>Normalized provider download result including separate package modification vs. source geometry dates.</summary>
public sealed record GeoSourceFetchResult(
    string SourceVersion,
    DateTimeOffset? PackageModifiedAtUtc,
    DateOnly? GeometryAsOfDate,
    string PayloadSha256,
    string DatasetUrlUsed,
    IReadOnlyList<ExternalBoundaryFeature> Features,
    string? LicenseCode = null,
    string? AttributionText = null);

/// <summary>Adapter contract for server-side fetching of external geographic boundaries into isolated draft storage.</summary>
internal interface IGeoSourceAdapter
{
    string AdapterKey { get; }

    Task<Result<GeoSourceFetchResult>> FetchAsync(
        GeoSource source,
        GeoSourceCoverageRule rule,
        string countryIso2,
        string countryIso3,
        CancellationToken ct);
}
