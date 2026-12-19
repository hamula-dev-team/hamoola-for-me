using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;
using Hamoola.Modules.Administration.Domain.Geography;

namespace Hamoola.Modules.Administration.Infrastructure.ExternalSources;

/// <summary>
/// Read-only Nominatim/OSM exploration adapter strictly limited to Comparison drafts (ODbL Policy A blocks live promotion).
/// </summary>
internal sealed class OsmReadOnlyCompareAdapter(IHttpClientFactory httpClientFactory) : IGeoSourceAdapter
{
    public const string Key = "OSM_OVERPASS_COMPARE";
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
            var url = $"https://nominatim.openstreetmap.org/search?country={Uri.EscapeDataString(countryIso2)}&polygon_geojson=1&format=jsonv2&limit=1";
            using var req = new HttpRequestMessage(HttpMethod.Get, url);
            req.Headers.UserAgent.ParseAdd("Hamoola-Admin-GeoCompare/1.0");

            using var resp = await client.SendAsync(req, ct);
            if (!resp.IsSuccessStatusCode)
            {
                return Result<GeoSourceFetchResult>.Failure(
                    new DomainError("Administration.Geography.Sources.ExternalFetchFailed", ErrorKind.Conflict));
            }

            var rawBytes = await resp.Content.ReadAsByteArrayAsync(ct);
            using var doc = JsonDocument.Parse(rawBytes);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Array || root.GetArrayLength() == 0)
            {
                return Result<GeoSourceFetchResult>.Failure(
                    new DomainError("Administration.Geography.Sources.ExternalPayloadInvalid", ErrorKind.Conflict));
            }

            var first = root[0];
            if (!first.TryGetProperty("geojson", out var gj) || gj.ValueKind != JsonValueKind.Object)
            {
                return Result<GeoSourceFetchResult>.Failure(
                    new DomainError("Administration.Geography.Sources.ExternalPayloadInvalid", ErrorKind.Conflict));
            }

            var name = first.TryGetProperty("display_name", out var dn) ? dn.GetString() : countryIso3;
            var feature = new ExternalBoundaryFeature(countryIso2, null, name, gj.GetRawText());
            var sha = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(gj.GetRawText())));

            return Result<GeoSourceFetchResult>.Success(new GeoSourceFetchResult(
                $"OSM Nominatim ({DateTimeOffset.UtcNow:yyyy-MM-dd})",
                DateTimeOffset.UtcNow,
                DateOnly.FromDateTime(DateTime.UtcNow),
                sha,
                url,
                [feature]));
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            return Result<GeoSourceFetchResult>.Failure(
                new DomainError("Administration.Geography.Sources.ExternalFetchFailed", ErrorKind.Conflict));
        }
    }
}
