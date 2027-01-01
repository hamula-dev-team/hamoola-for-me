using System.Text.Json;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Publishing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.TransportRequests.Application.Features.Outbox;

/// <summary>
/// Reliably dispatches <c>transport_requests.outbox_messages</c> to downstream bounded contexts
/// (<c>ICustomLocationSuggestionIngestion</c> in Administration) with retry backoff and DeadLetter safety.
/// </summary>
internal sealed class TransportRequestsOutboxDispatcher(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    ILogger<TransportRequestsOutboxDispatcher> logger) : BackgroundService
{
    private const int BatchSize = 25;
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await ProcessPendingBatchAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "TransportRequests Outbox polling iteration failed.");
            }

            try
            {
                await Task.Delay(PollInterval, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
        }
    }

    internal async Task<int> ProcessPendingBatchAsync(CancellationToken ct = default, Guid? sourceOperationIdFilter = null)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ITransportRequestsDbContext>();
        var ingestion = scope.ServiceProvider.GetRequiredService<ICustomLocationSuggestionIngestion>();
        var nowUtc = timeProvider.GetUtcNow();

        var query = db.OutboxMessages
            .Where(m => m.MessageStatus == "Pending"
                     || (m.MessageStatus == "RetryScheduled" && m.NextRetryAtUtc != null && m.NextRetryAtUtc <= nowUtc));

        if (sourceOperationIdFilter.HasValue)
        {
            query = query.Where(m => m.SourceOperationId == sourceOperationIdFilter.Value);
        }

        var dueMessages = await query
            .OrderBy(m => m.CreatedAtUtc)
            .Take(BatchSize)
            .ToListAsync(ct);

        if (dueMessages.Count == 0)
        {
            return 0;
        }

        var processedCount = 0;
        foreach (var msg in dueMessages)
        {
            if (msg.EventType != PublishLoadService.CustomLocationSuggestedEventType)
            {
                msg.MarkRetryOrDeadLetter("Outbox.UnsupportedEvent", $"Unsupported event type {msg.EventType}.", nowUtc);
                continue;
            }

            try
            {
                var payload = JsonSerializer.Deserialize<CustomLocationSuggestedEvent>(msg.PayloadJson);
                if (payload is null)
                {
                    msg.MarkRetryOrDeadLetter("Outbox.InvalidPayload", "Empty serialized event payload.", nowUtc);
                    continue;
                }

                var result = await ingestion.IngestAsync(payload, ct);
                if (result.IsSuccess)
                {
                    msg.MarkPublished(nowUtc);
                    processedCount++;
                }
                else
                {
                    msg.MarkRetryOrDeadLetter(
                        result.Error?.Code ?? "Outbox.IngestionFailed",
                        "Downstream suggestion ingestion returned business failure.",
                        nowUtc);
                }
            }
            catch (Exception ex)
            {
                msg.MarkRetryOrDeadLetter("Outbox.TransientException", ex.Message, nowUtc);
            }
        }

        await db.SaveChangesAsync(ct);
        return processedCount;
    }
}
