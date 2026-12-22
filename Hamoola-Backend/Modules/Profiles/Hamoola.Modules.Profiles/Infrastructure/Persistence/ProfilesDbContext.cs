using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Profiles.Infrastructure.Persistence;

/// <summary>
/// Isolated EF Core DbContext owning exclusively the <c>profiles</c> PostgreSQL schema.
/// </summary>
internal sealed class ProfilesDbContext(DbContextOptions<ProfilesDbContext> options) : DbContext(options)
{
    public const string Schema = "profiles";

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schema);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(ProfilesDbContext).Assembly);
    }
}
