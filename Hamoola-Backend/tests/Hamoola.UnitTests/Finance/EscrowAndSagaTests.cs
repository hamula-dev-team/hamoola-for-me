using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Escrow;
using Xunit;

namespace Hamoola.UnitTests.Finance;

public sealed class EscrowAndSagaTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 23, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void EscrowOperation_CreateActiveAwardHold_ComputesTotalHoldAndCompensatesCleanly()
    {
        var createRes = EscrowOperation.CreateActiveAwardHold(
            escrowOperationId: Guid.CreateVersion7(),
            loadId: Guid.CreateVersion7(),
            publishingCycleId: Guid.CreateVersion7(),
            loadAwardId: Guid.CreateVersion7(),
            ownerAccountId: Guid.CreateVersion7(),
            ownerWalletId: Guid.CreateVersion7(),
            confirmedByActorUserId: Guid.CreateVersion7(),
            freightAmount: 12_000m,
            ownerFeeAmount: 600m,
            providerCommissionAmount: 960m,
            currencyCode: "sar",
            settingsSnapshotVersion: 1,
            ownerCommissionRateSnapshot: 0.05m,
            providerCommissionRateSnapshot: 0.08m,
            holdLedgerCommitId: Guid.CreateVersion7(),
            idempotencyKey: "escrow-hold-1",
            nowUtc: Now);

        Assert.True(createRes.IsSuccess);
        var escrow = createRes.Value!;
        Assert.Equal("ActiveEscrowHeld", escrow.OperationStage);
        Assert.Equal("SAR", escrow.CurrencyCode);
        Assert.Equal(12_600m, escrow.TotalHoldAmount);

        var sagaId = Guid.CreateVersion7();
        Assert.True(escrow.MarkCompensationPending(sagaId, "AWARD_PERSISTENCE_CONFLICT", Now.AddSeconds(5)).IsSuccess);
        Assert.Equal("CompensationPending", escrow.OperationStage);
        Assert.Equal(sagaId, escrow.CompensationSagaId);

        var compCommitId = Guid.CreateVersion7();
        Assert.True(escrow.MarkCompensated(compCommitId, Guid.CreateVersion7(), "Auto-compensated", Now.AddSeconds(10)).IsSuccess);
        Assert.Equal("Compensated", escrow.OperationStage);
        Assert.Equal(compCommitId, escrow.CompensationLedgerCommitId);
    }

    [Fact]
    public void EscrowOperation_MarkDispositionCompleted_RequiresLedgerCommitForTerminalStages()
    {
        var escrow = EscrowOperation.CreateActiveAwardHold(
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            Guid.CreateVersion7(), 5_000m, 250m, 250m, "SAR", 1, 0.05m, 0.05m,
            Guid.CreateVersion7(), "escrow-disp-1", Now).Value!;

        var missingCommit = escrow.MarkDispositionCompleted(
            dispositionOperationId: Guid.CreateVersion7(),
            finalStage: "RefundedToOwner",
            settledLedgerCommitId: null,
            reversalRequestId: Guid.CreateVersion7(),
            disputeId: null,
            settledByActorUserId: Guid.CreateVersion7(),
            notes: "Refund approved",
            nowUtc: Now.AddMinutes(10));
        Assert.False(missingCommit.IsSuccess);
        Assert.Equal("Finance.Escrow.MissingSettledCommit", missingCommit.Error!.Code);

        var ok = escrow.MarkDispositionCompleted(
            dispositionOperationId: Guid.CreateVersion7(),
            finalStage: "RefundedToOwner",
            settledLedgerCommitId: Guid.CreateVersion7(),
            reversalRequestId: Guid.CreateVersion7(),
            disputeId: null,
            settledByActorUserId: Guid.CreateVersion7(),
            notes: "Refund posted to ledger",
            nowUtc: Now.AddMinutes(10));
        Assert.True(ok.IsSuccess);
        Assert.Equal("RefundedToOwner", escrow.OperationStage);
    }

    [Fact]
    public void CompensationSaga_RetriesWithBackoff_EscalatesToManualReview_AndSupportsAdminRetry()
    {
        var saga = CompensationSaga.CreateQueued(maxAttempts: 2, Now);
        Assert.Equal("Queued", saga.SagaStatus);

        // Acquire lease for attempt 1
        Assert.True(saga.TryAcquireLease("worker-1", TimeSpan.FromMinutes(2), Now));
        Assert.Equal("Processing", saga.SagaStatus);

        // Attempt 1 fails transiently -> RetryScheduled
        var a1 = saga.RecordFailure("Initial", "worker-1", isTransient: true, "DB_TIMEOUT", "Transient timeout", Now, Now.AddSeconds(2));
        Assert.Equal("RetryScheduled", saga.SagaStatus);
        Assert.Equal("RetryableFailure", a1.AttemptOutcome);
        Assert.NotNull(saga.NextRetryAtUtc);
        Assert.False(saga.TryAcquireLease("worker-1", TimeSpan.FromMinutes(2), Now.AddSeconds(3)));

        // Attempt 2 at NextRetryAtUtc fails -> MaxAttempts reached -> ManualReview
        var retryAt = saga.NextRetryAtUtc!.Value;
        Assert.True(saga.TryAcquireLease("worker-2", TimeSpan.FromMinutes(2), retryAt));
        var a2 = saga.RecordFailure("AutomaticRetry", "worker-2", isTransient: true, "LEDGER_LOCK", "Deadlock", retryAt, retryAt.AddSeconds(1));
        Assert.Equal("ManualReview", saga.SagaStatus);
        Assert.Equal("PermanentFailure", a2.AttemptOutcome);
        Assert.Equal("LEDGER_LOCK", saga.EscalationReasonCode);
        Assert.Equal(2, saga.Attempts.Count);

        // Admin schedules manual retry -> RetryScheduled with MaxAttempts incremented
        var adminId = Guid.CreateVersion7();
        var retryRes = saga.ScheduleAdminRetry(adminId, "Retrying after ledger lock cleared.", retryAt.AddMinutes(5));
        Assert.True(retryRes.IsSuccess);
        Assert.Equal("RetryScheduled", saga.SagaStatus);
        Assert.Equal(3, saga.MaxAttempts);
        Assert.Equal("Retry", saga.AdminResolutionCode);

        // Final attempt succeeds -> Completed
        Assert.True(saga.TryAcquireLease("worker-3", TimeSpan.FromMinutes(2), retryAt.AddMinutes(5)));
        var a3 = saga.RecordSuccess("AdminRetry", "worker-3", retryAt.AddMinutes(5), retryAt.AddMinutes(5).AddSeconds(1));
        Assert.Equal("Completed", saga.SagaStatus);
        Assert.Equal("Succeeded", a3.AttemptOutcome);
        Assert.NotNull(saga.CompletedAtUtc);
    }

    [Fact]
    public void FinanceOutboxMessage_PublishAndDeadLetterRequeueGuard()
    {
        var msg = FinanceOutboxMessage.CreatePending(
            eventType: "EscrowCompensationRequestedV1",
            sourceOperationType: "CompensationSaga",
            sourceOperationId: Guid.CreateVersion7(),
            payloadJson: "{\"sagaId\":\"123\"}",
            nowUtc: Now);

        Assert.Equal("Pending", msg.MessageStatus);

        // Cannot requeue a Pending message (only DeadLetter is eligible).
        var invalidRequeue = msg.RequeueDeadLetter(Now.AddMinutes(1));
        Assert.False(invalidRequeue.IsSuccess);
        Assert.Equal(ErrorKind.Conflict, invalidRequeue.Error!.Kind);

        msg.MarkPublished("outbox-worker-1", Now.AddMinutes(2));
        Assert.Equal("Published", msg.MessageStatus);
        Assert.NotNull(msg.PublishedAtUtc);
    }
}

