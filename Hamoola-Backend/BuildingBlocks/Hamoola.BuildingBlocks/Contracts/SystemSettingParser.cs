using System.Globalization;

namespace Hamoola.BuildingBlocks.Contracts;

/// <summary>
/// Parses bounded numeric and non-empty string values from <see cref="ISystemSettingsReader"/> snapshots.
/// </summary>
public static class SystemSettingParser
{
    /// <summary>Parses an invariant integer setting clamped within [<paramref name="min"/>, <paramref name="max"/>], or returns <paramref name="fallback"/>.</summary>
    public static int ParseBoundedInt(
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

    /// <summary>Returns the trimmed non-empty setting value for <paramref name="key"/>, or <paramref name="fallback"/>.</summary>
    public static string ParseNonEmptyString(
        IReadOnlyDictionary<string, string> values,
        string key,
        string fallback)
        => values.TryGetValue(key, out var raw) && !string.IsNullOrWhiteSpace(raw)
            ? raw.Trim()
            : fallback;

    /// <summary>Parses a boolean setting value for <paramref name="key"/>, or returns <paramref name="fallback"/>.</summary>
    public static bool ParseBool(
        IReadOnlyDictionary<string, string> values,
        string key,
        bool fallback)
        => values.TryGetValue(key, out var raw) && bool.TryParse(raw?.Trim(), out var parsed)
            ? parsed
            : fallback;
}
