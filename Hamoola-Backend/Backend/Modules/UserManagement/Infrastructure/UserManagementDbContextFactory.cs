using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Hamoola.UserManagement.Infrastructure;

public class UserManagementDbContextFactory : IDesignTimeDbContextFactory<UserManagementDbContext>
{
    public UserManagementDbContext CreateDbContext(string[] args)
    {
        var connectionString =
            Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection")
            ?? Environment.GetEnvironmentVariable("HAMOOLA_MIGRATION_CONNECTION")
            ?? "Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=postgres_dev_password;";

        var optionsBuilder = new DbContextOptionsBuilder<UserManagementDbContext>();
        optionsBuilder.UseNpgsql(
            connectionString,
            b => b.MigrationsHistoryTable("__EFMigrationsHistory", "user_management"));

        return new UserManagementDbContext(optionsBuilder.Options);
    }
}

