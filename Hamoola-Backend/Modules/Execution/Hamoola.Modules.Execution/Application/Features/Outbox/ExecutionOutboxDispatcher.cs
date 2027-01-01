using System.Text.Json;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Execution.Application.Abstractions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Execution.Application.Features.Outbox;

internal sealed record ExecutionLoadStatusSyncPayload(
    Guid LoadId,
    string TargetLoadStatus,
    Guid? ActorUserId,
    string ActorRole,
    string ReasonCode,
    string? ReasonNotes,
    int? ExpectedDraftVersion = null);

internal sealed record ExecutionAwardCompleteSyncPayload(
    Guid AwardId,
    DateTimeOffset CompletedAtUtc);

/// <summary>
/// Crash-safe background dispatcher draining <c>execution.outbox_messages</c> with exponential backoff.
/// </summary>
internal sealed class ExecutionOutboxDispatcher(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    ILogger<ExecutionOutboxDispatcher> logger) : BackgroundService
{
    public const string LoadStatusSyncEventType = "Execution.LoadStatusSyncRequestedV1";
    public const string AwardCompleteSyncEventType = "Execution.AwardCompleteRequestedV1";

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
                logger.LogWarning(ex, "ExecutionOutboxDispatcher poll cycle failed.");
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
        var db = scope.ServiceProvider.GetRequiredService<IExecutionDbContext>();
        var transportGateway = scope.ServiceProvider.GetRequiredService<ITransportLoadOperationsGateway>();
        var marketplaceGateway = scope.ServiceProvider.GetRequiredService<IMarketplaceExecutionGateway>();

        var nowUtc = timeProvider.GetUtcNow();
        var pending = await db.OutboxMessages
            .Where(m => (m.MessageStatus == "Pending" || m.MessageStatus == "RetryScheduled")
                     && (m.NextRetryAtUtc == null || m.NextRetryAtUtc <= nowUtc))
            .OrderBy(m => m.CreatedAtUtc)
            .Take(25)
            .ToListAsync(ct);

        if (pending.Count == 0) return 0;

        var processed = 0;
        foreach (var msg in pending)
        {
            try
            {
                if (msg.EventType == LoadStatusSyncEventType)
                {
                    var payload = JsonSerializer.Deserialize<ExecutionLoadStatusSyncPayload>(msg.PayloadJson);
                    if (payload is null)
                    {
                        msg.MarkRetryOrDeadLetter("INVALID_PAYLOAD", "Null load status sync payload.", nowUtc);
                        continue;
                    }

                    var res = await transportGateway.SyncLoadStatusAsync(new AdminLoadStatusSyncCommand(
                        payload.LoadId,
                        payload.TargetLoadStatus,
                        payload.ExpectedDraftVersion,
                        payload.ActorUserId,
                        payload.ActorRole,
                        payload.ReasonCode,
                        payload.ReasonNotes), ct);

                    if (res.IsSuccess || res.Error?.Kind == BuildingBlocks.Results.ErrorKind.Conflict)
                    {
                        msg.MarkPublished(nowUtc);
                        processed++;
                    }
                    else
                    {
                        msg.MarkRetryOrDeadLetter(res.Error?.Code ?? "SYNC_FAILED", res.Error?.Code, nowUtc);
                    }
                }
                else if (msg.EventType == AwardCompleteSyncEventType)
                {
                    var payload = JsonSerializer.Deserialize<ExecutionAwardCompleteSyncPayload>(msg.PayloadJson);
                    if (payload is null)
                    {
                        msg.MarkRetryOrDeadLetter("INVALID_PAYLOAD", "Null award complete payload.", nowUtc);
                        continue;
                    }

                    var res = await marketplaceGateway.MarkAwardCompletedAsync(payload.AwardId, payload.CompletedAtUtc, ct);
                    if (res.IsSuccess || res.Error?.Kind == BuildingBlocks.Results.ErrorKind.Conflict)
                    {
                        msg.MarkPublished(nowUtc);
                        processed++;
                    }
                    else
                    {
                        msg.MarkRetryOrDeadLetter(res.Error?.Code ?? "AWARD_COMPLETE_FAILED", res.Error?.Code, nowUtc);
                    }
                }
                else
                {
                    msg.MarkPublished(nowUtc);
                    processed++;
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                msg.MarkRetryOrDeadLetter("OUTBOX_EXCEPTION", ex.Message, nowUtc);
            }
        }

        await db.SaveChangesAsync(ct);
        return processed;
    }
}
