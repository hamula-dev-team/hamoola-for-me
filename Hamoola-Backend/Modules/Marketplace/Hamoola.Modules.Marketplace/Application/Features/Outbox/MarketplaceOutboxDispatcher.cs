using System.Text.Json;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Marketplace.Application.Features.Outbox;

internal sealed record LoadStatusSyncOutboxPayload(
    Guid LoadId,
    string TargetLoadStatus,
    Guid? ActorUserId,
    string ActorRole,
    string ReasonCode,
    string? ReasonNotes);

/// <summary>
/// Reliable background worker dispatching pending <c>marketplace.outbox_messages</c>
/// with exponential backoff and dead-lettering after <c>MaxAttempts</c> (P0-2A).
/// </summary>
internal sealed class MarketplaceOutboxDispatcher(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    ILogger<MarketplaceOutboxDispatcher> logger) : BackgroundService
{
    public const string LoadStatusSyncEventType = "Marketplace.LoadStatusSyncRequestedV1";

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
                logger.LogWarning(ex, "MarketplaceOutboxDispatcher poll cycle failed.");
            }

            try
            {
                await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }

    internal async Task<int> ProcessPendingBatchAsync(CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IMarketplaceDbContext>();
        var transportGateway = scope.ServiceProvider.GetRequiredService<ITransportLoadOperationsGateway>();

        var nowUtc = timeProvider.GetUtcNow();
        var pending = await db.OutboxMessages
            .Where(m => (m.MessageStatus == "Pending" || m.MessageStatus == "RetryScheduled")
                     && (m.NextRetryAtUtc == null || m.NextRetryAtUtc <= nowUtc))
            .OrderBy(m => m.CreatedAtUtc)
            .Take(25)
            .ToListAsync(ct);

        if (pending.Count == 0) return 0;

        var processedCount = 0;
        foreach (var msg in pending)
        {
            try
            {
                if (msg.EventType == LoadStatusSyncEventType)
                {
                    var payload = JsonSerializer.Deserialize<LoadStatusSyncOutboxPayload>(msg.PayloadJson);
                    if (payload is null)
                    {
                        msg.MarkRetryOrDeadLetter("INVALID_PAYLOAD", "Deserialized payload was null.", nowUtc);
                    }
                    else
                    {
                        var syncRes = await transportGateway.SyncLoadStatusAsync(
                            new AdminLoadStatusSyncCommand(
                                LoadId: payload.LoadId,
                                TargetLoadStatus: payload.TargetLoadStatus,
                                ExpectedDraftVersion: null,
                                ActorUserId: payload.ActorUserId,
                                ActorRole: payload.ActorRole,
                                ReasonCode: payload.ReasonCode,
                                ReasonNotes: payload.ReasonNotes),
                            ct);

                        if (syncRes.IsSuccess || syncRes.Error?.Kind == BuildingBlocks.Results.ErrorKind.Conflict)
                        {
                            msg.MarkPublished(nowUtc);
                            processedCount++;
                        }
                        else
                        {
                            msg.MarkRetryOrDeadLetter(
                                syncRes.Error?.Code ?? "SYNC_FAILED",
                                syncRes.Error?.Code,
                                nowUtc);
                        }
                    }
                }
                else
                {
                    // Informational domain event recorded cleanly for audit/subscribers.
                    msg.MarkPublished(nowUtc);
                    processedCount++;
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                msg.MarkRetryOrDeadLetter("OUTBOX_EXCEPTION", ex.Message, nowUtc);
            }
        }

        await db.SaveChangesAsync(ct);
        return processedCount;
    }
}
