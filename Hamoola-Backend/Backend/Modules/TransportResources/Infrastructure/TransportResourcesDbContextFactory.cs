using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Hamoola.TransportResources.Infrastructure;

public class TransportResourcesDbContextFactory : IDesignTimeDbContextFactory<TransportResourcesDbContext>
{
    public TransportResourcesDbContext CreateDbContext(string[] args)
    {
        var optionsBuilder = new DbContextOptionsBuilder<TransportResourcesDbContext>();
        optionsBuilder.UseNpgsql(
            "Host=localhost;Port=5434;Database=hamoola_test;Username=postgres;Password=postgres_dev_password;",
            b => b.MigrationsHistoryTable("__EFMigrationsHistory", "transport_resources"));

        return new TransportResourcesDbContext(optionsBuilder.Options);
    }
}

