using Hamoola.Modules.Verification.Infrastructure.Persistence;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Hamoola.Modules.Verification.Infrastructure.Health;

internal sealed class VerificationDatabaseHealthCheck(VerificationDbContext dbContext) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        var canConnect = await dbContext.Database.CanConnectAsync(cancellationToken);
        return canConnect
            ? HealthCheckResult.Healthy("PostgreSQL verification schema reachable.")
            : HealthCheckResult.Unhealthy("Unable to reach PostgreSQL verification schema.");
    }
}
