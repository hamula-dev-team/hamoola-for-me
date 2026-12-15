using Dapper;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Npgsql;

namespace Hamoola.Modules.Catalog.Infrastructure.Health;

/// <summary>
/// Verifies live connectivity to the <c>catalog</c> schema in PostgreSQL without exposing secrets.
/// </summary>
internal sealed class CatalogDatabaseHealthCheck(NpgsqlDataSource dataSource) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
            var activeNationalities = await conn.ExecuteScalarAsync<int>(
                new CommandDefinition("SELECT count(*)::int FROM catalog.arab_nationalities;", cancellationToken: cancellationToken));

            return HealthCheckResult.Healthy($"Catalog schema reachable (nationalities={activeNationalities}).");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Catalog database health check failed.", ex);
        }
    }
}
