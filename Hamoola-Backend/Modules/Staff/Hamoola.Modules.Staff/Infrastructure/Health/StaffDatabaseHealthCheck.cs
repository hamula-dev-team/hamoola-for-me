using Dapper;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Npgsql;

namespace Hamoola.Modules.Staff.Infrastructure.Health;

internal sealed class StaffDatabaseHealthCheck(NpgsqlDataSource dataSource) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
            var settingsCount = await conn.ExecuteScalarAsync<int>(
                new CommandDefinition("SELECT count(*)::int FROM settings.entries;", cancellationToken: cancellationToken));

            return HealthCheckResult.Healthy($"Staff & Settings schemas reachable (settings={settingsCount}).");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Staff & Settings database health check failed.", ex);
        }
    }
}
