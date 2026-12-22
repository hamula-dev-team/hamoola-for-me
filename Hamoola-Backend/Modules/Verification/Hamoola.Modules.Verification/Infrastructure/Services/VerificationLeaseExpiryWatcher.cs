using Dapper;
using Hamoola.BuildingBlocks.Contracts;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace Hamoola.Modules.Verification.Infrastructure.Services;

/// <summary>
/// Periodically releases expired officer review leases and pushes instant SSE notifications to connected clients.
/// </summary>
internal sealed class VerificationLeaseExpiryWatcher(
    NpgsqlDataSource dataSource,
    IVerificationQueueRealtimeNotifier queueNotifier,
    ILogger<VerificationLeaseExpiryWatcher> logger) : BackgroundService
{
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(2);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(PollInterval);
        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try
                {
                    await using var conn = await dataSource.OpenConnectionAsync(stoppingToken);
                    var releasedCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                        "SELECT verification.release_expired_assignments();",
                        cancellationToken: stoppingToken));

                    if (releasedCount > 0)
                    {
                        queueNotifier.NotifyQueueChanged("LEASE_EXPIRED");
                    }
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
                catch (Exception ex)
                {
                    logger.LogWarning(ex, "VerificationLeaseExpiryWatcher iteration failed cleanly.");
                }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Normal graceful shutdown
        }
    }
}
