using Hamoola.BuildingBlocks.Contracts;

namespace Hamoola.BuildingBlocks.Http;

/// <summary>
/// HTTP transport adapter forwarding <c>rowVersion</c> concurrency parsing/formatting to <see cref="RowVersionToken"/>.
/// </summary>
public static class RowVersionTokenHelper
{
    /// <summary>Formats a PostgreSQL <c>xmin</c> concurrency value as a canonical HTTP string token.</summary>
    public static string Format(uint xmin) => RowVersionToken.Format(xmin);

    /// <summary>Tries to parse a client-supplied <c>rowVersion</c> token into a positive <see cref="uint"/> PostgreSQL <c>xmin</c> value.</summary>
    public static bool TryParse(string? rowVersion, out uint xmin) => RowVersionToken.TryParse(rowVersion, out xmin);
}
