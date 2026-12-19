using System.Globalization;
using System.Text.Json;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;
using Hamoola.Modules.Administration.Domain.Geography;

namespace Hamoola.Modules.Administration.Infrastructure.ExternalSources;

/// <summary>Adapter for geoBoundaries v6 Open API (https://www.geoboundaries.org/api/current/gbOpen/{ISO3}/{ADM}/).</summary>
internal sealed class GeoBoundariesAdapter(IHttpClientFactory httpClientFactory) : IGeoSourceAdapter
{
    public const string Key = "GEOBOUNDARIES_V6";
    public string AdapterKey => Key;

    public async Task<Result<GeoSourceFetchResult>> FetchAsync(
        GeoSource source,
        GeoSourceCoverageRule rule,
        string countryIso2,
        string countryIso3,
        CancellationToken ct)
    {
        try
        {
            var client = httpClientFactory.CreateClient("GeoSourceClient");
            var apiPath = rule.DatasetRef.Trim('/');
            var metaUrl = $"https://www.geoboundaries.org/api/current/{apiPath}/";
            using var metaResp = await client.GetAsync(metaUrl, ct);
            if (!metaResp.IsSuccessStatusCode)
            {
                return Failure("Administration.Geography.Sources.ExternalFetchFailed");
            }

            await using var metaStream = await metaResp.Content.ReadAsStreamAsync(ct);
            using var doc = await JsonDocument.ParseAsync(metaStream, cancellationToken: ct);
            var root = doc.RootElement;

            var gjUrl = root.TryGetProperty("gjDownloadURL", out var g) ? g.GetString() : null;
            if (string.IsNullOrWhiteSpace(gjUrl))
            {
                return Failure("Administration.Geography.Sources.ExternalResourceMissing");
            }

            var boundaryYear = root.TryGetProperty("boundaryYearRepresented", out var yr) ? yr.ToString() : null;
            DateOnly? geomDate = int.TryParse(boundaryYear, CultureInfo.InvariantCulture, out var parsedYear)
                && parsedYear is >= 1900 and <= 2100
                ? new DateOnly(parsedYear, 1, 1)
                : null;

            DateTimeOffset? buildDate = root.TryGetProperty("buildDate", out var bd)
                && DateTimeOffset.TryParse(bd.GetString(), CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var parsedBuild)
                ? parsedBuild
                : null;

            var version = root.TryGetProperty("boundaryID", out var bid) && !string.IsNullOrWhiteSpace(bid.GetString())
                ? bid.GetString()!
                : $"{rule.DatasetRef} ({boundaryYear ?? "v6"})";

            var rawBytes = await client.GetByteArrayAsync(gjUrl, ct);
            var (features, sha256) = GeoJsonFeatureExtractor.Extract(rawBytes, rule.ExternalLevelCode, countryIso3);
            if (features.Count == 0)
            {
                return Failure("Administration.Geography.Sources.ExternalPayloadInvalid");
            }

            return Result<GeoSourceFetchResult>.Success(new GeoSourceFetchResult(
                version,
                buildDate,
                geomDate,
                sha256,
                gjUrl,
                features));
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException or InvalidDataException)
        {
            return Failure("Administration.Geography.Sources.ExternalFetchFailed");
        }
    }

    private static Result<GeoSourceFetchResult> Failure(string code)
        => Result<GeoSourceFetchResult>.Failure(new DomainError(code, ErrorKind.Conflict));
}
