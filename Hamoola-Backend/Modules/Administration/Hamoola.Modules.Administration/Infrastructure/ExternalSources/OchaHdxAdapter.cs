using System.Globalization;
using System.Text.Json;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;
using Hamoola.Modules.Administration.Domain.Geography;

namespace Hamoola.Modules.Administration.Infrastructure.ExternalSources;

/// <summary>Adapter for UN OCHA / HDX CKAN datasets (matches GeoJSON assets by level pattern instead of fragile hard-coded IDs).</summary>
internal sealed class OchaHdxAdapter(IHttpClientFactory httpClientFactory) : IGeoSourceAdapter
{
    public const string Key = "OCHA_HDX_CKAN";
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
            var ckanUrl = $"https://data.humdata.org/api/3/action/package_show?id={Uri.EscapeDataString(rule.DatasetRef)}";
            using var metaResp = await client.GetAsync(ckanUrl, ct);
            if (!metaResp.IsSuccessStatusCode)
            {
                return Failure("Administration.Geography.Sources.ExternalFetchFailed");
            }

            await using var metaStream = await metaResp.Content.ReadAsStreamAsync(ct);
            using var metaDoc = await JsonDocument.ParseAsync(metaStream, cancellationToken: ct);
            if (!metaDoc.RootElement.TryGetProperty("result", out var resultEl))
            {
                return Failure("Administration.Geography.Sources.ExternalPayloadInvalid");
            }

            var pkgModified = ParseDateTimeOffset(resultEl, "metadata_modified");
            var geomDate = ParseGeometryDate(resultEl);
            var levelToken = rule.ExternalLevelCode.ToLowerInvariant();

            if (!resultEl.TryGetProperty("resources", out var resources) || resources.ValueKind != JsonValueKind.Array)
            {
                return Failure("Administration.Geography.Sources.ExternalResourceMissing");
            }

            var selected = SelectResource(resources, levelToken);
            if (selected is null)
            {
                return Failure("Administration.Geography.Sources.ExternalResourceMissing");
            }

            var downloadUrl = selected.Value.Url;
            var resModified = selected.Value.LastModified;
            if (!geomDate.HasValue && resModified.HasValue)
            {
                geomDate = DateOnly.FromDateTime(resModified.Value.UtcDateTime);
            }

            var rawBytes = await client.GetByteArrayAsync(downloadUrl, ct);
            var (features, sha256) = GeoJsonFeatureExtractor.Extract(rawBytes, rule.ExternalLevelCode, countryIso3);
            if (features.Count == 0)
            {
                return Failure("Administration.Geography.Sources.ExternalPayloadInvalid");
            }

            var versionStamp = $"{rule.DatasetRef} ({(pkgModified ?? DateTimeOffset.UtcNow):yyyy-MM-dd})";
            return Result<GeoSourceFetchResult>.Success(new GeoSourceFetchResult(
                versionStamp,
                pkgModified,
                geomDate,
                sha256,
                downloadUrl,
                features));
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException or InvalidDataException)
        {
            return Failure("Administration.Geography.Sources.ExternalFetchFailed");
        }
    }

    private static (string Url, DateTimeOffset? LastModified)? SelectResource(JsonElement resources, string levelToken)
    {
        var candidates = new List<(int Score, string Url, DateTimeOffset? LastModified)>();
        foreach (var r in resources.EnumerateArray())
        {
            var url = r.TryGetProperty("url", out var u) ? u.GetString() : null;
            var name = r.TryGetProperty("name", out var n) ? n.GetString() : string.Empty;
            var fmt = r.TryGetProperty("format", out var f) ? f.GetString() : string.Empty;
            if (string.IsNullOrWhiteSpace(url)) continue;

            var combined = $"{name} {url}".ToLowerInvariant();
            if (!combined.Contains("geojson", StringComparison.Ordinal) && !string.Equals(fmt, "GeoJSON", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var score = 0;
            if (combined.Contains(levelToken, StringComparison.Ordinal)) score += 10;
            if (combined.EndsWith(".geojson.zip", StringComparison.Ordinal)) score += 3;
            else if (combined.EndsWith(".geojson", StringComparison.Ordinal)) score += 2;
            if (combined.Contains("adm", StringComparison.Ordinal)) score += 1;

            var mod = ParseDateTimeOffset(r, "last_modified");
            candidates.Add((score, url, mod));
        }

        return candidates.OrderByDescending(c => c.Score).Select(c => ((string Url, DateTimeOffset? LastModified)?)(c.Url, c.LastModified)).FirstOrDefault();
    }

    private static DateTimeOffset? ParseDateTimeOffset(JsonElement el, string prop)
        => el.TryGetProperty(prop, out var p)
            && p.ValueKind == JsonValueKind.String
            && DateTimeOffset.TryParse(p.GetString(), CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var dto)
            ? dto
            : null;

    private static DateOnly? ParseGeometryDate(JsonElement resultEl)
    {
        if (!resultEl.TryGetProperty("dataset_date", out var d) || d.ValueKind != JsonValueKind.String) return null;
        var raw = d.GetString();
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var clean = raw.Trim().TrimStart('[').TrimEnd(']');
        var part = clean.Split("TO", StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries).LastOrDefault();
        return DateTimeOffset.TryParse(part, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var dto)
            ? DateOnly.FromDateTime(dto.UtcDateTime)
            : null;
    }

    private static Result<GeoSourceFetchResult> Failure(string code)
        => Result<GeoSourceFetchResult>.Failure(new DomainError(code, ErrorKind.Conflict));
}
