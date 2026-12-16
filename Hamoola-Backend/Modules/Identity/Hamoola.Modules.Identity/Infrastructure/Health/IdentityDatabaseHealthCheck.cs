using Dapper;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Npgsql;

namespace Hamoola.Modules.Identity.Infrastructure.Health;

/// <summary>
/// Verifies live connectivity to the <c>identity</c> schema in PostgreSQL without exposing secrets.
/// </summary>
internal sealed class IdentityDatabaseHealthCheck(NpgsqlDataSource dataSource) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
            var portalCount = await conn.ExecuteScalarAsync<int>(
                new CommandDefinition("SELECT count(*)::int FROM identity.portals;", cancellationToken: cancellationToken));

            return HealthCheckResult.Healthy($"Identity schema reachable (portals={portalCount}).");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Identity database health check failed.", ex);
        }
    }
}
