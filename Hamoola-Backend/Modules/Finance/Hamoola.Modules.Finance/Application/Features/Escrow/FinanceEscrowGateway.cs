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
    EscrowLedgerCompensator compensator,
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

            if (preHold.LoadId != command.LoadId || preHold.OwnerAccountId != command.OwnerAccountId)
            {
                return Result<AwardEscrowHoldResult>.Failure(
                    new DomainError("Finance.Escrow.PreHoldMismatch", ErrorKind.Conflict));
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

        if (EscrowLedgerCompensator.IsTerminalStage(escrow.OperationStage))
        {
            return Result.Success();
        }

        var nowUtc = timeProvider.GetUtcNow();
        CompensationSaga saga;
        if (escrow.CompensationSagaId.HasValue)
        {
            var existingSaga = await db.CompensationSagas
                .FirstOrDefaultAsync(x => x.CompensationSagaId == escrow.CompensationSagaId.Value, ct);
            if (existingSaga is not null && existingSaga.SagaStatus == "Completed")
            {
                return Result.Success();
            }

            saga = existingSaga ?? CompensationSaga.CreateQueued(maxAttempts: 5, nowUtc);
            if (existingSaga is null)
            {
                db.CompensationSagas.Add(saga);
            }
        }
        else
        {
            saga = CompensationSaga.CreateQueued(maxAttempts: 5, nowUtc);
            db.CompensationSagas.Add(saga);
        }

        var pendingRes = escrow.MarkCompensationPending(saga.CompensationSagaId, command.FailureCode, nowUtc);
        if (!pendingRes.IsSuccess)
        {
            return pendingRes;
        }

        // Execute immediate initial compensation attempt using the shared idempotent compensator.
        if (saga.TryAcquireLease("inline-award-compensator", TimeSpan.FromMinutes(2), nowUtc))
        {
            await compensator.ExecuteAttemptAsync(
                saga,
                escrow,
                trigger: "Initial",
                workerId: "inline-award-compensator",
                actorUserId: command.RequestedByActorUserId,
                reasonNotes: command.ReasonNotes,
                startedAtUtc: nowUtc,
                ct: ct);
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

    public async Task<Result<PublishPreHoldResult>> CreatePublishPreHoldAsync(
        CreatePublishPreHoldCommand command,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(command.IdempotencyKey))
        {
            return Result<PublishPreHoldResult>.Failure(
                new DomainError("Finance.Escrow.IdempotencyRequired", ErrorKind.Validation));
        }

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(command.CurrencyCode);
        if (normalizedCurrency is null)
        {
            return Result<PublishPreHoldResult>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var key = command.IdempotencyKey.Trim();
        var existingByIdem = await db.EscrowOperations
            .FirstOrDefaultAsync(x => x.OwnerAccountId == command.OwnerAccountId && x.IdempotencyKey == key, ct);
        if (existingByIdem is not null && existingByIdem.HoldLedgerCommitId.HasValue)
        {
            return Result<PublishPreHoldResult>.Success(new PublishPreHoldResult(
                existingByIdem.EscrowOperationId,
                existingByIdem.HoldLedgerCommitId.Value,
                existingByIdem.TotalHoldAmount,
                existingByIdem.CurrencyCode,
                existingByIdem.HeldAtUtc ?? existingByIdem.CreatedAtUtc));
        }

        var totalHoldAmount = decimal.Round(command.FreightAmount + command.OwnerFeeAmount, 4, MidpointRounding.AwayFromZero);
        if (command.FreightAmount <= 0m || command.OwnerFeeAmount < 0m || totalHoldAmount <= 0m)
        {
            return Result<PublishPreHoldResult>.Failure(
                new DomainError("Finance.Escrow.InvalidAmounts", ErrorKind.Validation));
        }

        var walletRes = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            command.OwnerAccountId,
            normalizedCurrency,
            command.ConfirmedByActorUserId,
            ct);
        if (!walletRes.IsSuccess)
        {
            return Result<PublishPreHoldResult>.Failure(walletRes.Error!);
        }

        var (ownerWallet, ownerLedgerAccount) = walletRes.Value!;
        if (ownerWallet.AvailableBalance < totalHoldAmount)
        {
            return Result<PublishPreHoldResult>.Failure(
                new DomainError("Finance.Wallets.InsufficientAvailableBalance", ErrorKind.Unprocessable));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var escrowOperationId = Guid.CreateVersion7();

        var commitRes = await ledgerService.PostBalancedCommitAsync(new PostLedgerCommitCommand(
            IdempotencyScope: "PublishPreHold",
            IdempotencyKey: $"publish-prehold:{command.OwnerAccountId:N}:{key}",
            SourceOperationType: "EscrowOperation",
            SourceOperationId: escrowOperationId,
            CommitType: "PublishPreHold",
            CurrencyCode: normalizedCurrency,
            CreatedByActorUserId: command.ConfirmedByActorUserId,
            Notes: $"InstantBook PublishPreHold for load {command.LoadId} / cycle {command.PublishingCycleId}",
            Lines:
            [
                new PostLedgerLineCommand(ownerLedgerAccount.LedgerAccountId, "Available", "Debit", totalHoldAmount, "Publish pre-hold debit from available balance"),
                new PostLedgerLineCommand(ownerLedgerAccount.LedgerAccountId, "Held", "Credit", totalHoldAmount, "Publish pre-hold credit into held bucket"),
            ]), ct);

        if (!commitRes.IsSuccess)
        {
            return Result<PublishPreHoldResult>.Failure(commitRes.Error!);
        }

        var createdPreHold = EscrowOperation.CreatePublishPreHold(
            escrowOperationId: escrowOperationId,
            loadId: command.LoadId,
            publishingCycleId: command.PublishingCycleId,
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

        if (!createdPreHold.IsSuccess)
        {
            return Result<PublishPreHoldResult>.Failure(createdPreHold.Error!);
        }

        db.EscrowOperations.Add(createdPreHold.Value!);
        db.OutboxMessages.Add(FinanceOutboxMessage.CreatePending(
            eventType: "Finance.PublishPreHoldCreatedV1",
            sourceOperationType: "EscrowOperation",
            sourceOperationId: escrowOperationId,
            payloadJson: JsonSerializer.Serialize(new
            {
                escrowOperationId,
                loadId = command.LoadId,
                publishingCycleId = command.PublishingCycleId,
                holdLedgerCommitId = commitRes.Value!.LedgerCommitId,
                totalHoldAmount,
                currencyCode = normalizedCurrency,
                heldAtUtc = nowUtc,
            }),
            nowUtc: nowUtc));

        await db.SaveChangesAsync(ct);

        return Result<PublishPreHoldResult>.Success(new PublishPreHoldResult(
            escrowOperationId,
            commitRes.Value!.LedgerCommitId,
            totalHoldAmount,
            normalizedCurrency,
            nowUtc));
    }

    public async Task<Result<ReleasePreHoldResult>> ReleasePublishPreHoldAsync(
        ReleasePublishPreHoldCommand command,
        CancellationToken ct = default)
    {
        var escrow = await db.EscrowOperations
            .FirstOrDefaultAsync(x => x.EscrowOperationId == command.EscrowOperationId, ct);
        if (escrow is null)
        {
            return Result<ReleasePreHoldResult>.Failure(
                new DomainError("Finance.Escrow.PreHoldNotFound", ErrorKind.NotFound));
        }

        if (escrow.OperationStage == "PreHoldReleased" && escrow.SettledLedgerCommitId.HasValue)
        {
            return Result<ReleasePreHoldResult>.Success(new ReleasePreHoldResult(
                escrow.EscrowOperationId,
                escrow.SettledLedgerCommitId.Value,
                escrow.TotalHoldAmount,
                escrow.CurrencyCode,
                escrow.SettledAtUtc ?? escrow.UpdatedAtUtc));
        }

        if (escrow.OperationStage != "PublishPreHold")
        {
            return Result<ReleasePreHoldResult>.Failure(
                new DomainError("Finance.Escrow.NotInPreHoldStage", ErrorKind.Conflict));
        }

        var walletRes = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            escrow.OwnerAccountId,
            escrow.CurrencyCode,
            command.RequestedByActorUserId,
            ct);
        if (!walletRes.IsSuccess)
        {
            return Result<ReleasePreHoldResult>.Failure(walletRes.Error!);
        }

        var (_, ownerLedger) = walletRes.Value!;
        var nowUtc = timeProvider.GetUtcNow();

        var commitRes = await ledgerService.PostBalancedCommitAsync(new PostLedgerCommitCommand(
            IdempotencyScope: "PublishPreHoldRelease",
            IdempotencyKey: $"publish-prehold-release:{escrow.EscrowOperationId:N}",
            SourceOperationType: "EscrowOperation",
            SourceOperationId: escrow.EscrowOperationId,
            CommitType: "PublishPreHoldRelease",
            CurrencyCode: escrow.CurrencyCode,
            CreatedByActorUserId: command.RequestedByActorUserId,
            Notes: string.IsNullOrWhiteSpace(command.ReasonNotes)
                ? $"Release PublishPreHold for load {escrow.LoadId}"
                : command.ReasonNotes.Trim(),
            Lines:
            [
                new PostLedgerLineCommand(ownerLedger.LedgerAccountId, "Held", "Debit", escrow.TotalHoldAmount, "Release publish pre-hold from held bucket"),
                new PostLedgerLineCommand(ownerLedger.LedgerAccountId, "Available", "Credit", escrow.TotalHoldAmount, "Return publish pre-hold to available balance"),
            ],
            AllowDebitWhenFrozen: true), ct);

        if (!commitRes.IsSuccess)
        {
            return Result<ReleasePreHoldResult>.Failure(commitRes.Error!);
        }

        var markRes = escrow.MarkPreHoldReleased(
            commitRes.Value!.LedgerCommitId,
            command.RequestedByActorUserId,
            command.ReasonNotes,
            nowUtc);
        if (!markRes.IsSuccess)
        {
            return Result<ReleasePreHoldResult>.Failure(markRes.Error!);
        }

        db.OutboxMessages.Add(FinanceOutboxMessage.CreatePending(
            eventType: "Finance.PublishPreHoldReleasedV1",
            sourceOperationType: "EscrowOperation",
            sourceOperationId: escrow.EscrowOperationId,
            payloadJson: JsonSerializer.Serialize(new
            {
                escrowOperationId = escrow.EscrowOperationId,
                loadId = escrow.LoadId,
                publishingCycleId = escrow.PublishingCycleId,
                releaseLedgerCommitId = commitRes.Value!.LedgerCommitId,
                releasedAmount = escrow.TotalHoldAmount,
                currencyCode = escrow.CurrencyCode,
                releasedAtUtc = nowUtc,
            }),
            nowUtc: nowUtc));

        await db.SaveChangesAsync(ct);

        return Result<ReleasePreHoldResult>.Success(new ReleasePreHoldResult(
            escrow.EscrowOperationId,
            commitRes.Value!.LedgerCommitId,
            escrow.TotalHoldAmount,
            escrow.CurrencyCode,
            nowUtc));
    }

    public async Task<Result> SetDisputeLockAsync(
        SetEscrowDisputeLockCommand command,
        CancellationToken ct = default)
    {
        var escrow = await db.EscrowOperations
            .FirstOrDefaultAsync(x => x.EscrowOperationId == command.EscrowOperationId, ct);
        if (escrow is null)
        {
            return Result.Failure(new DomainError("Finance.Escrow.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var lockRes = escrow.SetDisputeLock(
            command.IsLocked,
            command.DisputeId,
            command.ActorUserId,
            command.ReasonNotes,
            nowUtc);
        if (!lockRes.IsSuccess)
        {
            return lockRes;
        }

        db.OutboxMessages.Add(FinanceOutboxMessage.CreatePending(
            eventType: "Finance.EscrowDisputeLockChangedV1",
            sourceOperationType: "EscrowOperation",
            sourceOperationId: escrow.EscrowOperationId,
            payloadJson: JsonSerializer.Serialize(new
            {
                escrowOperationId = escrow.EscrowOperationId,
                loadId = escrow.LoadId,
                isDisputeLocked = escrow.IsDisputeLocked,
                disputeId = escrow.DisputeId,
                changedAtUtc = nowUtc,
            }),
            nowUtc: nowUtc));

        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result<ReleaseEscrowToProviderResult>> ReleaseEscrowToProviderAsync(
        ReleaseEscrowToProviderCommand command,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(command.IdempotencyKey))
        {
            return Result<ReleaseEscrowToProviderResult>.Failure(
                new DomainError("Finance.Escrow.IdempotencyRequired", ErrorKind.Validation));
        }

        var escrow = await db.EscrowOperations
            .FirstOrDefaultAsync(x => x.EscrowOperationId == command.EscrowOperationId, ct);
        if (escrow is null)
        {
            return Result<ReleaseEscrowToProviderResult>.Failure(
                new DomainError("Finance.Escrow.NotFound", ErrorKind.NotFound));
        }

        if (escrow.LoadId != command.LoadId || escrow.LoadAwardId != command.LoadAwardId)
        {
            return Result<ReleaseEscrowToProviderResult>.Failure(
                new DomainError("Finance.Escrow.NotEligibleForRelease", ErrorKind.Conflict));
        }

        var providerNetPayout = decimal.Round(
            escrow.FreightAmount - escrow.ProviderCommissionAmount,
            4,
            MidpointRounding.AwayFromZero);
        var platformFeeTotal = decimal.Round(
            escrow.OwnerFeeAmount + escrow.ProviderCommissionAmount,
            4,
            MidpointRounding.AwayFromZero);

        if (escrow.OperationStage == "ReleasedToProvider" && escrow.SettledLedgerCommitId.HasValue)
        {
            return Result<ReleaseEscrowToProviderResult>.Success(new ReleaseEscrowToProviderResult(
                escrow.EscrowOperationId,
                escrow.SettledLedgerCommitId.Value,
                providerNetPayout,
                platformFeeTotal,
                escrow.CurrencyCode,
                escrow.SettledAtUtc ?? escrow.UpdatedAtUtc));
        }

        if (escrow.IsDisputeLocked)
        {
            return Result<ReleaseEscrowToProviderResult>.Failure(
                new DomainError("Finance.Escrow.DisputeLocked", ErrorKind.Conflict));
        }

        if (escrow.OperationStage != "ActiveEscrowHeld")
        {
            return Result<ReleaseEscrowToProviderResult>.Failure(
                new DomainError("Finance.Escrow.NotEligibleForRelease", ErrorKind.Conflict));
        }

        if (providerNetPayout <= 0m)
        {
            return Result<ReleaseEscrowToProviderResult>.Failure(
                new DomainError("Finance.Escrow.InvalidAmounts", ErrorKind.Unprocessable));
        }

        var nowUtc = timeProvider.GetUtcNow();

        var ownerWalletRes = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            escrow.OwnerAccountId,
            escrow.CurrencyCode,
            command.ReleasedByActorUserId,
            ct);
        if (!ownerWalletRes.IsSuccess)
        {
            return Result<ReleaseEscrowToProviderResult>.Failure(ownerWalletRes.Error!);
        }

        var providerWalletRes = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            command.WinningProviderAccountId,
            escrow.CurrencyCode,
            command.ReleasedByActorUserId,
            ct);
        if (!providerWalletRes.IsSuccess)
        {
            return Result<ReleaseEscrowToProviderResult>.Failure(providerWalletRes.Error!);
        }

        var (_, ownerLedger) = ownerWalletRes.Value!;
        var (_, providerLedger) = providerWalletRes.Value!;

        var lines = new List<PostLedgerLineCommand>
        {
            new(ownerLedger.LedgerAccountId, "Held", "Debit", escrow.TotalHoldAmount, "Release held freight escrow upon verified delivery"),
            new(providerLedger.LedgerAccountId, "Available", "Credit", providerNetPayout, "Single-payout net freight earnings on delivery completion"),
        };

        if (platformFeeTotal > 0m)
        {
            var platformAccountRes = await ledgerService.EnsureSystemLedgerAccountAsync(
                DoubleEntryLedgerService.PlatformFeeRevenueCode,
                "Platform Fee Revenue",
                escrow.CurrencyCode,
                "Credit",
                command.ReleasedByActorUserId,
                ct);
            if (!platformAccountRes.IsSuccess)
            {
                return Result<ReleaseEscrowToProviderResult>.Failure(platformAccountRes.Error!);
            }

            lines.Add(new PostLedgerLineCommand(
                platformAccountRes.Value!.LedgerAccountId,
                "NotApplicable",
                "Credit",
                platformFeeTotal,
                "Platform owner and provider commission recognized on delivery"));
        }

        var commitRes = await ledgerService.PostBalancedCommitAsync(new PostLedgerCommitCommand(
            IdempotencyScope: "EscrowRelease",
            IdempotencyKey: command.IdempotencyKey.Trim(),
            SourceOperationType: "EscrowOperation",
            SourceOperationId: escrow.EscrowOperationId,
            CommitType: "EscrowRelease",
            CurrencyCode: escrow.CurrencyCode,
            CreatedByActorUserId: command.ReleasedByActorUserId,
            Notes: string.IsNullOrWhiteSpace(command.Notes)
                ? $"Single-payout delivery escrow release for load {command.LoadId:N}"
                : command.Notes.Trim(),
            Lines: lines,
            AllowDebitWhenFrozen: true), ct);

        if (!commitRes.IsSuccess)
        {
            return Result<ReleaseEscrowToProviderResult>.Failure(commitRes.Error!);
        }

        var markRes = escrow.MarkReleasedToProvider(
            commitRes.Value!.LedgerCommitId,
            command.ReleasedByActorUserId,
            command.Notes,
            nowUtc);
        if (!markRes.IsSuccess)
        {
            return Result<ReleaseEscrowToProviderResult>.Failure(markRes.Error!);
        }

        db.OutboxMessages.Add(FinanceOutboxMessage.CreatePending(
            eventType: "Finance.EscrowReleasedToProviderV1",
            sourceOperationType: "EscrowOperation",
            sourceOperationId: escrow.EscrowOperationId,
            payloadJson: JsonSerializer.Serialize(new
            {
                escrowOperationId = escrow.EscrowOperationId,
                loadId = escrow.LoadId,
                loadAwardId = escrow.LoadAwardId,
                winningProviderAccountId = command.WinningProviderAccountId,
                ledgerCommitId = commitRes.Value.LedgerCommitId,
                providerNetPayoutAmount = providerNetPayout,
                platformFeeAmount = platformFeeTotal,
                currencyCode = escrow.CurrencyCode,
                releasedAtUtc = nowUtc,
            }),
            nowUtc: nowUtc));

        await db.SaveChangesAsync(ct);

        return Result<ReleaseEscrowToProviderResult>.Success(new ReleaseEscrowToProviderResult(
            escrow.EscrowOperationId,
            commitRes.Value.LedgerCommitId,
            providerNetPayout,
            platformFeeTotal,
            escrow.CurrencyCode,
            nowUtc));
    }
}
