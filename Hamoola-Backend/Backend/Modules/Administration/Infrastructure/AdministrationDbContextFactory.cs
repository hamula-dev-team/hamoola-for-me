using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Hamoola.Administration.Infrastructure;

public class AdministrationDbContextFactory : IDesignTimeDbContextFactory<AdministrationDbContext>
{
    public AdministrationDbContext CreateDbContext(string[] args)
    {
        var optionsBuilder = new DbContextOptionsBuilder<AdministrationDbContext>();
        optionsBuilder.UseNpgsql(
            "Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=postgres_dev_password;",
            b => b.MigrationsHistoryTable("__EFMigrationsHistory", "administration"));

        return new AdministrationDbContext(optionsBuilder.Options);
    }
}

