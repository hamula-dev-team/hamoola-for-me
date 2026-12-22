using Microsoft.Extensions.Configuration;

namespace Hamoola.BuildingBlocks.Options;

/// <summary>
/// Resolves the single canonical PostgreSQL connection string for every module:
/// <c>Database:ConnectionString</c> first, then <c>ConnectionStrings:DefaultConnection</c> as a fallback.
/// </summary>
public static class DatabaseConnectionResolver
{
    /// <summary>Name of the fallback entry under <c>ConnectionStrings</c>.</summary>
    public const string FallbackConnectionName = "DefaultConnection";

    /// <summary>Returns the resolved connection string, or <c>null</c> when neither key is configured.</summary>
    public static string? Resolve(IConfiguration configuration)
    {
        var primary = configuration[$"{DatabaseOptions.SectionName}:{nameof(DatabaseOptions.ConnectionString)}"];
        if (!string.IsNullOrWhiteSpace(primary))
        {
            return primary;
        }

        var fallback = configuration.GetConnectionString(FallbackConnectionName);
        return string.IsNullOrWhiteSpace(fallback) ? null : fallback;
    }
}
