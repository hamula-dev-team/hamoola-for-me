using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;

namespace Hamoola.Modules.Administration.Infrastructure.ExternalSources;

/// <summary>Extracts Polygon/MultiPolygon GeoJSON features and SHA-256 digests from raw JSON or ZIP archives.</summary>
internal static class GeoJsonFeatureExtractor
{
    public static (IReadOnlyList<ExternalBoundaryFeature> Features, string Sha256) Extract(
        byte[] rawBytes,
        string externalLevelCode,
        string fallbackIso3)
    {
        var hash = Convert.ToHexStringLower(SHA256.HashData(rawBytes));
        using var jsonDoc = OpenGeoJsonDocument(rawBytes);
        var root = jsonDoc.RootElement;
        if (!root.TryGetProperty("features", out var featuresEl) || featuresEl.ValueKind != JsonValueKind.Array)
        {
            return ([], hash);
        }

        var rank = externalLevelCode.ToUpperInvariant() switch
        {
            "ADM0" => 0,
            "ADM1" => 1,
            "ADM2" => 2,
            _ => 1,
        };

        var results = new List<ExternalBoundaryFeature>();
        foreach (var feature in featuresEl.EnumerateArray())
        {
            if (!feature.TryGetProperty("geometry", out var geom) || geom.ValueKind != JsonValueKind.Object)
            {
                continue;
            }

            var geomType = geom.TryGetProperty("type", out var typeProp) ? typeProp.GetString() : null;
            if (!string.Equals(geomType, "Polygon", StringComparison.OrdinalIgnoreCase)
                && !string.Equals(geomType, "MultiPolygon", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            feature.TryGetProperty("properties", out var props);
            var code = ExtractCode(props, rank, fallbackIso3, results.Count);
            var parentCode = ExtractParentCode(props, rank, fallbackIso3);
            var name = ExtractName(props, rank);
            results.Add(new ExternalBoundaryFeature(code, parentCode, name, geom.GetRawText()));
        }

        return (results, hash);
    }

    private static JsonDocument OpenGeoJsonDocument(byte[] rawBytes)
    {
        if (rawBytes.Length >= 2 && rawBytes[0] == (byte)'P' && rawBytes[1] == (byte)'K')
        {
            using var ms = new MemoryStream(rawBytes);
            using var zip = new ZipArchive(ms, ZipArchiveMode.Read);
            var entry = zip.Entries.FirstOrDefault(e =>
                e.FullName.EndsWith(".geojson", StringComparison.OrdinalIgnoreCase)
                || e.FullName.EndsWith(".json", StringComparison.OrdinalIgnoreCase))
                ?? throw new InvalidDataException("Zip archive contains no GeoJSON entry.");
            using var stream = entry.Open();
            return JsonDocument.Parse(stream);
        }

        return JsonDocument.Parse(rawBytes);
    }

    private static string ExtractCode(JsonElement props, int rank, string fallbackIso3, int index)
    {
        string[] keys = rank switch
        {
            0 => ["adm0_pcode", "ADM0_PCODE", "shapeISO", "shapeID", "ISO_A3"],
            1 => ["adm1_pcode", "ADM1_PCODE", "shapeISO", "shapeID"],
            2 => ["adm2_pcode", "ADM2_PCODE", "shapeISO", "shapeID"],
            _ => ["shapeID", "adm1_pcode"],
        };

        foreach (var k in keys)
        {
            if (TryGetString(props, k, out var val) && !string.IsNullOrWhiteSpace(val))
            {
                return val.Trim();
            }
        }

        return $"{fallbackIso3}-L{rank}-{index + 1:D3}";
    }

    private static string? ExtractParentCode(JsonElement props, int rank, string fallbackIso3)
    {
        if (rank == 0) return null;
        string[] keys = rank == 1 ? ["adm0_pcode", "ADM0_PCODE"] : ["adm1_pcode", "ADM1_PCODE"];
        foreach (var k in keys)
        {
            if (TryGetString(props, k, out var val) && !string.IsNullOrWhiteSpace(val))
            {
                return val.Trim();
            }
        }

        return rank == 1 ? fallbackIso3 : null;
    }

    private static string? ExtractName(JsonElement props, int rank)
    {
        string[] keys = rank switch
        {
            0 => ["adm0_ar", "adm0_en", "shapeName", "name:ar", "name"],
            1 => ["adm1_ar", "adm1_en", "ADM1_AR", "ADM1_EN", "shapeName", "name:ar", "name"],
            2 => ["adm2_ar", "adm2_en", "ADM2_AR", "ADM2_EN", "shapeName", "name:ar", "name"],
            _ => ["shapeName", "name"],
        };

        foreach (var k in keys)
        {
            if (TryGetString(props, k, out var val) && !string.IsNullOrWhiteSpace(val))
            {
                return val.Trim();
            }
        }

        return null;
    }

    private static bool TryGetString(JsonElement obj, string propName, out string? value)
    {
        value = null;
        if (obj.ValueKind != JsonValueKind.Object) return false;
        foreach (var prop in obj.EnumerateObject())
        {
            if (string.Equals(prop.Name, propName, StringComparison.OrdinalIgnoreCase)
                && prop.Value.ValueKind == JsonValueKind.String)
            {
                value = prop.Value.GetString();
                return true;
            }
        }

        return false;
    }
}
