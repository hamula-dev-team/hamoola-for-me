using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Domain.Escrow;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Features.Escrow;

/// <summary>Admin Finance read and manual-retry operations for Escrow, Compensation Sagas, and Outbox.</summary>
internal sealed class EscrowOperationsAdminService(
    IFinanceDbContext db,
    ICurrentActorContext actor,
    TimeProvider timeProvider,
    IAccountDisplayReader? accountDisplayReader = null)
{
    public async Task<Result<(IReadOnlyList<EscrowOperationSummaryDto> Items, PaginationMeta Meta)>> ListEscrowsAsync(
        string? stage,
        Guid? loadId,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        if (!actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.Admin, HamoolaActorRoles.SuperAdmin))
        {
            return Result<(IReadOnlyList<EscrowOperationSummaryDto>, PaginationMeta)>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var safePage = Math.Max(1, page);
        var safeSize = Math.Clamp(pageSize, 1, 100);

        var query = db.EscrowOperations.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(stage))
        {
            var trimmed = stage.Trim();
            query = query.Where(x => x.OperationStage == trimmed);
        }

        if (loadId.HasValue)
        {
            query = query.Where(x => x.LoadId == loadId.Value);
        }

        var total = await query.CountAsync(ct);
        var items = await query
            .OrderByDescending(x => x.UpdatedAtUtc)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .Select(x => new EscrowOperationSummaryDto(
                x.EscrowOperationId,
                x.LoadId,
                x.PublishingCycleId,
                x.LoadAwardId,
                x.OwnerAccountId,
                x.OperationStage,
                x.FreightAmount,
                x.OwnerFeeAmount,
                x.ProviderCommissionAmount,
                x.TotalHoldAmount,
                x.CurrencyCode,
                x.HoldLedgerCommitId,
                x.SettledLedgerCommitId,
                x.CompensationSagaId,
                x.DispositionOperationId,
                x.LastFailureCode,
                x.CreatedAtUtc,
                x.UpdatedAtUtc))
            .ToListAsync(ct);

        return Result<(IReadOnlyList<EscrowOperationSummaryDto>, PaginationMeta)>.Success(
            (items, new PaginationMeta(safePage, safeSize, total, (safePage * safeSize) < total)));
    }

    public async Task<Result<(IReadOnlyList<CompensationSagaSummaryDto> Items, PaginationMeta Meta)>> ListSagasAsync(
        string? status,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        if (!actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin))
        {
            return Result<(IReadOnlyList<CompensationSagaSummaryDto>, PaginationMeta)>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var safePage = Math.Max(1, page);
        var safeSize = Math.Clamp(pageSize, 1, 100);

        var query = db.CompensationSagas.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status))
        {
            var trimmed = status.Trim();
            query = query.Where(x => x.SagaStatus == trimmed);
        }

        var total = await query.CountAsync(ct);
        var sagas = await query
            .OrderByDescending(x => x.UpdatedAtUtc)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToListAsync(ct);

        var items = await MapSagasAsync(sagas, includeAttempts: false, ct);

        return Result<(IReadOnlyList<CompensationSagaSummaryDto>, PaginationMeta)>.Success(
            (items, new PaginationMeta(safePage, safeSize, total, (safePage * safeSize) < total)));
    }

    public async Task<Result<CompensationSagaSummaryDto>> GetSagaDetailsAsync(
        Guid sagaId,
        CancellationToken ct = default)
    {
        if (!actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin))
        {
            return Result<CompensationSagaSummaryDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var saga = await db.CompensationSagas
            .AsNoTracking()
            .Include(x => x.Attempts)
            .FirstOrDefaultAsync(x => x.CompensationSagaId == sagaId, ct);

        if (saga is null)
        {
            return Result<CompensationSagaSummaryDto>.Failure(
                new DomainError("Finance.Sagas.NotFound", ErrorKind.NotFound));
        }

        var mapped = await MapSagasAsync([saga], includeAttempts: true, ct);
        return Result<CompensationSagaSummaryDto>.Success(mapped[0]);
    }

    public async Task<Result<CompensationSagaSummaryDto>> RetrySagaAsync(
        Guid sagaId,
        AdminRetrySagaRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.ActorUserId.HasValue || !actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin))
        {
            return Result<CompensationSagaSummaryDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var saga = await db.CompensationSagas
            .Include(x => x.Attempts)
            .FirstOrDefaultAsync(x => x.CompensationSagaId == sagaId, ct);
        if (saga is null)
        {
            return Result<CompensationSagaSummaryDto>.Failure(
                new DomainError("Finance.Sagas.NotFound", ErrorKind.NotFound));
        }

        if (request.ConcurrencyVersion.HasValue && saga.ConcurrencyVersion != request.ConcurrencyVersion.Value)
        {
            return Result<CompensationSagaSummaryDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var res = saga.ScheduleAdminRetry(
            actor.ActorUserId.Value,
            request.Notes,
            timeProvider.GetUtcNow(),
            request.AdditionalAttempts ?? 1);
        if (!res.IsSuccess)
        {
            return Result<CompensationSagaSummaryDto>.Failure(res.Error!);
        }

        await db.SaveChangesAsync(ct);
        var mapped = await MapSagasAsync([saga], includeAttempts: true, ct);
        return Result<CompensationSagaSummaryDto>.Success(mapped[0]);
    }

    public async Task<Result<(IReadOnlyList<FinanceOutboxSummaryDto> Items, PaginationMeta Meta)>> ListOutboxAsync(
        string? status,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        if (!actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin))
        {
            return Result<(IReadOnlyList<FinanceOutboxSummaryDto>, PaginationMeta)>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var safePage = Math.Max(1, page);
        var safeSize = Math.Clamp(pageSize, 1, 100);

        var query = db.OutboxMessages.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status))
        {
            var trimmed = status.Trim();
            query = query.Where(x => x.MessageStatus == trimmed);
        }

        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderByDescending(x => x.CreatedAtUtc)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToListAsync(ct);

        var items = rows.Select(MapOutboxDto).ToList();

        return Result<(IReadOnlyList<FinanceOutboxSummaryDto>, PaginationMeta)>.Success(
            (items, new PaginationMeta(safePage, safeSize, total, (safePage * safeSize) < total)));
    }

    public async Task<Result<FinanceOutboxSummaryDto>> RequeueDeadLetterAsync(
        Guid outboxMessageId,
        AdminRequeueOutboxRequest? request = null,
        CancellationToken ct = default)
    {
        if (!actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin))
        {
            return Result<FinanceOutboxSummaryDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var msg = await db.OutboxMessages.FirstOrDefaultAsync(x => x.OutboxMessageId == outboxMessageId, ct);
        if (msg is null)
        {
            return Result<FinanceOutboxSummaryDto>.Failure(
                new DomainError("Finance.Outbox.NotFound", ErrorKind.NotFound));
        }

        if (request?.ConcurrencyVersion.HasValue == true && msg.ConcurrencyVersion != request.ConcurrencyVersion.Value)
        {
            return Result<FinanceOutboxSummaryDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var res = msg.RequeueDeadLetter(timeProvider.GetUtcNow(), request?.AdditionalAttempts ?? 1);
        if (!res.IsSuccess)
        {
            return Result<FinanceOutboxSummaryDto>.Failure(res.Error!);
        }

        await db.SaveChangesAsync(ct);
        return Result<FinanceOutboxSummaryDto>.Success(MapOutboxDto(msg));
    }

    private async Task<IReadOnlyList<CompensationSagaSummaryDto>> MapSagasAsync(
        IReadOnlyList<CompensationSaga> sagas,
        bool includeAttempts,
        CancellationToken ct)
    {
        if (sagas.Count == 0) return [];

        var sagaIds = sagas.Select(s => s.CompensationSagaId).ToList();
        var linkedEscrows = await db.EscrowOperations
            .AsNoTracking()
            .Where(e => e.CompensationSagaId.HasValue && sagaIds.Contains(e.CompensationSagaId.Value))
            .Select(e => new
            {
                SagaId = e.CompensationSagaId!.Value,
                e.EscrowOperationId,
                e.LoadId,
                e.OwnerAccountId,
                e.CurrencyCode,
                e.TotalHoldAmount,
            })
            .ToListAsync(ct);

        var escrowBySagaId = linkedEscrows
            .GroupBy(e => e.SagaId)
            .ToDictionary(g => g.Key, g => g.First());

        var ownerIds = linkedEscrows.Select(e => e.OwnerAccountId).Distinct().ToList();
        var ownerSummaries = (accountDisplayReader is not null && ownerIds.Count > 0)
            ? await accountDisplayReader.GetAccountSummariesAsync(ownerIds, ct)
            : new Dictionary<Guid, AccountDisplaySummary>();

        return sagas.Select(s =>
        {
            escrowBySagaId.TryGetValue(s.CompensationSagaId, out var esc);
            AccountDisplaySummary? owner = null;
            if (esc is not null)
            {
                ownerSummaries.TryGetValue(esc.OwnerAccountId, out owner);
            }

            var attemptDtos = includeAttempts
                ? s.Attempts
                    .OrderByDescending(a => a.AttemptNumber)
                    .Select(a => new SagaExecutionAttemptSummaryDto(
                        a.AttemptId,
                        a.AttemptNumber,
                        a.AttemptTrigger,
                        a.WorkerId,
                        a.AttemptOutcome,
                        a.IsTransientFailure,
                        a.FailureCode,
                        a.FailureMessage,
                        a.StartedAtUtc,
                        a.FinishedAtUtc))
                    .ToList()
                : null;

            return new CompensationSagaSummaryDto(
                s.CompensationSagaId,
                s.SagaStatus,
                s.AttemptCount,
                s.MaxAttempts,
                s.NextRetryAtUtc,
                s.LastAttemptAtUtc,
                s.CompletedAtUtc,
                s.ManualReviewAtUtc,
                s.EscalationReasonCode,
                s.AdminResolutionCode,
                s.AdminResolutionNotes,
                s.CreatedAtUtc,
                s.UpdatedAtUtc,
                s.ConcurrencyVersion,
                esc?.EscrowOperationId,
                esc is not null ? $"LD-{esc.LoadId.ToString("N")[^6..].ToUpperInvariant()}" : null,
                esc?.CurrencyCode,
                esc?.TotalHoldAmount,
                owner?.DisplayName,
                attemptDtos);
        }).ToList();
    }

    private static FinanceOutboxSummaryDto MapOutboxDto(FinanceOutboxMessage msg)
    {
        var shortHex = msg.SourceOperationId.ToString("N")[^6..].ToUpperInvariant();
        var opCode = msg.SourceOperationType switch
        {
            "WalletTopUpRequest" or "WalletTopUp" => $"TOP-{shortHex}",
            "PayoutRequest" => $"PAY-{shortHex}",
            "EscrowOperation" => $"ESC-{shortHex}",
            "CompensationSaga" => $"SAGA-{shortHex}",
            _ => $"OP-{shortHex}",
        };

        return new FinanceOutboxSummaryDto(
            msg.OutboxMessageId,
            msg.MessageId,
            msg.EventType,
            msg.Destination,
            msg.SourceOperationType,
            msg.SourceOperationId,
            msg.MessageStatus,
            msg.AttemptCount,
            msg.MaxAttempts,
            msg.PublishedAtUtc,
            msg.DeadLetteredAtUtc,
            msg.LastErrorCode,
            msg.CreatedAtUtc,
            opCode,
            msg.LastErrorMessage,
            msg.ConcurrencyVersion,
            msg.NextRetryAtUtc,
            msg.LastAttemptAtUtc);
    }
}
