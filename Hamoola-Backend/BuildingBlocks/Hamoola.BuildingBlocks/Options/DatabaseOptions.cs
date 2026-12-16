using System.ComponentModel.DataAnnotations;

namespace Hamoola.BuildingBlocks.Options;

/// <summary>
/// Validated PostgreSQL connection options loaded from configuration / user secrets.
/// </summary>
public sealed class DatabaseOptions
{
    public const string SectionName = "Database";

    [Required(AllowEmptyStrings = false)]
    public string ConnectionString { get; init; } = string.Empty;
}
