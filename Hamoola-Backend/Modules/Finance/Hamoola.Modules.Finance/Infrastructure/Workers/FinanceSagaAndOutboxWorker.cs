using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Application.Features.Escrow;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Finance.Infrastructure.Workers;

/// <summary>
/// Periodic background worker that processes due <c>finance.compensation_sagas</c> and
/// publishes pending <c>finance.outbox_messages</c> in bounded batches alongside manual Admin actions.
/// </summary>
internal sealed class FinanceSagaAndOutboxWorker(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    ILogger<FinanceSagaAndOutboxWorker> logger) : BackgroundService
{
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(30);
    private const int BatchSize = 25;
    private readonly string _workerId = $"finance-worker-{Environment.MachineName}";

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(PollInterval);
        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                await RunBatchSafeAsync(stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Graceful shutdown.
        }
    }

    internal async Task<int> ProcessDueOutboxBatchAsync(
        IFinanceDbContext db,
        IReadOnlyList<IFinanceOutboxEventHandler> handlers,
        CancellationToken ct)
    {
        var nowUtc = timeProvider.GetUtcNow();
        var dueMessages = await db.OutboxMessages
            .Where(m => m.MessageStatus == "Pending"
                     || (m.MessageStatus == "RetryScheduled" && m.NextRetryAtUtc != null && m.NextRetryAtUtc <= nowUtc))
            .OrderBy(m => m.CreatedAtUtc)
            .Take(BatchSize)
            .ToListAsync(ct);

        if (dueMessages.Count == 0) return 0;

        var publishedCount = 0;
        foreach (var message in dueMessages)
        {
            var matched = handlers.Where(h => h.CanHandle(message.EventType)).ToList();
            if (matched.Count == 0)
            {
                message.MarkRetryOrDeadLetter(
                    _workerId,
                    "OUTBOX_NO_HANDLER",
                    $"No handler registered for event type '{message.EventType}'.",
                    nowUtc);
                continue;
            }

            try
            {
                string? failureCode = null;
                foreach (var handler in matched)
                {
                    var res = await handler.HandleAsync(message, ct);
                    if (!res.IsSuccess)
                    {
                        failureCode = res.Error?.Code ?? "OUTBOX_HANDLER_FAILED";
                        break;
                    }
                }

                if (failureCode is null)
                {
                    message.MarkPublished(_workerId, nowUtc);
                    publishedCount++;
                }
                else
                {
                    message.MarkRetryOrDeadLetter(_workerId, failureCode, failureCode, nowUtc);
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                message.MarkRetryOrDeadLetter(_workerId, "OUTBOX_HANDLER_EXCEPTION", ex.Message, nowUtc);
                logger.LogWarning(ex, "Outbox handler threw while processing {MessageId} ({EventType}).", message.MessageId, message.EventType);
            }
        }

        await db.SaveChangesAsync(ct);
        return publishedCount;
    }

    internal async Task<int> ProcessDueSagasBatchAsync(
        IFinanceDbContext db,
        EscrowLedgerCompensator compensator,
        CancellationToken ct)
    {
        var nowUtc = timeProvider.GetUtcNow();
        var dueSagas = await db.CompensationSagas
            .Where(s => (s.SagaStatus == "Queued" || s.SagaStatus == "RetryScheduled")
                     && (s.NextRetryAtUtc == null || s.NextRetryAtUtc <= nowUtc))
            .OrderBy(s => s.NextRetryAtUtc ?? s.CreatedAtUtc)
            .Take(BatchSize)
            .ToListAsync(ct);

        if (dueSagas.Count == 0) return 0;

        var processed = 0;
        foreach (var saga in dueSagas)
        {
            if (!saga.TryAcquireLease(_workerId, TimeSpan.FromMinutes(2), nowUtc))
            {
                continue;
            }

            var trigger = saga.AdminResolutionCode == "Retry" ? "AdminRetry" : "AutomaticRetry";
            var startedAt = timeProvider.GetUtcNow();
            var escrow = await db.EscrowOperations
                .FirstOrDefaultAsync(e => e.CompensationSagaId == saga.CompensationSagaId, ct);

            if (escrow is null)
            {
                var orphanedAttempt = saga.RecordSuccess(trigger, _workerId, startedAt, timeProvider.GetUtcNow());
                db.SagaExecutionAttempts.Add(orphanedAttempt);
                processed++;
                continue;
            }

            try
            {
                await compensator.ExecuteAttemptAsync(
                    saga,
                    escrow,
                    trigger: trigger,
                    workerId: _workerId,
                    actorUserId: escrow.ConfirmedByActorUserId ?? escrow.OwnerAccountId,
                    reasonNotes: escrow.LastFailureCode ?? "Automatic background compensation retry",
                    startedAtUtc: startedAt,
                    ct: ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                var failedAttempt = saga.RecordFailure(
                    trigger,
                    _workerId,
                    isTransient: true,
                    failureCode: "SAGA_WORKER_EXCEPTION",
                    failureMessage: ex.Message,
                    startedAtUtc: startedAt,
                    nowUtc: timeProvider.GetUtcNow());
                db.SagaExecutionAttempts.Add(failedAttempt);
                logger.LogWarning(ex, "Saga compensation worker failed for saga {SagaId} / escrow {EscrowId}.", saga.CompensationSagaId, escrow.EscrowOperationId);
            }

            processed++;
        }

        if (processed > 0)
        {
            await db.SaveChangesAsync(ct);
        }

        return processed;
    }

    private async Task RunBatchSafeAsync(CancellationToken ct)
    {
        try
        {
            using var scope = scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<IFinanceDbContext>();
            var handlers = scope.ServiceProvider.GetServices<IFinanceOutboxEventHandler>().ToList();
            var compensator = scope.ServiceProvider.GetRequiredService<EscrowLedgerCompensator>();
            var published = await ProcessDueOutboxBatchAsync(db, handlers, ct);
            var sagas = await ProcessDueSagasBatchAsync(db, compensator, ct);
            if (published > 0 || sagas > 0)
            {
                logger.LogInformation(
                    "Finance background worker processed {PublishedOutbox} outbox messages and {ProcessedSagas} compensation sagas.",
                    published,
                    sagas);
            }
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            // Ignore cancellation during shutdown.
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Finance background worker iteration encountered a transient error.");
        }
    }
}
