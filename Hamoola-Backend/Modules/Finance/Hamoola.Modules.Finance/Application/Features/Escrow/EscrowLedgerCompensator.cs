using System.Text.Json;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Domain.Escrow;

namespace Hamoola.Modules.Finance.Application.Features.Escrow;

/// <summary>
/// Shared, idempotent escrow ledger reversal helper invoked both inline during award rollback
/// and asynchronously by <c>FinanceSagaAndOutboxWorker</c> when retrying due compensation sagas.
/// </summary>
internal sealed class EscrowLedgerCompensator(
    IFinanceDbContext db,
    DoubleEntryLedgerService ledgerService,
    TimeProvider timeProvider)
{
    private static readonly HashSet<string> TerminalStages = new(StringComparer.Ordinal)
    {
        "Compensated",
        "RefundedToOwner",
        "ReleasedToProvider",
        "SplitSettled",
        "Dispositioned",
    };

    public static bool IsTerminalStage(string? stage)
        => stage is not null && TerminalStages.Contains(stage);

    /// <summary>
    /// Executes one tracked compensation attempt against <see cref="DoubleEntryLedgerService"/>
    /// using the deterministic idempotency key <c>escrow-comp:{escrowOperationId}</c>.
    /// Caller is responsible for calling <c>db.SaveChangesAsync</c>.
    /// </summary>
    public async Task<SagaExecutionAttempt> ExecuteAttemptAsync(
        CompensationSaga saga,
        EscrowOperation escrow,
        string trigger,
        string workerId,
        Guid actorUserId,
        string reasonNotes,
        DateTimeOffset startedAtUtc,
        CancellationToken ct = default)
    {
        if (IsTerminalStage(escrow.OperationStage))
        {
            var finished = timeProvider.GetUtcNow();
            var alreadyDone = saga.RecordSuccess(trigger, workerId, startedAtUtc, finished);
            db.SagaExecutionAttempts.Add(alreadyDone);
            return alreadyDone;
        }

        if (!escrow.HoldLedgerCommitId.HasValue)
        {
            var finished = timeProvider.GetUtcNow();
            var missingHold = saga.RecordFailure(
                trigger,
                workerId,
                isTransient: false,
                failureCode: "ESCROW_HOLD_COMMIT_MISSING",
                failureMessage: $"Escrow {escrow.EscrowOperationId} has no HoldLedgerCommitId to reverse.",
                startedAtUtc,
                finished);
            db.SagaExecutionAttempts.Add(missingHold);
            return missingHold;
        }

        var effectiveActorId = actorUserId != Guid.Empty
            ? actorUserId
            : (escrow.ConfirmedByActorUserId ?? escrow.OwnerAccountId);

        var notes = string.IsNullOrWhiteSpace(reasonNotes)
            ? (escrow.LastFailureCode ?? "ESCROW_COMPENSATION")
            : reasonNotes.Trim();

        var ownerWalletRes = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            escrow.OwnerAccountId,
            escrow.CurrencyCode,
            effectiveActorId,
            ct);

        if (!ownerWalletRes.IsSuccess)
        {
            var failedAttempt = saga.RecordFailure(
                trigger,
                workerId,
                isTransient: IsTransientError(ownerWalletRes.Error!),
                failureCode: ownerWalletRes.Error!.Code,
                failureMessage: ownerWalletRes.Error.Code,
                startedAtUtc,
                timeProvider.GetUtcNow());
            db.SagaExecutionAttempts.Add(failedAttempt);
            return failedAttempt;
        }

        var (_, ownerLedger) = ownerWalletRes.Value!;
        var compCommitRes = await ledgerService.PostBalancedCommitAsync(new PostLedgerCommitCommand(
            IdempotencyScope: "EscrowCompensation",
            IdempotencyKey: $"escrow-comp:{escrow.EscrowOperationId:N}",
            SourceOperationType: "CompensationSaga",
            SourceOperationId: saga.CompensationSagaId,
            CommitType: "EscrowCompensation",
            CurrencyCode: escrow.CurrencyCode,
            CreatedByActorUserId: effectiveActorId,
            Notes: notes,
            Lines:
            [
                new PostLedgerLineCommand(ownerLedger.LedgerAccountId, "Held", "Debit", escrow.TotalHoldAmount, "Compensating debit from held escrow"),
                new PostLedgerLineCommand(ownerLedger.LedgerAccountId, "Available", "Credit", escrow.TotalHoldAmount, "Compensating refund to owner available balance"),
            ],
            ReversesLedgerCommitId: escrow.HoldLedgerCommitId,
            AllowDebitWhenFrozen: true), ct);

        var nowUtc = timeProvider.GetUtcNow();
        if (!compCommitRes.IsSuccess)
        {
            var failedAttempt = saga.RecordFailure(
                trigger,
                workerId,
                isTransient: IsTransientError(compCommitRes.Error!),
                failureCode: compCommitRes.Error!.Code,
                failureMessage: compCommitRes.Error.Code,
                startedAtUtc,
                nowUtc);
            db.SagaExecutionAttempts.Add(failedAttempt);
            return failedAttempt;
        }

        var markRes = escrow.MarkCompensated(compCommitRes.Value!.LedgerCommitId, effectiveActorId, notes, nowUtc);
        if (!markRes.IsSuccess)
        {
            var failedAttempt = saga.RecordFailure(
                trigger,
                workerId,
                isTransient: false,
                failureCode: markRes.Error!.Code,
                failureMessage: markRes.Error.Code,
                startedAtUtc,
                nowUtc);
            db.SagaExecutionAttempts.Add(failedAttempt);
            return failedAttempt;
        }

        var okAttempt = saga.RecordSuccess(trigger, workerId, startedAtUtc, nowUtc);
        db.SagaExecutionAttempts.Add(okAttempt);
        db.OutboxMessages.Add(FinanceOutboxMessage.CreatePending(
            eventType: "Finance.EscrowCompensationCompletedV1",
            sourceOperationType: "CompensationSaga",
            sourceOperationId: saga.CompensationSagaId,
            payloadJson: JsonSerializer.Serialize(new
            {
                compensationSagaId = saga.CompensationSagaId,
                escrowOperationId = escrow.EscrowOperationId,
                compensationLedgerCommitId = compCommitRes.Value.LedgerCommitId,
                completedByWorkerId = workerId,
                trigger,
                completedAtUtc = nowUtc,
            }),
            nowUtc: nowUtc));

        return okAttempt;
    }

    private static bool IsTransientError(DomainError error)
        => error.Kind is ErrorKind.Conflict;
}
