using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Realtime;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Hamoola.API.Realtime;

/// <summary>
/// Hybrid Push + Fallback Poll outbox wakeup worker.
/// Listens to <c>pg_notify('hamoola_outbox_wakeup', '&lt;module&gt;')</c> on a direct non-pooled
/// PostgreSQL connection AND drains the in-process <see cref="IOutboxWakeupChannel"/>.
/// </summary>
internal sealed class OutboxChannelListenerWorker(
    IOptions<DatabaseOptions> databaseOptions,
    IOutboxWakeupChannel wakeupChannel,
    IServiceScopeFactory scopeFactory,
    ILogger<OutboxChannelListenerWorker> logger) : BackgroundService
{
    public const string NotifyChannelName = "hamoola_outbox_wakeup";
    private static readonly TimeSpan FallbackPollInterval = TimeSpan.FromSeconds(15);
    private static readonly TimeSpan ReconnectDelay = TimeSpan.FromSeconds(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var inProcessTask = RunInProcessWakeupLoopAsync(stoppingToken);
        var pgListenTask = RunPostgresListenLoopAsync(stoppingToken);

        await Task.WhenAll(inProcessTask, pgListenTask);
    }

    private async Task RunInProcessWakeupLoopAsync(CancellationToken stoppingToken)
    {
        await foreach (var moduleName in wakeupChannel.ReadAllAsync(stoppingToken))
        {
            await DispatchModuleAsync(moduleName, stoppingToken);
        }
    }

    private async Task RunPostgresListenLoopAsync(CancellationToken stoppingToken)
    {
        var rawConnectionString = !string.IsNullOrWhiteSpace(databaseOptions.Value.DirectConnectionString)
            ? databaseOptions.Value.DirectConnectionString
            : databaseOptions.Value.ConnectionString;

        if (string.IsNullOrWhiteSpace(rawConnectionString))
        {
            logger.LogWarning("OutboxChannelListenerWorker disabled: no PostgreSQL connection string configured.");
            return;
        }

        var builder = new NpgsqlConnectionStringBuilder(rawConnectionString)
        {
            Pooling = false,
            KeepAlive = 30
        };
        var directConnectionString = builder.ConnectionString;

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var connection = new NpgsqlConnection(directConnectionString);
                await connection.OpenAsync(stoppingToken);

                connection.Notification += (_, args) =>
                {
                    if (string.Equals(args.Channel, NotifyChannelName, StringComparison.Ordinal))
                    {
                        wakeupChannel.TrySignal(args.Payload ?? string.Empty);
                    }
                };

                await using (var listenCmd = new NpgsqlCommand($"LISTEN {NotifyChannelName};", connection))
                {
                    await listenCmd.ExecuteNonQueryAsync(stoppingToken);
                }

                while (!stoppingToken.IsCancellationRequested)
                {
                    // WaitAsync wakes immediately on pg_notify or falls back after FallbackPollInterval
                    // so Neon Scale-to-Zero reconnects or missed notifications never stall the outbox.
                    var notified = await connection.WaitAsync(FallbackPollInterval, stoppingToken);
                    if (!notified)
                    {
                        await DispatchAllModulesAsync(stoppingToken);
                    }
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Outbox LISTEN connection interrupted; falling back and reconnecting in {DelaySeconds}s.", ReconnectDelay.TotalSeconds);
                await DispatchAllModulesAsync(stoppingToken);
                try
                {
                    await Task.Delay(ReconnectDelay, stoppingToken);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
            }
        }
    }

    private async Task DispatchModuleAsync(string moduleName, CancellationToken stoppingToken)
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var processors = scope.ServiceProvider.GetServices<IOutboxModuleProcessor>();
            foreach (var processor in processors)
            {
                if (string.IsNullOrWhiteSpace(moduleName) ||
                    string.Equals(processor.ModuleName, moduleName, StringComparison.OrdinalIgnoreCase))
                {
                    await processor.ProcessPendingBatchAsync(stoppingToken);
                }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Graceful shutdown.
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error dispatching outbox batch for module '{ModuleName}'.", moduleName);
        }
    }

    private Task DispatchAllModulesAsync(CancellationToken stoppingToken)
        => DispatchModuleAsync(string.Empty, stoppingToken);
}
