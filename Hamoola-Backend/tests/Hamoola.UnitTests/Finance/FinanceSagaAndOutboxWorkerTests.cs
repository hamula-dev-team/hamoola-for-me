using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Features.Escrow;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Domain.Escrow;
using Hamoola.Modules.Finance.Infrastructure.Persistence;
using Hamoola.Modules.Finance.Infrastructure.Workers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UnitTests.Finance;

public sealed class FinanceSagaAndOutboxWorkerTests
{
    private static readonly string ConnStr =
        Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
        ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 26, 12, 0, 0, TimeSpan.Zero);

    private sealed class MutableTime(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset Current { get; set; } = now;
        public override DateTimeOffset GetUtcNow() => Current;
    }

    private sealed class StubOutboxHandler(string eventType, Func<FinanceOutboxMessage, Result> handle)
        : IFinanceOutboxEventHandler
    {
        public int Calls { get; private set; }
        public bool CanHandle(string candidate) => string.Equals(candidate, eventType, StringComparison.Ordinal);
        public Task<Result> HandleAsync(FinanceOutboxMessage message, CancellationToken ct = default)
        {
            Calls++;
            return Task.FromResult(handle(message));
        }
    }

    [Fact]
    public void FinanceOutboxMessage_MarkRetryOrDeadLetter_TransitionsAndRespectsCheckConstraints()
    {
        var msg = FinanceOutboxMessage.CreatePending(
            eventType: "Finance.TestUnknownV1",
            sourceOperationType: "CompensationSaga",
            sourceOperationId: Guid.CreateVersion7(),
            payloadJson: "{\"test\":true}",
            nowUtc: FixedNowUtc,
            maxAttempts: 2);

        msg.MarkRetryOrDeadLetter("worker-a", "OUTBOX_NO_HANDLER", "Missing handler", FixedNowUtc);
        Assert.Equal("RetryScheduled", msg.MessageStatus);
        Assert.Equal(1, msg.AttemptCount);
        Assert.NotNull(msg.NextRetryAtUtc);
        Assert.Null(msg.DeadLetteredAtUtc);

        msg.MarkRetryOrDeadLetter("worker-a", "OUTBOX_NO_HANDLER", "Missing handler", msg.NextRetryAtUtc!.Value);
        Assert.Equal("DeadLetter", msg.MessageStatus);
        Assert.Equal(2, msg.AttemptCount);
        Assert.Null(msg.NextRetryAtUtc);
        Assert.NotNull(msg.DeadLetteredAtUtc);

        Assert.True(msg.RequeueDeadLetter(FixedNowUtc.AddMinutes(10), additionalAttempts: 1).IsSuccess);
        Assert.Equal("Pending", msg.MessageStatus);
        Assert.Null(msg.NextRetryAtUtc);
        Assert.Null(msg.DeadLetteredAtUtc);
        Assert.Equal(3, msg.MaxAttempts);
    }

    [Fact]
    public async Task Worker_ProcessDueSagasBatchAsync_PostsRealLedgerCompensation_AndIsIdempotent()
    {
        var options = new DbContextOptionsBuilder<FinanceDbContext>()
            .UseNpgsql(ConnStr)
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var db = new FinanceDbContext(options);
        await using var tx = await db.Database.BeginTransactionAsync();

        var time = new MutableTime(FixedNowUtc);
        var seqGen = new PostgresLedgerSequenceGenerator(db);
        var txRunner = new PostgresFinanceTransactionRunner(db);
        var ledger = new DoubleEntryLedgerService(db, seqGen, txRunner, time);
        var compensator = new EscrowLedgerCompensator(db, ledger, time);

        var scopeFactory = new ServiceCollection().BuildServiceProvider().GetRequiredService<IServiceScopeFactory>();
        var worker = new FinanceSagaAndOutboxWorker(
            scopeFactory,
            time,
            NullLogger<FinanceSagaAndOutboxWorker>.Instance);

        var ownerAccountId = Guid.CreateVersion7();
        var actorUserId = Guid.CreateVersion7();

        // 1. Fund wallet with 10,000 USD and hold 6,000 USD in escrow.
        var (wallet, ownerLedger) = (await ledger.EnsureWalletWithLedgerAccountAsync(ownerAccountId, "USD", actorUserId)).Value!;
        var cashLedger = (await ledger.EnsureSystemLedgerAccountAsync(
            DoubleEntryLedgerService.TopUpClearingCode,
            "TopUp Clearing",
            "USD",
            "Debit",
            actorUserId)).Value!;

        var fundRes = await ledger.PostBalancedCommitAsync(new PostLedgerCommitCommand(
            IdempotencyScope: "WalletTopUp",
            IdempotencyKey: $"test-fund:{ownerAccountId:N}",
            SourceOperationType: "TopUpRequest",
            SourceOperationId: wallet.WalletId,
            CommitType: "WalletTopUp",
            CurrencyCode: "USD",
            CreatedByActorUserId: actorUserId,
            Notes: "Seed balance for saga test",
            Lines:
            [
                new PostLedgerLineCommand(cashLedger.LedgerAccountId, "NotApplicable", "Debit", 10_000m, "Fund source"),
                new PostLedgerLineCommand(ownerLedger.LedgerAccountId, "Available", "Credit", 10_000m, "Fund wallet"),
            ]));
        Assert.True(fundRes.IsSuccess);

        var escrowId = Guid.CreateVersion7();
        var holdRes = await ledger.PostBalancedCommitAsync(new PostLedgerCommitCommand(
            IdempotencyScope: "EscrowHold",
            IdempotencyKey: $"test-hold:{escrowId:N}",
            SourceOperationType: "EscrowOperation",
            SourceOperationId: escrowId,
            CommitType: "EscrowHold",
            CurrencyCode: "USD",
            CreatedByActorUserId: actorUserId,
            Notes: "Escrow hold for saga test",
            Lines:
            [
                new PostLedgerLineCommand(ownerLedger.LedgerAccountId, "Available", "Debit", 6_000m, "Debit available"),
                new PostLedgerLineCommand(ownerLedger.LedgerAccountId, "Held", "Credit", 6_000m, "Credit held"),
            ]));
        Assert.True(holdRes.IsSuccess);

        var escrow = EscrowOperation.CreateActiveAwardHold(
            escrowOperationId: escrowId,
            loadId: Guid.CreateVersion7(),
            publishingCycleId: Guid.CreateVersion7(),
            loadAwardId: Guid.CreateVersion7(),
            ownerAccountId: ownerAccountId,
            ownerWalletId: wallet.WalletId,
            confirmedByActorUserId: actorUserId,
            freightAmount: 6_000m,
            ownerFeeAmount: 0m,
            providerCommissionAmount: 0m,
            currencyCode: "USD",
            settingsSnapshotVersion: 1,
            ownerCommissionRateSnapshot: 0m,
            providerCommissionRateSnapshot: 0m,
            holdLedgerCommitId: holdRes.Value!.LedgerCommitId,
            idempotencyKey: $"test-escrow:{escrowId:N}",
            nowUtc: FixedNowUtc).Value!;

        // Simulate inline attempt having failed and left saga RetryScheduled.
        var saga = CompensationSaga.CreateQueued(maxAttempts: 5, FixedNowUtc);
        Assert.True(escrow.MarkCompensationPending(saga.CompensationSagaId, "AWARD_PERSISTENCE_CONFLICT", FixedNowUtc).IsSuccess);
        db.EscrowOperations.Add(escrow);
        db.CompensationSagas.Add(saga);
        await db.SaveChangesAsync();

        // 2. Worker executes real compensation commit in the background.
        var processed = await worker.ProcessDueSagasBatchAsync(db, compensator, CancellationToken.None);
        Assert.Equal(1, processed);

        await db.Entry(escrow).ReloadAsync();
        await db.Entry(saga).ReloadAsync();
        await db.Entry(wallet).ReloadAsync();

        Assert.Equal("Compensated", escrow.OperationStage);
        Assert.NotNull(escrow.CompensationLedgerCommitId);
        Assert.Equal("Completed", saga.SagaStatus);
        Assert.Equal(1, saga.AttemptCount);
        Assert.Equal(10_000m, wallet.AvailableBalance);
        Assert.Equal(0m, wallet.HeldBalance);

        var attempts = await db.SagaExecutionAttempts
            .Where(a => a.CompensationSagaId == saga.CompensationSagaId)
            .ToListAsync();
        Assert.Single(attempts);
        Assert.Equal("Succeeded", attempts[0].AttemptOutcome);

        var completedEvents = await db.OutboxMessages
            .Where(m => m.SourceOperationId == saga.CompensationSagaId && m.EventType == "Finance.EscrowCompensationCompletedV1")
            .ToListAsync();
        Assert.Single(completedEvents);

        // 3. Re-running worker does NOT post duplicate compensation commits.
        var secondRun = await worker.ProcessDueSagasBatchAsync(db, compensator, CancellationToken.None);
        Assert.Equal(0, secondRun);
        var compCommits = await db.LedgerCommits
            .CountAsync(c => c.SourceOperationId == saga.CompensationSagaId && c.CommitType == "EscrowCompensation");
        Assert.Equal(1, compCommits);

        await tx.RollbackAsync();
    }

    [Fact]
    public async Task Worker_ProcessDueOutboxBatchAsync_DispatchesHandlers_RetriesFailures_AndDeadLettersUnknownEvents()
    {
        var options = new DbContextOptionsBuilder<FinanceDbContext>()
            .UseNpgsql(ConnStr)
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var db = new FinanceDbContext(options);
        await using var tx = await db.Database.BeginTransactionAsync();

        var time = new MutableTime(FixedNowUtc);
        var scopeFactory = new ServiceCollection().BuildServiceProvider().GetRequiredService<IServiceScopeFactory>();
        var worker = new FinanceSagaAndOutboxWorker(
            scopeFactory,
            time,
            NullLogger<FinanceSagaAndOutboxWorker>.Instance);

        var lifecycleHandler = new EscrowLifecycleOutboxHandler(NullLogger<EscrowLifecycleOutboxHandler>.Instance);
        var flakyEvent = $"Finance.TestFlakyV1.{Guid.NewGuid():N}";
        var unknownEvent = $"Finance.TestUnknownV1.{Guid.NewGuid():N}";
        var flakyHandler = new StubOutboxHandler(
            flakyEvent,
            _ => Result.Failure(new DomainError("Test.Transient", ErrorKind.Conflict)));

        var okMsg = FinanceOutboxMessage.CreatePending(
            "Finance.EscrowHoldConfirmedV1", "EscrowOperation", Guid.CreateVersion7(), "{}", FixedNowUtc);
        var flakyMsg = FinanceOutboxMessage.CreatePending(
            flakyEvent, "EscrowOperation", Guid.CreateVersion7(), "{}", FixedNowUtc, maxAttempts: 2);
        var unknownMsg = FinanceOutboxMessage.CreatePending(
            unknownEvent, "EscrowOperation", Guid.CreateVersion7(), "{}", FixedNowUtc, maxAttempts: 1);

        db.OutboxMessages.AddRange(okMsg, flakyMsg, unknownMsg);
        await db.SaveChangesAsync();

        // Pass 1: okMsg -> Published, flakyMsg -> RetryScheduled, unknownMsg -> DeadLetter.
        var published = await worker.ProcessDueOutboxBatchAsync(db, [lifecycleHandler, flakyHandler], CancellationToken.None);
        Assert.True(published >= 1);

        await db.Entry(okMsg).ReloadAsync();
        await db.Entry(flakyMsg).ReloadAsync();
        await db.Entry(unknownMsg).ReloadAsync();

        Assert.Equal("Published", okMsg.MessageStatus);
        Assert.Equal("RetryScheduled", flakyMsg.MessageStatus);
        Assert.NotNull(flakyMsg.NextRetryAtUtc);
        Assert.Equal("DeadLetter", unknownMsg.MessageStatus);
        Assert.Equal("OUTBOX_NO_HANDLER", unknownMsg.LastErrorCode);

        // Pass 2 BEFORE NextRetryAtUtc: flakyMsg MUST NOT be retried early.
        var callsBeforeDue = flakyHandler.Calls;
        await worker.ProcessDueOutboxBatchAsync(db, [lifecycleHandler, flakyHandler], CancellationToken.None);
        Assert.Equal(callsBeforeDue, flakyHandler.Calls);

        // Pass 3 AT NextRetryAtUtc: flakyMsg retries and transitions to DeadLetter.
        time.Current = flakyMsg.NextRetryAtUtc!.Value;
        await worker.ProcessDueOutboxBatchAsync(db, [lifecycleHandler, flakyHandler], CancellationToken.None);
        await db.Entry(flakyMsg).ReloadAsync();
        Assert.Equal("DeadLetter", flakyMsg.MessageStatus);
        Assert.Equal(2, flakyMsg.AttemptCount);

        await tx.RollbackAsync();
    }
}
