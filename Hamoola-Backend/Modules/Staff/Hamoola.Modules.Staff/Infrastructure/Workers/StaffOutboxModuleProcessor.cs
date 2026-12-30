using System.Text.Json;
using Hamoola.BuildingBlocks.Realtime;
using Hamoola.Modules.Staff.Domain.Entities;
using Hamoola.Modules.Staff.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Staff.Infrastructure.Workers;

/// <summary>
/// Claims pending/due <c>staff.outbox_messages</c> with <c>FOR UPDATE SKIP LOCKED</c>,
/// dispatches thin <see cref="SystemEventEnvelope"/> notifications to <c>AdminEventsHub</c>,
/// and transitions rows to <c>Published</c>, <c>RetryScheduled</c>, or <c>DeadLetter</c>.
/// </summary>
internal sealed class StaffOutboxModuleProcessor(
    StaffDbContext dbContext,
    IRealtimeEventPublisher realtimePublisher,
    TimeProvider timeProvider,
    ILogger<StaffOutboxModuleProcessor> logger) : IOutboxModuleProcessor
{
    private const int BatchSize = 25;
    private static readonly TimeSpan LeaseDuration = TimeSpan.FromMinutes(2);
    private readonly string _workerId = $"staff-outbox-{Environment.MachineName}";

    public string ModuleName => "staff";

    public async Task<int> ProcessPendingBatchAsync(CancellationToken cancellationToken = default)
    {
        var nowUtc = timeProvider.GetUtcNow();
        var leaseToken = Guid.CreateVersion7();
        var leaseExpiresAt = nowUtc.Add(LeaseDuration);

        List<StaffOutboxMessage> claimed;

        await using (var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken))
        {
            claimed = await dbContext.Set<StaffOutboxMessage>()
                .FromSqlInterpolated(
                    $"""
                    SELECT *
                    FROM staff.outbox_messages
                    WHERE (
                        message_status = 'Pending'
                        OR (message_status = 'RetryScheduled' AND next_retry_at_utc <= {nowUtc})
                        OR (message_status = 'Publishing' AND lease_expires_at_utc <= {nowUtc})
                    )
                    ORDER BY created_at_utc
                    LIMIT {BatchSize}
                    FOR UPDATE SKIP LOCKED
                    """)
                .ToListAsync(cancellationToken);

            if (claimed.Count == 0)
            {
                await tx.RollbackAsync(cancellationToken);
                return 0;
            }

            var ids = claimed.Select(x => x.OutboxMessageId).ToArray();
            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"""
                UPDATE staff.outbox_messages
                SET message_status = 'Publishing',
                    lease_token = {leaseToken},
                    lease_expires_at_utc = {leaseExpiresAt},
                    worker_id = {_workerId},
                    updated_at_utc = {nowUtc}
                WHERE outbox_message_id = ANY({ids})
                """,
                cancellationToken);

            await tx.CommitAsync(cancellationToken);
        }

        foreach (var entry in dbContext.ChangeTracker.Entries<StaffOutboxMessage>().ToList())
        {
            entry.State = EntityState.Detached;
        }

        var claimedIds = claimed.Select(x => x.OutboxMessageId).ToArray();
        var tracked = await dbContext.Set<StaffOutboxMessage>()
            .Where(x => claimedIds.Contains(x.OutboxMessageId) && x.LeaseToken == leaseToken)
            .ToListAsync(cancellationToken);

        foreach (var message in tracked)
        {
            try
            {
                await DispatchMessageAsync(message, timeProvider.GetUtcNow(), cancellationToken);
                message.MarkPublished(_workerId, timeProvider.GetUtcNow());
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex)
            {
                logger.LogWarning(
                    ex,
                    "Failed to publish staff outbox message {OutboxMessageId} ({EventType}).",
                    message.OutboxMessageId,
                    message.EventType);
                message.MarkRetryOrDeadLetter("DISPATCH_FAILED", ex.Message, timeProvider.GetUtcNow());
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return tracked.Count;
    }

    private async Task DispatchMessageAsync(
        StaffOutboxMessage message,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        object? payload = null;
        try
        {
            payload = JsonSerializer.Deserialize<JsonElement>(message.PayloadJson);
        }
        catch (JsonException)
        {
            // Keep null payload if malformed.
        }

        var envelope = new SystemEventEnvelope(
            message.MessageId,
            message.EventType,
            "staff",
            message.SourceOperationId.ToString("D"),
            Revision: null,
            nowUtc,
            CorrelationId: null,
            payload);

        if (message.SourceOperationId != Guid.Empty)
        {
            await realtimePublisher.PublishToAdminStaffAsync(message.SourceOperationId, envelope, cancellationToken);
        }

        await realtimePublisher.PublishToAdminPermissionAsync("staff.view", envelope, cancellationToken);
    }
}
