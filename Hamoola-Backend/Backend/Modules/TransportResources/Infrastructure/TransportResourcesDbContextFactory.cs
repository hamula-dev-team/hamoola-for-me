using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Hamoola.TransportResources.Infrastructure;

public class TransportResourcesDbContextFactory : IDesignTimeDbContextFactory<TransportResourcesDbContext>
{
    public TransportResourcesDbContext CreateDbContext(string[] args)
    {
        var connectionString =
            Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection")
            ?? Environment.GetEnvironmentVariable("HAMOOLA_MIGRATION_CONNECTION")
            ?? "Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=postgres_dev_password;";

        var optionsBuilder = new DbContextOptionsBuilder<TransportResourcesDbContext>();
        optionsBuilder.UseNpgsql(
            connectionString,
            b => b.MigrationsHistoryTable("__EFMigrationsHistory", "transport_resources"));

        return new TransportResourcesDbContext(optionsBuilder.Options);
    }
}

