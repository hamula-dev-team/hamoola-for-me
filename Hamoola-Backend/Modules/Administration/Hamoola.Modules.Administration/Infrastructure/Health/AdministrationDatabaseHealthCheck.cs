using Dapper;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Npgsql;

namespace Hamoola.Modules.Administration.Infrastructure.Health;

internal sealed class AdministrationDatabaseHealthCheck(NpgsqlDataSource dataSource) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
            var settingsCount = await conn.ExecuteScalarAsync<int>(
                new CommandDefinition("SELECT count(*)::int FROM administration.system_settings;", cancellationToken: cancellationToken));

            return HealthCheckResult.Healthy($"Administration schema reachable (settings={settingsCount}).");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Administration database health check failed.", ex);
        }
    }
}
