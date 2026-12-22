using Hamoola.Modules.Profiles.Infrastructure.Persistence;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Hamoola.Modules.Profiles.Infrastructure.Health;

internal sealed class ProfilesDatabaseHealthCheck(ProfilesDbContext dbContext) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        var canConnect = await dbContext.Database.CanConnectAsync(cancellationToken);
        return canConnect
            ? HealthCheckResult.Healthy("PostgreSQL profiles schema reachable.")
            : HealthCheckResult.Unhealthy("Unable to reach PostgreSQL profiles schema.");
    }
}
