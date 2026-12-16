using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Catalog.Infrastructure.Persistence;

/// <summary>
/// Isolated EF Core DbContext owning exclusively the <c>catalog</c> PostgreSQL schema.
/// </summary>
internal sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options) : DbContext(options)
{
    public const string Schema = "catalog";

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schema);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(CatalogDbContext).Assembly);
    }
}
