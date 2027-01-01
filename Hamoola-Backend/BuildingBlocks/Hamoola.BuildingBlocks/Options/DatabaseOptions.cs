using System.ComponentModel.DataAnnotations;

namespace Hamoola.BuildingBlocks.Options;

/// <summary>
/// Validated PostgreSQL connection options loaded from configuration / user secrets.
/// Falls back to <c>ConnectionStrings:DefaultConnection</c> via <see cref="DatabaseConnectionResolver"/>.
/// </summary>
public sealed class DatabaseOptions
{
    public const string SectionName = "Database";

    [Required(AllowEmptyStrings = false)]
    public string ConnectionString { get; set; } = string.Empty;

    /// <summary>
    /// Optional direct (non-pooled) PostgreSQL connection string used by long-lived
    /// <c>LISTEN / NOTIFY</c> workers (<c>Pooling=false; KeepAlive=30</c>) when
    /// <see cref="ConnectionString"/> points to a connection pooler (e.g. Neon <c>-pooler</c>).
    /// </summary>
    public string? DirectConnectionString { get; set; }
}
