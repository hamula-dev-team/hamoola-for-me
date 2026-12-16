using System.Collections.Concurrent;
using System.Globalization;
using System.Reflection;
using System.Text.Json;

namespace Hamoola.BuildingBlocks.Localization;

/// <summary>
/// Thread-safe JSON localization catalog loading embedded <c>*.ar.json</c> and <c>*.en.json</c> resources.
/// </summary>
internal sealed class JsonLocalizationCatalog : ILocalizationCatalog
{
    private readonly IReadOnlyDictionary<string, ConcurrentDictionary<string, string>> _catalogs;

    public JsonLocalizationCatalog(IEnumerable<LocalizationResourceSource> sources)
    {
        var ar = new ConcurrentDictionary<string, string>(StringComparer.Ordinal);
        var en = new ConcurrentDictionary<string, string>(StringComparer.Ordinal);

        var distinctAssemblies = sources
            .Select(s => s.Assembly)
            .Append(typeof(SharedResource).Assembly)
            .Distinct();

        foreach (var assembly in distinctAssemblies)
        {
            LoadAssemblyResources(assembly, ar, en);
        }

        _catalogs = new Dictionary<string, ConcurrentDictionary<string, string>>(StringComparer.OrdinalIgnoreCase)
        {
            ["ar"] = ar,
            ["en"] = en
        };
    }

    public string Resolve(string code, IReadOnlyDictionary<string, object?>? args = null, string? fallbackCode = null)
    {
        var culture = NormalizeCulture(CultureInfo.CurrentUICulture.TwoLetterISOLanguageName);
        return ResolveForCulture(code, culture, args, fallbackCode);
    }

    public string ResolveForCulture(string code, string culture, IReadOnlyDictionary<string, object?>? args = null, string? fallbackCode = null)
    {
        var normalizedCulture = NormalizeCulture(culture);
        var dict = _catalogs[normalizedCulture];

        if (!dict.TryGetValue(code, out var template))
        {
            if (fallbackCode is not null && dict.TryGetValue(fallbackCode, out var fallbackTemplate))
            {
                template = fallbackTemplate;
            }
            else if (_catalogs["ar"].TryGetValue(code, out var arTemplate))
            {
                template = arTemplate;
            }
            else
            {
                return code;
            }
        }

        if (args is null || args.Count == 0)
        {
            return template;
        }

        foreach (var (key, value) in args)
        {
            template = template.Replace($"{{{key}}}", Convert.ToString(value, CultureInfo.InvariantCulture) ?? string.Empty, StringComparison.Ordinal);
        }

        return template;
    }

    private static string NormalizeCulture(string? language)
        => string.Equals(language, "en", StringComparison.OrdinalIgnoreCase) ? "en" : "ar";

    private static void LoadAssemblyResources(
        Assembly assembly,
        ConcurrentDictionary<string, string> ar,
        ConcurrentDictionary<string, string> en)
    {
        foreach (var resourceName in assembly.GetManifestResourceNames())
        {
            ConcurrentDictionary<string, string>? target = null;
            if (resourceName.EndsWith(".ar.json", StringComparison.OrdinalIgnoreCase))
            {
                target = ar;
            }
            else if (resourceName.EndsWith(".en.json", StringComparison.OrdinalIgnoreCase))
            {
                target = en;
            }

            if (target is null)
            {
                continue;
            }

            using var stream = assembly.GetManifestResourceStream(resourceName);
            if (stream is null)
            {
                continue;
            }

            using var document = JsonDocument.Parse(stream);
            FlattenObject(document.RootElement, string.Empty, target);
        }
    }

    private static void FlattenObject(
        JsonElement element,
        string prefix,
        ConcurrentDictionary<string, string> target)
    {
        if (element.ValueKind != JsonValueKind.Object)
        {
            return;
        }

        foreach (var property in element.EnumerateObject())
        {
            var fullKey = string.IsNullOrEmpty(prefix) ? property.Name : $"{prefix}.{property.Name}";
            if (property.Value.ValueKind == JsonValueKind.Object)
            {
                FlattenObject(property.Value, fullKey, target);
            }
            else if (property.Value.ValueKind == JsonValueKind.String)
            {
                target[fullKey] = property.Value.GetString() ?? string.Empty;
            }
        }
    }
}
