using System.Globalization;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

internal static class SystemSettingsValueParser
{
    public static int ParseInt(
        IReadOnlyDictionary<string, string> values,
        string key,
        int fallback,
        int min,
        int max)
    {
        if (values.TryGetValue(key, out var raw) &&
            int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsed) &&
            parsed >= min &&
            parsed <= max)
        {
            return parsed;
        }

        return fallback;
    }

    public static string ParseString(IReadOnlyDictionary<string, string> values, string key, string fallback)
        => values.TryGetValue(key, out var raw) && !string.IsNullOrWhiteSpace(raw)
            ? raw.Trim()
            : fallback;
}
