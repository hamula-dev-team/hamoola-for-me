using System.Globalization;
using System.Text.Json;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;
using Hamoola.Modules.Administration.Domain.Geography;

namespace Hamoola.Modules.Administration.Infrastructure.ExternalSources;

/// <summary>Adapter for geoBoundaries v6 Open API (https://www.geoboundaries.org/api/current/gbOpen/{ISO3}/{ADM}/).</summary>
internal sealed class GeoBoundariesAdapter(IHttpClientFactory httpClientFactory) : IGeoSourceAdapter, IGeoCountryBoundarySourceAdapter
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

    public async Task<Result<GeoSourceFetchResult>> FetchCountryBoundaryAsync(
        GeoSource source,
        string countryIso2,
        string countryIso3,
        CancellationToken ct)
    {
        try
        {
            var apiPath = $"gbOpen/{countryIso3.Trim().ToUpperInvariant()}/ADM0";
            var client = httpClientFactory.CreateClient("GeoSourceClient");
            using var metadataResponse = await client.GetAsync(
                $"https://www.geoboundaries.org/api/current/{apiPath}/", ct);
            if (!metadataResponse.IsSuccessStatusCode) return Failure("Administration.Geography.Sources.ExternalFetchFailed");

            await using var metadataStream = await metadataResponse.Content.ReadAsStreamAsync(ct);
            using var metadataDocument = await JsonDocument.ParseAsync(metadataStream, cancellationToken: ct);
            var metadata = metadataDocument.RootElement;
            var responseIso3 = ReadString(metadata, "boundaryISO");
            var boundaryType = ReadString(metadata, "boundaryType");
            if ((!string.IsNullOrWhiteSpace(responseIso3)
                    && !string.Equals(responseIso3, countryIso3, StringComparison.OrdinalIgnoreCase))
                || (!string.IsNullOrWhiteSpace(boundaryType)
                    && !string.Equals(boundaryType, "ADM0", StringComparison.OrdinalIgnoreCase)))
            {
                return Failure("Administration.Geography.Sources.ExternalPayloadInvalid");
            }

            var downloadUrl = ReadString(metadata, "gjDownloadURL");
            if (!IsAllowedDownloadUrl(downloadUrl)) return Failure("Administration.Geography.Sources.ExternalResourceMissing");
            var validatedDownloadUrl = downloadUrl!;
            var packageBuildDate = ParseDateTime(metadata, "buildDate");
            var geometryYear = int.TryParse(ReadString(metadata, "boundaryYearRepresented"), CultureInfo.InvariantCulture, out var year)
                && year is >= 1900 and <= 2100 ? new DateOnly(year, 1, 1) : (DateOnly?)null;
            var version = ReadString(metadata, "boundaryID") ?? $"{apiPath} ({geometryYear?.Year.ToString(CultureInfo.InvariantCulture) ?? "v6"})";

            var rawBytes = await client.GetByteArrayAsync(validatedDownloadUrl, ct);
            var (features, sha256) = GeoJsonFeatureExtractor.Extract(rawBytes, "ADM0", countryIso3);
            var nationalGeometry = CombineNationalGeometry(features, countryIso3, ReadString(metadata, "boundaryName"));
            if (nationalGeometry is null) return Failure("Administration.Geography.Sources.ExternalPayloadInvalid");

            var license = ReadString(metadata, "boundaryLicense") ?? source.DefaultLicenseCode;
            var provider = ReadString(metadata, "boundarySource");
            var attribution = string.IsNullOrWhiteSpace(provider)
                ? source.AttributionTemplate
                : $"{source.AttributionTemplate} Data source: {provider}.";

            return Result<GeoSourceFetchResult>.Success(new GeoSourceFetchResult(
                version, packageBuildDate, geometryYear, sha256, validatedDownloadUrl, [nationalGeometry], license, attribution));
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException or InvalidDataException)
        {
            return Failure("Administration.Geography.Sources.ExternalFetchFailed");
        }
    }

    private static ExternalBoundaryFeature? CombineNationalGeometry(
        IReadOnlyList<ExternalBoundaryFeature> features, string iso3, string? countryName)
    {
        var polygons = new List<JsonElement>();
        foreach (var feature in features)
        {
            using var document = JsonDocument.Parse(feature.GeometryGeoJson);
            var geometry = document.RootElement;
            if (!geometry.TryGetProperty("coordinates", out var coordinates)) continue;
            var type = geometry.TryGetProperty("type", out var geometryType) ? geometryType.GetString() : null;
            if (string.Equals(type, "Polygon", StringComparison.OrdinalIgnoreCase)) polygons.Add(coordinates.Clone());
            else if (string.Equals(type, "MultiPolygon", StringComparison.OrdinalIgnoreCase))
                polygons.AddRange(coordinates.EnumerateArray().Select(polygon => polygon.Clone()));
        }

        if (polygons.Count == 0) return null;
        var combined = JsonSerializer.Serialize(new { type = "MultiPolygon", coordinates = polygons });
        return new ExternalBoundaryFeature(iso3.Trim().ToUpperInvariant(), null, countryName, combined);
    }

    private static string? ReadString(JsonElement element, string property)
        => element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() : null;

    private static DateTimeOffset? ParseDateTime(JsonElement element, string property)
        => DateTimeOffset.TryParse(ReadString(element, property), CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal, out var value) ? value : null;

    private static bool IsAllowedDownloadUrl(string? value)
        => Uri.TryCreate(value, UriKind.Absolute, out var uri)
            && uri.Scheme == Uri.UriSchemeHttps
            && uri.Host is "github.com" or "raw.githubusercontent.com";

    private static Result<GeoSourceFetchResult> Failure(string code)
        => Result<GeoSourceFetchResult>.Failure(new DomainError(code, ErrorKind.Conflict));
}
