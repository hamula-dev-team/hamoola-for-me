using System.Globalization;

namespace Hamoola.BuildingBlocks.Contracts;

/// <summary>
/// Converts PostgreSQL <c>xmin</c> (<see cref="uint"/>) concurrency tokens to and from canonical string tokens.
/// </summary>
public static class RowVersionToken
{
    /// <summary>Formats a PostgreSQL <c>xmin</c> concurrency value as a canonical invariant string token.</summary>
    public static string Format(uint xmin)
        => xmin.ToString(CultureInfo.InvariantCulture);

    /// <summary>Tries to parse a client-supplied <c>rowVersion</c> token into a positive <see cref="uint"/> PostgreSQL <c>xmin</c> value.</summary>
    public static bool TryParse(string? rowVersion, out uint xmin)
    {
        if (string.IsNullOrWhiteSpace(rowVersion))
        {
            xmin = 0;
            return false;
        }

        return uint.TryParse(rowVersion.Trim(), NumberStyles.None, CultureInfo.InvariantCulture, out xmin) && xmin > 0;
    }
}
