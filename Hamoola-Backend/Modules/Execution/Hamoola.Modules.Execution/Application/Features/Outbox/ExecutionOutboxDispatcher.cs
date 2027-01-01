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

    internal static bool IsAssignmentPastOrAtInTransit(string? status) =>
        status is "InTransit" or "ArrivedAtDropoff" or "DeliveryProofPending" or "Completed";

    internal async Task<int> ProcessPendingBatchAsync(CancellationToken ct = default, Guid? aggregateIdFilter = null)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IExecutionDbContext>();
        var transportGateway = scope.ServiceProvider.GetRequiredService<ITransportLoadOperationsGateway>();
        var marketplaceGateway = scope.ServiceProvider.GetRequiredService<IMarketplaceExecutionGateway>();

        var nowUtc = timeProvider.GetUtcNow();
        var query = db.OutboxMessages
            .AsNoTracking()
            .Where(m => (m.MessageStatus == "Pending" || m.MessageStatus == "RetryScheduled")
                     && (m.NextRetryAtUtc == null || m.NextRetryAtUtc <= nowUtc));

        if (aggregateIdFilter.HasValue)
        {
            query = query.Where(m => m.AggregateId == aggregateIdFilter.Value);
        }

        var candidateIds = await query
            .OrderBy(m => m.CreatedAtUtc)
            .Select(m => m.OutboxMessageId)
            .Take(25)
            .ToListAsync(ct);

        if (candidateIds.Count == 0) return 0;

        var processed = 0;
        foreach (var msgId in candidateIds)
        {
            var meta = await db.OutboxMessages
                .AsNoTracking()
                .Where(m => m.OutboxMessageId == msgId)
                .Select(m => new { m.OutboxMessageId, m.EventType, m.AggregateId, m.PayloadJson })
                .FirstOrDefaultAsync(ct);
            if (meta is null) continue;

            if (meta.EventType == LoadStatusSyncEventType)
            {
                ExecutionLoadStatusSyncPayload? payload = null;
                try
                {
                    payload = JsonSerializer.Deserialize<ExecutionLoadStatusSyncPayload>(meta.PayloadJson);
                }
                catch
                {
                    payload = null;
                }

                if (payload is null)
                {
                    var badMsg = await db.OutboxMessages.FirstOrDefaultAsync(m => m.OutboxMessageId == msgId, ct);
                    if (badMsg is not null)
                    {
                        badMsg.MarkRetryOrDeadLetter("INVALID_PAYLOAD", "Null or malformed load status sync payload.", nowUtc);
                        await db.SaveChangesAsync(ct);
                    }
                    continue;
                }

                var isRollback = string.Equals(payload.ReasonCode, "EXECUTION_IN_TRANSIT_ROLLBACK", StringComparison.OrdinalIgnoreCase)
                    || string.Equals(payload.TargetLoadStatus, "EscrowFunded", StringComparison.OrdinalIgnoreCase);

                if (isRollback)
                {
                    // Guard against stale/deferred rollback reverting a load after a retry already advanced Execution.
                    var handled = await db.ExecuteWithAdvisoryLockAsync(
                        $"exec-assignment:{payload.LoadId:N}",
                        async token =>
                        {
                            var msg = await db.OutboxMessages.FirstOrDefaultAsync(m => m.OutboxMessageId == msgId, token);
                            if (msg is null || (msg.MessageStatus != "Pending" && msg.MessageStatus != "RetryScheduled"))
                            {
                                return false;
                            }

                            var liveStatus = await db.LoadAssignments
                                .AsNoTracking()
                                .Where(a => a.AssignmentId == meta.AggregateId)
                                .Select(a => a.ExecutionStatus)
                                .FirstOrDefaultAsync(token);

                            if (IsAssignmentPastOrAtInTransit(liveStatus))
                            {
                                logger.LogInformation(
                                    "EXECUTION_OUTBOX_ROLLBACK_SUPERSEDED: Assignment {AssignmentId} already at {ExecutionStatus}; skipping stale rollback for Load {LoadId}.",
                                    meta.AggregateId,
                                    liveStatus,
                                    payload.LoadId);
                                msg.MarkPublished(nowUtc);
                                await db.SaveChangesAsync(token);
                                return true;
                            }

                            try
                            {
                                var res = await transportGateway.SyncLoadStatusAsync(new AdminLoadStatusSyncCommand(
                                    payload.LoadId,
                                    payload.TargetLoadStatus,
                                    payload.ExpectedDraftVersion,
                                    payload.ActorUserId,
                                    payload.ActorRole,
                                    payload.ReasonCode,
                                    payload.ReasonNotes), token);

                                if (res.IsSuccess || res.Error?.Kind == BuildingBlocks.Results.ErrorKind.Conflict)
                                {
                                    msg.MarkPublished(nowUtc);
                                    await db.SaveChangesAsync(token);
                                    return true;
                                }

                                msg.MarkRetryOrDeadLetter(res.Error?.Code ?? "SYNC_FAILED", res.Error?.Code, nowUtc);
                                await db.SaveChangesAsync(token);
                                return false;
                            }
                            catch (Exception ex) when (ex is not OperationCanceledException)
                            {
                                msg.MarkRetryOrDeadLetter("OUTBOX_EXCEPTION", ex.Message, nowUtc);
                                await db.SaveChangesAsync(token);
                                return false;
                            }
                        },
                        _ => true,
                        ct);

                    if (handled) processed++;
                    continue;
                }

                var syncMsg = await db.OutboxMessages.FirstOrDefaultAsync(m => m.OutboxMessageId == msgId, ct);
                if (syncMsg is null || (syncMsg.MessageStatus != "Pending" && syncMsg.MessageStatus != "RetryScheduled"))
                {
                    continue;
                }

                try
                {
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
                        syncMsg.MarkPublished(nowUtc);
                        processed++;
                    }
                    else
                    {
                        syncMsg.MarkRetryOrDeadLetter(res.Error?.Code ?? "SYNC_FAILED", res.Error?.Code, nowUtc);
                    }
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    syncMsg.MarkRetryOrDeadLetter("OUTBOX_EXCEPTION", ex.Message, nowUtc);
                }

                await db.SaveChangesAsync(ct);
            }
            else if (meta.EventType == AwardCompleteSyncEventType)
            {
                var msg = await db.OutboxMessages.FirstOrDefaultAsync(m => m.OutboxMessageId == msgId, ct);
                if (msg is null || (msg.MessageStatus != "Pending" && msg.MessageStatus != "RetryScheduled"))
                {
                    continue;
                }

                try
                {
                    var payload = JsonSerializer.Deserialize<ExecutionAwardCompleteSyncPayload>(meta.PayloadJson);
                    if (payload is null)
                    {
                        msg.MarkRetryOrDeadLetter("INVALID_PAYLOAD", "Null award complete payload.", nowUtc);
                    }
                    else
                    {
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
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    msg.MarkRetryOrDeadLetter("OUTBOX_EXCEPTION", ex.Message, nowUtc);
                }

                await db.SaveChangesAsync(ct);
            }
            else
            {
                var msg = await db.OutboxMessages.FirstOrDefaultAsync(m => m.OutboxMessageId == msgId, ct);
                if (msg is not null && (msg.MessageStatus == "Pending" || msg.MessageStatus == "RetryScheduled"))
                {
                    msg.MarkPublished(nowUtc);
                    await db.SaveChangesAsync(ct);
                    processed++;
                }
            }
        }

        return processed;
    }
}
