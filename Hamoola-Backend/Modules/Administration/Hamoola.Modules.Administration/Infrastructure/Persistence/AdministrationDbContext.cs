using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence;

/// <summary>
/// Isolated EF Core DbContext owning the <c>administration</c> PostgreSQL schema.
/// </summary>
internal sealed class AdministrationDbContext(DbContextOptions<AdministrationDbContext> options) : DbContext(options)
{
    public const string Schema = "administration";

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schema);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AdministrationDbContext).Assembly);
    }
}
