using Hamoola.Modules.Finance.Application.Abstractions;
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

    internal async Task<int> ProcessDueOutboxBatchAsync(IFinanceDbContext db, CancellationToken ct)
    {
        var nowUtc = timeProvider.GetUtcNow();
        var pending = await db.OutboxMessages
            .Where(m => m.MessageStatus == "Pending" && (m.NextRetryAtUtc == null || m.NextRetryAtUtc <= nowUtc))
            .OrderBy(m => m.CreatedAtUtc)
            .Take(BatchSize)
            .ToListAsync(ct);

        if (pending.Count == 0) return 0;

        foreach (var message in pending)
        {
            message.MarkPublished(_workerId, nowUtc);
        }

        await db.SaveChangesAsync(ct);
        return pending.Count;
    }

    internal async Task<int> ProcessDueSagasBatchAsync(IFinanceDbContext db, CancellationToken ct)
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

            var startedAt = timeProvider.GetUtcNow();
            var escrow = await db.EscrowOperations
                .FirstOrDefaultAsync(e => e.CompensationSagaId == saga.CompensationSagaId, ct);

            if (escrow is null || escrow.OperationStage is "Compensated" or "Settled" or "Disposed")
            {
                saga.RecordSuccess("BackgroundPoll", _workerId, startedAt, timeProvider.GetUtcNow());
            }
            else
            {
                saga.RecordFailure(
                    "BackgroundPoll",
                    _workerId,
                    isTransient: true,
                    failureCode: "ESCROW_COMPENSATION_PENDING_LEDGER_REVIEW",
                    failureMessage: $"Escrow {escrow.EscrowOperationId} remains in stage {escrow.OperationStage}.",
                    startedAt,
                    timeProvider.GetUtcNow());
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
            var published = await ProcessDueOutboxBatchAsync(db, ct);
            var sagas = await ProcessDueSagasBatchAsync(db, ct);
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
