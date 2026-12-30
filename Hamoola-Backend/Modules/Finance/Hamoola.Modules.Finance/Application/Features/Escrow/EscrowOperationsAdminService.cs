using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Features.Escrow;

/// <summary>Admin Finance read and manual-retry operations for Escrow, Compensation Sagas, and Outbox.</summary>
internal sealed class EscrowOperationsAdminService(
    IFinanceDbContext db,
    ICurrentActorContext actor,
    TimeProvider timeProvider)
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
        var items = await query
            .OrderByDescending(x => x.UpdatedAtUtc)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .Select(x => new CompensationSagaSummaryDto(
                x.CompensationSagaId,
                x.SagaStatus,
                x.AttemptCount,
                x.MaxAttempts,
                x.NextRetryAtUtc,
                x.LastAttemptAtUtc,
                x.CompletedAtUtc,
                x.ManualReviewAtUtc,
                x.EscalationReasonCode,
                x.AdminResolutionCode,
                x.AdminResolutionNotes,
                x.CreatedAtUtc,
                x.UpdatedAtUtc))
            .ToListAsync(ct);

        return Result<(IReadOnlyList<CompensationSagaSummaryDto>, PaginationMeta)>.Success(
            (items, new PaginationMeta(safePage, safeSize, total, (safePage * safeSize) < total)));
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

        var saga = await db.CompensationSagas.FirstOrDefaultAsync(x => x.CompensationSagaId == sagaId, ct);
        if (saga is null)
        {
            return Result<CompensationSagaSummaryDto>.Failure(
                new DomainError("Finance.Sagas.NotFound", ErrorKind.NotFound));
        }

        var res = saga.ScheduleAdminRetry(actor.ActorUserId.Value, request.Notes, timeProvider.GetUtcNow());
        if (!res.IsSuccess)
        {
            return Result<CompensationSagaSummaryDto>.Failure(res.Error!);
        }

        await db.SaveChangesAsync(ct);
        return Result<CompensationSagaSummaryDto>.Success(new CompensationSagaSummaryDto(
            saga.CompensationSagaId,
            saga.SagaStatus,
            saga.AttemptCount,
            saga.MaxAttempts,
            saga.NextRetryAtUtc,
            saga.LastAttemptAtUtc,
            saga.CompletedAtUtc,
            saga.ManualReviewAtUtc,
            saga.EscalationReasonCode,
            saga.AdminResolutionCode,
            saga.AdminResolutionNotes,
            saga.CreatedAtUtc,
            saga.UpdatedAtUtc));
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
        var items = await query
            .OrderByDescending(x => x.CreatedAtUtc)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .Select(x => new FinanceOutboxSummaryDto(
                x.OutboxMessageId,
                x.MessageId,
                x.EventType,
                x.Destination,
                x.SourceOperationType,
                x.SourceOperationId,
                x.MessageStatus,
                x.AttemptCount,
                x.MaxAttempts,
                x.PublishedAtUtc,
                x.DeadLetteredAtUtc,
                x.LastErrorCode,
                x.CreatedAtUtc))
            .ToListAsync(ct);

        return Result<(IReadOnlyList<FinanceOutboxSummaryDto>, PaginationMeta)>.Success(
            (items, new PaginationMeta(safePage, safeSize, total, (safePage * safeSize) < total)));
    }

    public async Task<Result<FinanceOutboxSummaryDto>> RequeueDeadLetterAsync(
        Guid outboxMessageId,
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

        var res = msg.RequeueDeadLetter(timeProvider.GetUtcNow());
        if (!res.IsSuccess)
        {
            return Result<FinanceOutboxSummaryDto>.Failure(res.Error!);
        }

        await db.SaveChangesAsync(ct);
        return Result<FinanceOutboxSummaryDto>.Success(new FinanceOutboxSummaryDto(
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
            msg.CreatedAtUtc));
    }
}
