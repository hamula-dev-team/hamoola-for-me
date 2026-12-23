using System.Text.Json;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Domain.Escrow;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Features.Escrow;

/// <summary>
/// Cross-module implementation of <see cref="IFinanceEscrowGateway"/> backed by
/// <see cref="DoubleEntryLedgerService"/>, <c>finance.escrow_operations</c>,
/// <c>finance.escrow_disposition_operations</c>, <c>finance.compensation_sagas</c>, and <c>finance.outbox_messages</c>.
/// </summary>
internal sealed class FinanceEscrowGateway(
    IFinanceDbContext db,
    DoubleEntryLedgerService ledgerService,
    TimeProvider timeProvider) : IFinanceEscrowGateway
{
    public async Task<Result<AwardEscrowHoldResult>> ExecuteAwardEscrowHoldAsync(
        ExecuteAwardEscrowHoldCommand command,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(command.IdempotencyKey))
        {
            return Result<AwardEscrowHoldResult>.Failure(
                new DomainError("Finance.Escrow.IdempotencyRequired", ErrorKind.Validation));
        }

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(command.CurrencyCode);
        if (normalizedCurrency is null)
        {
            return Result<AwardEscrowHoldResult>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var key = command.IdempotencyKey.Trim();
        var existingByIdem = await db.EscrowOperations
            .FirstOrDefaultAsync(x => x.OwnerAccountId == command.OwnerAccountId && x.IdempotencyKey == key, ct);

        if (existingByIdem is not null && existingByIdem.OperationStage == "ActiveEscrowHeld" && existingByIdem.HoldLedgerCommitId.HasValue)
        {
            return Result<AwardEscrowHoldResult>.Success(new AwardEscrowHoldResult(
                existingByIdem.EscrowOperationId,
                existingByIdem.HoldLedgerCommitId.Value,
                existingByIdem.TotalHoldAmount,
                existingByIdem.CurrencyCode,
                existingByIdem.HeldAtUtc ?? existingByIdem.CreatedAtUtc));
        }

        var nowUtc = timeProvider.GetUtcNow();

        // 1. Promote an existing PublishPreHold (InstantBook) when present.
        if (command.ExistingPreHoldOperationId.HasValue)
        {
            var preHold = await db.EscrowOperations
                .FirstOrDefaultAsync(x => x.EscrowOperationId == command.ExistingPreHoldOperationId.Value, ct);

            if (preHold is null)
            {
                return Result<AwardEscrowHoldResult>.Failure(
                    new DomainError("Finance.Escrow.PreHoldNotFound", ErrorKind.NotFound));
            }

            if (preHold.OperationStage == "ActiveEscrowHeld" && preHold.LoadAwardId == command.LoadAwardId && preHold.HoldLedgerCommitId.HasValue)
            {
                return Result<AwardEscrowHoldResult>.Success(new AwardEscrowHoldResult(
                    preHold.EscrowOperationId,
                    preHold.HoldLedgerCommitId.Value,
                    preHold.TotalHoldAmount,
                    preHold.CurrencyCode,
                    preHold.HeldAtUtc ?? nowUtc));
            }

            var promoteRes = preHold.PromotePreHoldToActiveAward(command.LoadAwardId, command.ConfirmedByActorUserId, nowUtc);
            if (!promoteRes.IsSuccess)
            {
                return Result<AwardEscrowHoldResult>.Failure(promoteRes.Error!);
            }

            db.OutboxMessages.Add(FinanceOutboxMessage.CreatePending(
                eventType: "Finance.EscrowHoldPromotedV1",
                sourceOperationType: "EscrowOperation",
                sourceOperationId: preHold.EscrowOperationId,
                payloadJson: JsonSerializer.Serialize(new
                {
                    escrowOperationId = preHold.EscrowOperationId,
                    loadId = preHold.LoadId,
                    loadAwardId = command.LoadAwardId,
                    totalHoldAmount = preHold.TotalHoldAmount,
                    currencyCode = preHold.CurrencyCode,
                    promotedAtUtc = nowUtc,
                }),
                nowUtc: nowUtc));

            await db.SaveChangesAsync(ct);

            return Result<AwardEscrowHoldResult>.Success(new AwardEscrowHoldResult(
                preHold.EscrowOperationId,
                preHold.HoldLedgerCommitId!.Value,
                preHold.TotalHoldAmount,
                preHold.CurrencyCode,
                preHold.HeldAtUtc ?? nowUtc));
        }

        // 2. Fresh 100% EscrowHold on OpenBidding / un-preheld award.
        var totalHoldAmount = decimal.Round(command.FreightAmount + command.OwnerFeeAmount, 4, MidpointRounding.AwayFromZero);
        if (command.FreightAmount <= 0m || command.OwnerFeeAmount < 0m || totalHoldAmount <= 0m)
        {
            return Result<AwardEscrowHoldResult>.Failure(
                new DomainError("Finance.Escrow.InvalidAmounts", ErrorKind.Validation));
        }

        var walletRes = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            command.OwnerAccountId,
            normalizedCurrency,
            command.ConfirmedByActorUserId,
            ct);
        if (!walletRes.IsSuccess)
        {
            return Result<AwardEscrowHoldResult>.Failure(walletRes.Error!);
        }

        var (ownerWallet, ownerLedgerAccount) = walletRes.Value!;
        if (ownerWallet.AvailableBalance < totalHoldAmount)
        {
            return Result<AwardEscrowHoldResult>.Failure(
                new DomainError("Finance.Wallets.InsufficientAvailableBalance", ErrorKind.Unprocessable));
        }

        var escrowOperationId = Guid.CreateVersion7();

        // Double-entry hold within owner's wallet: Debit Available, Credit Held.
        var commitRes = await ledgerService.PostBalancedCommitAsync(new PostLedgerCommitCommand(
            IdempotencyScope: "EscrowHold",
            IdempotencyKey: $"escrow-hold:{command.OwnerAccountId:N}:{key}",
            SourceOperationType: "EscrowOperation",
            SourceOperationId: escrowOperationId,
            CommitType: "EscrowHold",
            CurrencyCode: normalizedCurrency,
            CreatedByActorUserId: command.ConfirmedByActorUserId,
            Notes: $"100% award escrow hold for load {command.LoadId} / award {command.LoadAwardId}",
            Lines:
            [
                new PostLedgerLineCommand(ownerLedgerAccount.LedgerAccountId, "Available", "Debit", totalHoldAmount, "Escrow hold debit from available balance"),
                new PostLedgerLineCommand(ownerLedgerAccount.LedgerAccountId, "Held", "Credit", totalHoldAmount, "Escrow hold credit into held bucket"),
            ]), ct);

        if (!commitRes.IsSuccess)
        {
            return Result<AwardEscrowHoldResult>.Failure(commitRes.Error!);
        }

        var createdEscrow = EscrowOperation.CreateActiveAwardHold(
            escrowOperationId: escrowOperationId,
            loadId: command.LoadId,
            publishingCycleId: command.PublishingCycleId,
            loadAwardId: command.LoadAwardId,
            ownerAccountId: command.OwnerAccountId,
            ownerWalletId: ownerWallet.WalletId,
            confirmedByActorUserId: command.ConfirmedByActorUserId,
            freightAmount: command.FreightAmount,
            ownerFeeAmount: command.OwnerFeeAmount,
            providerCommissionAmount: command.ProviderCommissionAmount,
            currencyCode: normalizedCurrency,
            settingsSnapshotVersion: command.SettingsSnapshotVersion,
            ownerCommissionRateSnapshot: command.OwnerCommissionRateSnapshot,
            providerCommissionRateSnapshot: command.ProviderCommissionRateSnapshot,
            holdLedgerCommitId: commitRes.Value!.LedgerCommitId,
            idempotencyKey: key,
            nowUtc: nowUtc);

        if (!createdEscrow.IsSuccess)
        {
            return Result<AwardEscrowHoldResult>.Failure(createdEscrow.Error!);
        }

        db.EscrowOperations.Add(createdEscrow.Value!);
        db.OutboxMessages.Add(FinanceOutboxMessage.CreatePending(
            eventType: "Finance.EscrowHoldConfirmedV1",
            sourceOperationType: "EscrowOperation",
            sourceOperationId: createdEscrow.Value!.EscrowOperationId,
            payloadJson: JsonSerializer.Serialize(new
            {
                escrowOperationId = createdEscrow.Value!.EscrowOperationId,
                loadId = command.LoadId,
                loadAwardId = command.LoadAwardId,
                holdLedgerCommitId = commitRes.Value!.LedgerCommitId,
                totalHoldAmount = createdEscrow.Value!.TotalHoldAmount,
                currencyCode = normalizedCurrency,
                heldAtUtc = nowUtc,
            }),
            nowUtc: nowUtc));

        await db.SaveChangesAsync(ct);

        return Result<AwardEscrowHoldResult>.Success(new AwardEscrowHoldResult(
            createdEscrow.Value!.EscrowOperationId,
            commitRes.Value!.LedgerCommitId,
            createdEscrow.Value!.TotalHoldAmount,
            normalizedCurrency,
            nowUtc));
    }

    public async Task<Result<EscrowDispositionResult>> CreateEscrowDispositionAsync(
        CreateEscrowDispositionCommand command,
        CancellationToken ct = default)
    {
        var existing = await db.EscrowDispositionOperations
            .FirstOrDefaultAsync(
                x => x.SourceDecisionType == command.SourceDecisionType
                  && x.SourceDecisionId == command.SourceDecisionId,
                ct);

        if (existing is not null)
        {
            return Result<EscrowDispositionResult>.Success(new EscrowDispositionResult(
                existing.DispositionOperationId,
                existing.DispositionStatus,
                existing.LedgerCommitId,
                existing.CompletedAtUtc));
        }

        var escrow = await db.EscrowOperations
            .FirstOrDefaultAsync(x => x.EscrowOperationId == command.EscrowOperationId, ct);

        if (escrow is null)
        {
            return Result<EscrowDispositionResult>.Failure(
                new DomainError("Finance.Escrow.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var dispositionRes = EscrowDispositionOperation.Create(
            escrowOperationId: escrow.EscrowOperationId,
            loadId: command.LoadId,
            loadAwardId: command.LoadAwardId,
            sourceDecisionType: command.SourceDecisionType,
            sourceDecisionId: command.SourceDecisionId,
            dispositionType: command.DispositionType,
            currencyCode: command.CurrencyCode,
            totalEscrowAmount: escrow.TotalHoldAmount,
            ownerRefundAmount: command.OwnerRefundAmount,
            providerPayoutAmount: command.ProviderPayoutAmount,
            platformFeeRetainedAmount: command.PlatformFeeRetainedAmount,
            decidedBySuperAdminUserId: command.DecidedBySuperAdminUserId,
            decisionNotes: command.DecisionNotes,
            nowUtc: nowUtc);

        if (!dispositionRes.IsSuccess)
        {
            return Result<EscrowDispositionResult>.Failure(dispositionRes.Error!);
        }

        var disposition = dispositionRes.Value!;
        Guid? ledgerCommitId = null;

        if (disposition.DispositionType != "NoFinancialImpact")
        {
            var totalDisbursed = disposition.OwnerRefundAmount
                + disposition.ProviderPayoutAmount
                + disposition.PlatformFeeRetainedAmount;

            if (totalDisbursed <= 0m)
            {
                return Result<EscrowDispositionResult>.Failure(
                    new DomainError("Finance.Escrow.InvalidDispositionAmounts", ErrorKind.Unprocessable));
            }

            var ownerWalletRes = await ledgerService.EnsureWalletWithLedgerAccountAsync(
                escrow.OwnerAccountId,
                disposition.CurrencyCode,
                command.DecidedBySuperAdminUserId,
                ct);
            if (!ownerWalletRes.IsSuccess)
            {
                return Result<EscrowDispositionResult>.Failure(ownerWalletRes.Error!);
            }

            var (ownerWallet, ownerLedger) = ownerWalletRes.Value!;
            var lines = new List<PostLedgerLineCommand>
            {
                new(ownerLedger.LedgerAccountId, "Held", "Debit", totalDisbursed, "Release held escrow for SuperAdmin disposition"),
            };

            if (disposition.OwnerRefundAmount > 0m)
            {
                lines.Add(new PostLedgerLineCommand(
                    ownerLedger.LedgerAccountId,
                    "Available",
                    "Credit",
                    disposition.OwnerRefundAmount,
                    "Refund to load owner available balance"));
                disposition.AddAllocation("LoadOwner", escrow.OwnerAccountId, ownerWallet.WalletId, disposition.OwnerRefundAmount, nowUtc);
            }

            if (disposition.ProviderPayoutAmount > 0m)
            {
                if (!command.WinningProviderAccountId.HasValue)
                {
                    return Result<EscrowDispositionResult>.Failure(
                        new DomainError("Finance.Escrow.ProviderAccountRequired", ErrorKind.Validation));
                }

                var providerWalletRes = await ledgerService.EnsureWalletWithLedgerAccountAsync(
                    command.WinningProviderAccountId.Value,
                    disposition.CurrencyCode,
                    command.DecidedBySuperAdminUserId,
                    ct);
                if (!providerWalletRes.IsSuccess)
                {
                    return Result<EscrowDispositionResult>.Failure(providerWalletRes.Error!);
                }

                var (providerWallet, providerLedger) = providerWalletRes.Value!;
                lines.Add(new PostLedgerLineCommand(
                    providerLedger.LedgerAccountId,
                    "Available",
                    "Credit",
                    disposition.ProviderPayoutAmount,
                    "Disposition payout to winning provider"));
                disposition.AddAllocation("WinningProvider", command.WinningProviderAccountId.Value, providerWallet.WalletId, disposition.ProviderPayoutAmount, nowUtc);
            }

            if (disposition.PlatformFeeRetainedAmount > 0m)
            {
                var platformAccountRes = await ledgerService.EnsureSystemLedgerAccountAsync(
                    DoubleEntryLedgerService.PlatformFeeRevenueCode,
                    "Platform Fee Revenue",
                    disposition.CurrencyCode,
                    "Credit",
                    command.DecidedBySuperAdminUserId,
                    ct);
                if (!platformAccountRes.IsSuccess)
                {
                    return Result<EscrowDispositionResult>.Failure(platformAccountRes.Error!);
                }

                lines.Add(new PostLedgerLineCommand(
                    platformAccountRes.Value!.LedgerAccountId,
                    "NotApplicable",
                    "Credit",
                    disposition.PlatformFeeRetainedAmount,
                    "Platform commission/cancellation fee retained"));
                disposition.AddAllocation("PlatformFeeRevenue", null, null, disposition.PlatformFeeRetainedAmount, nowUtc);
            }

            var commitRes = await ledgerService.PostBalancedCommitAsync(new PostLedgerCommitCommand(
                IdempotencyScope: "EscrowDisposition",
                IdempotencyKey: $"escrow-disp:{disposition.SourceDecisionType}:{disposition.SourceDecisionId:N}",
                SourceOperationType: "EscrowDispositionOperation",
                SourceOperationId: disposition.DispositionOperationId,
                CommitType: "EscrowDisposition",
                CurrencyCode: disposition.CurrencyCode,
                CreatedByActorUserId: command.DecidedBySuperAdminUserId,
                Notes: disposition.DecisionNotes,
                Lines: lines,
                AllowDebitWhenFrozen: true), ct);

            if (!commitRes.IsSuccess)
            {
                return Result<EscrowDispositionResult>.Failure(commitRes.Error!);
            }

            ledgerCommitId = commitRes.Value!.LedgerCommitId;
        }

        disposition.MarkCompleted(ledgerCommitId, nowUtc);

        var finalEscrowStage = disposition.DispositionType switch
        {
            "NoFinancialImpact" => "ActiveEscrowHeld",
            "FullRefundToOwner" => "RefundedToOwner",
            "FullReleaseToProvider" => "ReleasedToProvider",
            _ => "SplitSettled",
        };

        var markRes = escrow.MarkDispositionCompleted(
            dispositionOperationId: disposition.DispositionOperationId,
            finalStage: finalEscrowStage,
            settledLedgerCommitId: ledgerCommitId,
            reversalRequestId: command.SourceDecisionType == "LoadReversalRequest" ? command.SourceDecisionId : null,
            disputeId: command.SourceDecisionType == "LoadDispute" ? command.SourceDecisionId : null,
            settledByActorUserId: command.DecidedBySuperAdminUserId,
            notes: command.DecisionNotes,
            nowUtc: nowUtc);

        if (!markRes.IsSuccess)
        {
            return Result<EscrowDispositionResult>.Failure(markRes.Error!);
        }

        db.EscrowDispositionOperations.Add(disposition);
        db.OutboxMessages.Add(FinanceOutboxMessage.CreatePending(
            eventType: "Finance.EscrowDispositionCompletedV1",
            sourceOperationType: "EscrowDispositionOperation",
            sourceOperationId: disposition.DispositionOperationId,
            payloadJson: JsonSerializer.Serialize(new
            {
                dispositionOperationId = disposition.DispositionOperationId,
                escrowOperationId = escrow.EscrowOperationId,
                loadId = command.LoadId,
                loadAwardId = command.LoadAwardId,
                dispositionType = disposition.DispositionType,
                ledgerCommitId,
                completedAtUtc = nowUtc,
            }),
            nowUtc: nowUtc));

        await db.SaveChangesAsync(ct);

        return Result<EscrowDispositionResult>.Success(new EscrowDispositionResult(
            disposition.DispositionOperationId,
            disposition.DispositionStatus,
            disposition.LedgerCommitId,
            disposition.CompletedAtUtc));
    }

    public async Task<Result> TriggerEscrowCompensationAsync(
        TriggerEscrowCompensationCommand command,
        CancellationToken ct = default)
    {
        var escrow = await db.EscrowOperations
            .FirstOrDefaultAsync(x => x.EscrowOperationId == command.EscrowOperationId, ct);

        if (escrow is null)
        {
            return Result.Failure(new DomainError("Finance.Escrow.NotFound", ErrorKind.NotFound));
        }

        if (escrow.OperationStage == "Compensated")
        {
            return Result.Success();
        }

        var nowUtc = timeProvider.GetUtcNow();
        var saga = CompensationSaga.CreateQueued(maxAttempts: 5, nowUtc);
        var pendingRes = escrow.MarkCompensationPending(saga.CompensationSagaId, command.FailureCode, nowUtc);
        if (!pendingRes.IsSuccess)
        {
            return pendingRes;
        }

        db.CompensationSagas.Add(saga);

        // Execute immediate initial compensation attempt inside saga tracking.
        saga.TryAcquireLease("inline-award-compensator", TimeSpan.FromMinutes(2), nowUtc);
        var ownerWalletRes = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            escrow.OwnerAccountId,
            escrow.CurrencyCode,
            command.RequestedByActorUserId,
            ct);

        if (ownerWalletRes.IsSuccess)
        {
            var (_, ownerLedger) = ownerWalletRes.Value!;
            var compCommitRes = await ledgerService.PostBalancedCommitAsync(new PostLedgerCommitCommand(
                IdempotencyScope: "EscrowCompensation",
                IdempotencyKey: $"escrow-comp:{escrow.EscrowOperationId:N}",
                SourceOperationType: "CompensationSaga",
                SourceOperationId: saga.CompensationSagaId,
                CommitType: "EscrowCompensation",
                CurrencyCode: escrow.CurrencyCode,
                CreatedByActorUserId: command.RequestedByActorUserId,
                Notes: string.IsNullOrWhiteSpace(command.ReasonNotes) ? command.FailureCode : command.ReasonNotes.Trim(),
                Lines:
                [
                    new PostLedgerLineCommand(ownerLedger.LedgerAccountId, "Held", "Debit", escrow.TotalHoldAmount, "Compensating debit from held escrow"),
                    new PostLedgerLineCommand(ownerLedger.LedgerAccountId, "Available", "Credit", escrow.TotalHoldAmount, "Compensating refund to owner available balance"),
                ],
                ReversesLedgerCommitId: escrow.HoldLedgerCommitId,
                AllowDebitWhenFrozen: true), ct);

            if (compCommitRes.IsSuccess)
            {
                escrow.MarkCompensated(compCommitRes.Value!.LedgerCommitId, command.RequestedByActorUserId, command.ReasonNotes, nowUtc);
                var attempt = saga.RecordSuccess("Initial", "inline-award-compensator", nowUtc, nowUtc);
                db.SagaExecutionAttempts.Add(attempt);
            }
            else
            {
                var attempt = saga.RecordFailure(
                    "Initial",
                    "inline-award-compensator",
                    isTransient: true,
                    compCommitRes.Error!.Code,
                    compCommitRes.Error.Code,
                    nowUtc,
                    nowUtc);
                db.SagaExecutionAttempts.Add(attempt);
            }
        }
        else
        {
            var attempt = saga.RecordFailure(
                "Initial",
                "inline-award-compensator",
                isTransient: true,
                ownerWalletRes.Error!.Code,
                ownerWalletRes.Error.Code,
                nowUtc,
                nowUtc);
            db.SagaExecutionAttempts.Add(attempt);
        }

        db.OutboxMessages.Add(FinanceOutboxMessage.CreatePending(
            eventType: "Finance.EscrowCompensationTriggeredV1",
            sourceOperationType: "CompensationSaga",
            sourceOperationId: saga.CompensationSagaId,
            payloadJson: JsonSerializer.Serialize(new
            {
                compensationSagaId = saga.CompensationSagaId,
                escrowOperationId = escrow.EscrowOperationId,
                sagaStatus = saga.SagaStatus,
                escrowStage = escrow.OperationStage,
                failureCode = command.FailureCode,
                occurredAtUtc = nowUtc,
            }),
            nowUtc: nowUtc));

        await db.SaveChangesAsync(ct);
        return Result.Success();
    }
}
