using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs;

/// <summary>
/// Manages the permission-gated Safety &amp; Dangerous Goods (DG) review queue inside Administration.
/// </summary>
internal sealed class SafetyReviewService(
    IAdministrationDbContext db,
    ICurrentActorContext actor,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    CargoItemSuggestionsService suggestionsService,
    TimeProvider timeProvider,
    IAdminOperationsRealtimeNotifier? realtime = null)
{
    public const string PermissionCode = "safety.dg_review.manage";

    public async Task<Result<IReadOnlyList<SafetyReviewItemDto>>> ListAsync(
        string? status,
        string? priority,
        string? targetType,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<SafetyReviewItemDto>>.Failure(accessErr);
        }

        var query = db.SafetyReviewItems.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(r => r.Status == status.Trim());
        }
        if (!string.IsNullOrWhiteSpace(priority))
        {
            query = query.Where(r => r.Priority == priority.Trim());
        }
        if (!string.IsNullOrWhiteSpace(targetType))
        {
            query = query.Where(r => r.TargetType == targetType.Trim());
        }

        var nowUtc = timeProvider.GetUtcNow();
        var rows = await query
            .OrderByDescending(r => r.Status == SafetyReviewItem.StatusOpen || r.Status == SafetyReviewItem.StatusNeedsInfo)
            .ThenBy(r => r.SlaDueAtUtc ?? DateTimeOffset.MaxValue)
            .ThenByDescending(r => r.CreatedAtUtc)
            .ToListAsync(ct);

        return Result<IReadOnlyList<SafetyReviewItemDto>>.Success(
            rows.Select(r => ToDto(r, nowUtc)).ToList());
    }

    public async Task<Result<SafetyReviewDetailDto>> GetDetailAsync(Guid reviewId, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<SafetyReviewDetailDto>.Failure(accessErr);
        }

        var item = await db.SafetyReviewItems.AsNoTracking().FirstOrDefaultAsync(r => r.ReviewId == reviewId, ct);
        if (item is null)
        {
            return Result<SafetyReviewDetailDto>.Failure(
                new DomainError("Administration.SafetyReview.NotFound", ErrorKind.NotFound));
        }

        var events = await db.SafetyReviewEvents
            .AsNoTracking()
            .Where(e => e.ReviewId == reviewId)
            .OrderBy(e => e.CreatedAtUtc)
            .Select(e => new SafetyReviewEventDto(e.EventId, e.EventType, e.ActorStaffId, e.Note, e.CreatedAtUtc))
            .ToListAsync(ct);

        return Result<SafetyReviewDetailDto>.Success(
            new SafetyReviewDetailDto(ToDto(item, timeProvider.GetUtcNow()), events));
    }

    public async Task<Result<SafetyReviewDetailDto>> ResolveAsync(
        Guid reviewId,
        ResolveSafetyReviewRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<SafetyReviewDetailDto>.Failure(accessErr);
        }

        var item = await db.SafetyReviewItems.FirstOrDefaultAsync(r => r.ReviewId == reviewId, ct);
        if (item is null)
        {
            return Result<SafetyReviewDetailDto>.Failure(
                new DomainError("Administration.SafetyReview.NotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(item, request.RowVersion) is { } versionErr)
        {
            return Result<SafetyReviewDetailDto>.Failure(versionErr);
        }

        var decision = (request.Decision ?? string.Empty).Trim();
        var nextStatus = decision switch
        {
            "Approve" => SafetyReviewItem.StatusApproved,
            "Reject" => SafetyReviewItem.StatusRejected,
            "NeedsInfo" => SafetyReviewItem.StatusNeedsInfo,
            _ => string.Empty,
        };
        if (string.IsNullOrEmpty(nextStatus))
        {
            return Result<SafetyReviewDetailDto>.Failure(
                new DomainError("Administration.SafetyReview.InvalidDecision", ErrorKind.Validation));
        }

        if (nextStatus is SafetyReviewItem.StatusRejected or SafetyReviewItem.StatusNeedsInfo
            && (string.IsNullOrWhiteSpace(request.DecisionNote) || request.DecisionNote.Trim().Length < 5))
        {
            return Result<SafetyReviewDetailDto>.Failure(
                new DomainError("Administration.SafetyReview.NoteRequired", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var staffId = actor.ActorUserId ?? Guid.Empty;
        item.UpdateChecklist(request.UnNumber, request.HazardClass, request.PackingGroup, request.SdsDocumentRef, nowUtc);
        item.Resolve(nextStatus, request.DecisionNote, staffId, nowUtc, request.InternalNote);

        db.SafetyReviewEvents.Add(SafetyReviewEvent.Create(
            item.ReviewId,
            $"DECISION_{nextStatus.ToUpperInvariant()}",
            staffId == Guid.Empty ? null : staffId,
            string.IsNullOrWhiteSpace(request.InternalNote) ? request.DecisionNote : request.InternalNote,
            "{}",
            nowUtc));

        CargoItemSuggestion? linkedSuggestion = null;
        string? linkedNextStatus = null;
        if (item.TargetType == SafetyReviewItem.TargetCargoSuggestion)
        {
            linkedSuggestion = await db.CargoItemSuggestions.FirstOrDefaultAsync(s => s.SuggestionId == item.TargetId, ct);
            if (linkedSuggestion is not null)
            {
                linkedNextStatus = nextStatus switch
                {
                    SafetyReviewItem.StatusApproved => CargoItemSuggestion.StatusPending,
                    SafetyReviewItem.StatusRejected => CargoItemSuggestion.StatusRejected,
                    SafetyReviewItem.StatusNeedsInfo => CargoItemSuggestion.StatusNeedsClarification,
                    _ => null,
                };
                if (linkedNextStatus is not null)
                {
                    if (nextStatus == SafetyReviewItem.StatusApproved)
                    {
                        var rawInternal = string.IsNullOrWhiteSpace(request.InternalNote)
                            ? request.DecisionNote
                            : request.InternalNote;
                        var internalSummary = string.IsNullOrWhiteSpace(rawInternal)
                            ? "[اجتاز مراجعة السلامة]"
                            : $"[اجتاز مراجعة السلامة] {rawInternal.Trim()}";
                        linkedSuggestion.Resolve(
                            linkedNextStatus,
                            linkedSuggestion.MatchedItemTypeId,
                            adminNote: null,
                            staffId,
                            nowUtc,
                            internalAdminNote: internalSummary,
                            preserveUserNoteWhenNull: true);
                    }
                    else
                    {
                        linkedSuggestion.Resolve(
                            linkedNextStatus,
                            linkedSuggestion.MatchedItemTypeId,
                            request.DecisionNote,
                            staffId,
                            nowUtc,
                            internalAdminNote: request.InternalNote);
                    }
                }
            }
        }

        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.ItemTypesKey,
            nameof(SafetyReviewItem),
            item.ReviewId,
            $"SAFETY_REVIEW_{nextStatus.ToUpperInvariant()}",
            $"Resolved safety review '{item.TitleAr}' -> {nextStatus}",
            null,
            new { item.ReviewId, item.TargetType, item.TargetId, nextStatus, item.UnNumber, item.HazardClass, item.PackingGroup },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<SafetyReviewDetailDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        if (linkedSuggestion is not null && linkedNextStatus is CargoItemSuggestion.StatusRejected or CargoItemSuggestion.StatusNeedsClarification)
        {
            await suggestionsService.NotifySuggestionStakeholdersAsync(
                linkedSuggestion,
                linkedNextStatus,
                null,
                request.DecisionNote,
                item.ReviewId,
                ct);
        }

        realtime?.Notify(AdminOperationsTopics.SafetyReviews, $"RESOLVED_{nextStatus.ToUpperInvariant()}");
        if (linkedSuggestion is not null && linkedNextStatus is not null)
        {
            realtime?.Notify(AdminOperationsTopics.CargoSuggestions, "SAFETY_RESOLVED");
        }

        return await GetDetailAsync(reviewId, ct);
    }

    private static SafetyReviewItemDto ToDto(SafetyReviewItem r, DateTimeOffset nowUtc)
    {
        var isOpen = r.Status is SafetyReviewItem.StatusOpen or SafetyReviewItem.StatusNeedsInfo;
        return new SafetyReviewItemDto(
            r.ReviewId,
            r.TargetType,
            r.TargetId,
            r.CargoCategoryId,
            r.TitleAr,
            r.Status,
            r.Priority,
            r.SlaDueAtUtc,
            IsOverdue: isOpen && r.SlaDueAtUtc.HasValue && r.SlaDueAtUtc.Value < nowUtc,
            r.UnNumber,
            r.HazardClass,
            r.PackingGroup,
            r.SdsDocumentRef,
            r.DecisionNote,
            r.AssignedStaffId,
            r.ResolvedByStaffId,
            r.ResolvedAtUtc,
            r.CreatedAtUtc,
            r.UpdatedAtUtc,
            r.RowVersion.ToString(),
            r.InternalNote);
    }
}
