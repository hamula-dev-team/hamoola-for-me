using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Hamoola.Identity.Infrastructure;

public class ApplicationIdentityDbContextFactory : IDesignTimeDbContextFactory<ApplicationIdentityDbContext>
{
    public ApplicationIdentityDbContext CreateDbContext(string[] args)
    {
        var optionsBuilder = new DbContextOptionsBuilder<ApplicationIdentityDbContext>();
        optionsBuilder.UseNpgsql(
            "Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=postgres_dev_password;",
            b => b.MigrationsHistoryTable("__EFMigrationsHistory", "identity"));

        return new ApplicationIdentityDbContext(optionsBuilder.Options);
    }
}

