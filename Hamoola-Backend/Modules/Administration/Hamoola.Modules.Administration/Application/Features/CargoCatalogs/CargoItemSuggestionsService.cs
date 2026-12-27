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
/// Manages Zero-PII shipper cargo item suggestions with Arabic/English normalization,
/// concurrency-safe duplicate prevention, and 5-action admin moderation.
/// </summary>
internal sealed class CargoItemSuggestionsService(
    IAdministrationDbContext db,
    ICurrentActorContext actor,
    CargoCatalogEligibilityService eligibility,
    CargoItemTypesService itemTypesService,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    private static readonly string[] ActiveStatuses =
    [
        CargoItemSuggestion.StatusPending,
        CargoItemSuggestion.StatusNeedsClarification,
        CargoItemSuggestion.StatusReferredToSafety,
    ];

    public async Task<Result<CargoItemSuggestionCheckResult>> CheckDuplicateAsync(
        Guid cargoCategoryId,
        string? proposedName,
        CancellationToken ct)
    {
        var normalized = CargoCatalogSupport.NormalizeSuggestionName(proposedName);
        if (string.IsNullOrWhiteSpace(normalized))
        {
            return Result<CargoItemSuggestionCheckResult>.Success(
                new CargoItemSuggestionCheckResult(false, null, null, null, null));
        }

        var existing = await db.CargoItemSuggestions
            .AsNoTracking()
            .Where(s => s.CargoCategoryId == cargoCategoryId
                     && s.NormalizedName == normalized
                     && ActiveStatuses.Contains(s.Status))
            .Select(s => new { s.SuggestionId, s.ProposedName, s.Status, s.OccurrenceCount })
            .FirstOrDefaultAsync(ct);

        if (existing is null)
        {
            return Result<CargoItemSuggestionCheckResult>.Success(
                new CargoItemSuggestionCheckResult(false, null, null, null, null));
        }

        return Result<CargoItemSuggestionCheckResult>.Success(
            new CargoItemSuggestionCheckResult(true, existing.SuggestionId, existing.ProposedName, existing.Status, existing.OccurrenceCount));
    }

    public async Task<Result<CargoItemSuggestionCheckResult>> SubmitAsync(
        SubmitCargoItemSuggestionRequest request,
        CancellationToken ct)
    {
        if (!actor.IsAuthenticated)
        {
            return Result<CargoItemSuggestionCheckResult>.Failure(
                new DomainError("Shared.Unauthorized", ErrorKind.Unauthorized));
        }

        var normalized = CargoCatalogSupport.NormalizeSuggestionName(request.ProposedName);
        if (string.IsNullOrWhiteSpace(normalized))
        {
            return Result<CargoItemSuggestionCheckResult>.Failure(
                new DomainError("Administration.CargoCatalogs.SuggestionNameRequired", ErrorKind.Validation));
        }

        var categoryExists = await db.CargoCategories
            .AsNoTracking()
            .AnyAsync(c => c.CargoCategoryId == request.CargoCategoryId && c.IsActive, ct);
        if (!categoryExists)
        {
            return Result<CargoItemSuggestionCheckResult>.Failure(
                new DomainError("Administration.CargoCatalogs.CargoNotFound", ErrorKind.Unprocessable));
        }

        var audience = await eligibility.ResolveAsync(ct);
        var accountType = audience.NormalizedAccountType is "SHIPPER_BUSINESS" or "TRANSPORT_PARTNER"
            ? audience.NormalizedAccountType
            : "SHIPPER_INDIVIDUAL";

        var nowUtc = timeProvider.GetUtcNow();
        var existing = await db.CargoItemSuggestions
            .FirstOrDefaultAsync(
                s => s.CargoCategoryId == request.CargoCategoryId
                  && s.NormalizedName == normalized
                  && ActiveStatuses.Contains(s.Status),
                ct);

        if (existing is not null)
        {
            existing.RecordDuplicateOccurrence(request.ShortDescription, nowUtc);
            await db.SaveChangesAsync(ct);
            return Result<CargoItemSuggestionCheckResult>.Success(
                new CargoItemSuggestionCheckResult(true, existing.SuggestionId, existing.ProposedName, existing.Status, existing.OccurrenceCount));
        }

        var suggestion = CargoItemSuggestion.CreatePending(
            request.CargoCategoryId,
            request.ProposedName,
            normalized,
            request.ShortDescription,
            accountType,
            nowUtc);

        db.CargoItemSuggestions.Add(suggestion);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            // Race condition: re-read winning suggestion cleanly and report duplicate
            db.CargoItemSuggestions.Entry(suggestion).State = EntityState.Detached;
            var winner = await db.CargoItemSuggestions
                .AsNoTracking()
                .FirstOrDefaultAsync(
                    s => s.CargoCategoryId == request.CargoCategoryId
                      && s.NormalizedName == normalized
                      && ActiveStatuses.Contains(s.Status),
                    ct);
            if (winner is null) throw;
            return Result<CargoItemSuggestionCheckResult>.Success(
                new CargoItemSuggestionCheckResult(true, winner.SuggestionId, winner.ProposedName, winner.Status, winner.OccurrenceCount));
        }

        return Result<CargoItemSuggestionCheckResult>.Success(
            new CargoItemSuggestionCheckResult(false, suggestion.SuggestionId, suggestion.ProposedName, suggestion.Status, suggestion.OccurrenceCount));
    }

    public async Task<Result<IReadOnlyList<CargoItemSuggestionDto>>> ListForAdminAsync(
        string? status,
        Guid? cargoCategoryId,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<CargoItemSuggestionDto>>.Failure(accessErr);
        }

        var query = db.CargoItemSuggestions.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(s => s.Status == status.Trim());
        }
        if (cargoCategoryId.HasValue)
        {
            query = query.Where(s => s.CargoCategoryId == cargoCategoryId.Value);
        }

        var rows = await query
            .OrderByDescending(s => s.Status == CargoItemSuggestion.StatusPending)
            .ThenByDescending(s => s.OccurrenceCount)
            .ThenByDescending(s => s.LastSeenAtUtc)
            .Select(s => new CargoItemSuggestionDto(
                s.SuggestionId,
                s.CargoCategoryId,
                s.ProposedName,
                s.ShortDescription,
                s.SubmittedAccountType,
                s.OccurrenceCount,
                s.Status,
                s.MatchedItemTypeId,
                s.AdminResolutionNote,
                s.FirstSeenAtUtc,
                s.LastSeenAtUtc,
                s.RowVersion.ToString()))
            .ToListAsync(ct);

        return Result<IReadOnlyList<CargoItemSuggestionDto>>.Success(rows);
    }

    public async Task<Result<CargoItemSuggestionDto>> ReviewAsync(
        Guid id,
        ReviewCargoItemSuggestionRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CargoItemSuggestionDto>.Failure(accessErr);
        }

        var suggestion = await db.CargoItemSuggestions.FirstOrDefaultAsync(s => s.SuggestionId == id, ct);
        if (suggestion is null)
        {
            return Result<CargoItemSuggestionDto>.Failure(
                new DomainError("Administration.CargoCatalogs.SuggestionNotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(suggestion, request.RowVersion) is { } versionErr)
        {
            return Result<CargoItemSuggestionDto>.Failure(versionErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var staffId = actor.ActorUserId ?? Guid.Empty;
        var action = (request.Action ?? string.Empty).Trim();
        Guid? matchedId = null;
        string nextStatus;

        switch (action)
        {
            case "Approve":
                if (request.NewItemType is null)
                {
                    return Result<CargoItemSuggestionDto>.Failure(
                        new DomainError("Administration.CargoCatalogs.NewItemTypeRequired", ErrorKind.Validation));
                }
                var created = await itemTypesService.CreateInternalAsync(request.NewItemType, ct, saveChanges: false);
                if (!created.IsSuccess)
                {
                    return Result<CargoItemSuggestionDto>.Failure(created.Error!);
                }
                matchedId = created.Value!.CargoItemTypeId;
                nextStatus = CargoItemSuggestion.StatusApproved;
                break;

            case "MatchExisting":
                if (!request.MatchedItemTypeId.HasValue)
                {
                    return Result<CargoItemSuggestionDto>.Failure(
                        new DomainError("Administration.CargoCatalogs.MatchedItemRequired", ErrorKind.Validation));
                }
                var targetExists = await db.CargoItemTypes
                    .AsNoTracking()
                    .AnyAsync(i => i.CargoItemTypeId == request.MatchedItemTypeId.Value, ct);
                if (!targetExists)
                {
                    return Result<CargoItemSuggestionDto>.Failure(
                        new DomainError("Administration.CargoCatalogs.ItemTypeNotFound", ErrorKind.Unprocessable));
                }
                matchedId = request.MatchedItemTypeId.Value;
                nextStatus = CargoItemSuggestion.StatusMatchedExisting;
                break;

            case "NeedsClarification":
                nextStatus = CargoItemSuggestion.StatusNeedsClarification;
                break;

            case "Reject":
                nextStatus = CargoItemSuggestion.StatusRejected;
                break;

            case "ReferToSafety":
                nextStatus = CargoItemSuggestion.StatusReferredToSafety;
                break;

            default:
                return Result<CargoItemSuggestionDto>.Failure(
                    new DomainError("Administration.CargoCatalogs.InvalidReviewAction", ErrorKind.Validation));
        }

        suggestion.Resolve(nextStatus, matchedId, request.AdminNote, staffId, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.ItemTypesKey,
            nameof(CargoItemSuggestion),
            suggestion.SuggestionId,
            $"CARGO_SUGGESTION_{nextStatus.ToUpperInvariant()}",
            $"Moderated cargo suggestion '{suggestion.ProposedName}' -> {nextStatus}",
            null,
            new { suggestion.SuggestionId, nextStatus, matchedId, request.AdminNote },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<CargoItemSuggestionDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<CargoItemSuggestionDto>.Success(new CargoItemSuggestionDto(
            suggestion.SuggestionId,
            suggestion.CargoCategoryId,
            suggestion.ProposedName,
            suggestion.ShortDescription,
            suggestion.SubmittedAccountType,
            suggestion.OccurrenceCount,
            suggestion.Status,
            suggestion.MatchedItemTypeId,
            suggestion.AdminResolutionNote,
            suggestion.FirstSeenAtUtc,
            suggestion.LastSeenAtUtc,
            suggestion.RowVersion.ToString()));
    }
}
