using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs;

/// <summary>
/// Manages privacy-safe shipper cargo item suggestions with 3-tier deduplication
/// (official items/aliases -> active suggestions + followers -> rejected cooldown/appeal),
/// alias creation on merge, Safety &amp; DG review handoff, and in-app notifications.
/// </summary>
internal sealed class CargoItemSuggestionsService(
    IAdministrationDbContext db,
    ICurrentActorContext actor,
    CargoCatalogEligibilityService eligibility,
    CargoItemTypesService itemTypesService,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider,
    INotificationPublisher? notifications = null)
{
    public const int RejectionCooldownDays = 30;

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

        // 1. Check official cargo item types & active merged aliases first
        var officialMatch = await FindOfficialItemOrAliasMatchAsync(cargoCategoryId, normalized, ct);
        if (officialMatch is not null)
        {
            return Result<CargoItemSuggestionCheckResult>.Success(new CargoItemSuggestionCheckResult(
                DuplicateFound: true,
                SuggestionId: null,
                ProposedName: officialMatch.NameAr,
                Status: "ExistingItem",
                OccurrenceCount: null,
                MatchKind: "ExistingItem",
                MatchedItemTypeId: officialMatch.CargoItemTypeId,
                MatchedItemNameAr: officialMatch.NameAr,
                MatchedItemNameEn: officialMatch.NameEn));
        }

        // 2. Check active suggestions in the same category
        var active = await db.CargoItemSuggestions
            .AsNoTracking()
            .Where(s => s.CargoCategoryId == cargoCategoryId
                     && s.NormalizedName == normalized
                     && ActiveStatuses.Contains(s.Status))
            .Select(s => new { s.SuggestionId, s.ProposedName, s.Status, s.OccurrenceCount, s.SubmittedByAccountId })
            .FirstOrDefaultAsync(ct);

        if (active is not null)
        {
            var followedByCaller = actor.AccountId.HasValue && (
                active.SubmittedByAccountId == actor.AccountId.Value
                || await db.CargoItemSuggestionFollowers.AsNoTracking()
                    .AnyAsync(f => f.SuggestionId == active.SuggestionId && f.AccountId == actor.AccountId.Value, ct));

            return Result<CargoItemSuggestionCheckResult>.Success(new CargoItemSuggestionCheckResult(
                DuplicateFound: true,
                SuggestionId: active.SuggestionId,
                ProposedName: active.ProposedName,
                Status: active.Status,
                OccurrenceCount: active.OccurrenceCount,
                MatchKind: "ActiveSuggestion",
                FollowedByCaller: followedByCaller));
        }

        // 3. Check previously rejected suggestion to stop silent repeat spam
        var rejected = await db.CargoItemSuggestions
            .AsNoTracking()
            .Where(s => s.CargoCategoryId == cargoCategoryId
                     && s.NormalizedName == normalized
                     && s.Status == CargoItemSuggestion.StatusRejected)
            .OrderByDescending(s => s.LastRejectedAtUtc ?? s.UpdatedAtUtc)
            .Select(s => new { s.SuggestionId, s.ProposedName, s.Status, s.OccurrenceCount, s.AdminResolutionNote, s.LastRejectedAtUtc, s.UpdatedAtUtc })
            .FirstOrDefaultAsync(ct);

        if (rejected is not null)
        {
            var rejectedAt = rejected.LastRejectedAtUtc ?? rejected.UpdatedAtUtc;
            var daysElapsed = (timeProvider.GetUtcNow() - rejectedAt).TotalDays;
            var remaining = Math.Max(0, (int)Math.Ceiling(RejectionCooldownDays - daysElapsed));
            return Result<CargoItemSuggestionCheckResult>.Success(new CargoItemSuggestionCheckResult(
                DuplicateFound: true,
                SuggestionId: rejected.SuggestionId,
                ProposedName: rejected.ProposedName,
                Status: rejected.Status,
                OccurrenceCount: rejected.OccurrenceCount,
                MatchKind: "RejectedSuggestion",
                AdminResolutionNote: rejected.AdminResolutionNote,
                LastRejectedAtUtc: rejectedAt,
                CooldownActive: remaining > 0,
                CooldownDaysRemaining: remaining));
        }

        return Result<CargoItemSuggestionCheckResult>.Success(
            new CargoItemSuggestionCheckResult(false, null, null, null, null));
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

        // 1. Official item or merged alias already exists -> return it directly without creating spam
        var officialMatch = await FindOfficialItemOrAliasMatchAsync(request.CargoCategoryId, normalized, ct);
        if (officialMatch is not null)
        {
            return Result<CargoItemSuggestionCheckResult>.Success(new CargoItemSuggestionCheckResult(
                DuplicateFound: true,
                SuggestionId: null,
                ProposedName: officialMatch.NameAr,
                Status: "ExistingItem",
                OccurrenceCount: null,
                MatchKind: "ExistingItem",
                MatchedItemTypeId: officialMatch.CargoItemTypeId,
                MatchedItemNameAr: officialMatch.NameAr,
                MatchedItemNameEn: officialMatch.NameEn));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var accountId = actor.AccountId;

        // 2. Active suggestion exists -> increment count + subscribe caller as follower
        var existing = await db.CargoItemSuggestions
            .FirstOrDefaultAsync(
                s => s.CargoCategoryId == request.CargoCategoryId
                  && s.NormalizedName == normalized
                  && ActiveStatuses.Contains(s.Status),
                ct);

        if (existing is not null)
        {
            existing.RecordDuplicateOccurrence(request.ShortDescription, nowUtc);
            var followed = await EnsureFollowerAsync(existing.SuggestionId, accountId, existing.SubmittedByAccountId, nowUtc, ct);
            await db.SaveChangesAsync(ct);
            return Result<CargoItemSuggestionCheckResult>.Success(new CargoItemSuggestionCheckResult(
                DuplicateFound: true,
                SuggestionId: existing.SuggestionId,
                ProposedName: existing.ProposedName,
                Status: existing.Status,
                OccurrenceCount: existing.OccurrenceCount,
                MatchKind: "ActiveSuggestion",
                FollowedByCaller: followed || (accountId.HasValue && existing.SubmittedByAccountId == accountId.Value)));
        }

        // 3. Previously rejected suggestion -> soft-block unless user explicitly appeals with justification
        var rejected = await db.CargoItemSuggestions
            .Where(s => s.CargoCategoryId == request.CargoCategoryId
                     && s.NormalizedName == normalized
                     && s.Status == CargoItemSuggestion.StatusRejected)
            .OrderByDescending(s => s.LastRejectedAtUtc ?? s.UpdatedAtUtc)
            .FirstOrDefaultAsync(ct);

        if (rejected is not null)
        {
            var rejectedAt = rejected.LastRejectedAtUtc ?? rejected.UpdatedAtUtc;
            var remaining = Math.Max(0, (int)Math.Ceiling(RejectionCooldownDays - (nowUtc - rejectedAt).TotalDays));

            if (!request.IsAppeal)
            {
                return Result<CargoItemSuggestionCheckResult>.Success(new CargoItemSuggestionCheckResult(
                    DuplicateFound: true,
                    SuggestionId: rejected.SuggestionId,
                    ProposedName: rejected.ProposedName,
                    Status: rejected.Status,
                    OccurrenceCount: rejected.OccurrenceCount,
                    MatchKind: "RejectedSuggestion",
                    AdminResolutionNote: rejected.AdminResolutionNote,
                    LastRejectedAtUtc: rejectedAt,
                    CooldownActive: remaining > 0,
                    CooldownDaysRemaining: remaining));
            }

            if (string.IsNullOrWhiteSpace(request.AppealJustification) || request.AppealJustification.Trim().Length < 5)
            {
                return Result<CargoItemSuggestionCheckResult>.Failure(
                    new DomainError("Administration.CargoCatalogs.AppealJustificationRequired", ErrorKind.Validation));
            }

            rejected.ReopenForAppeal(request.AppealJustification, nowUtc);
            await EnsureFollowerAsync(rejected.SuggestionId, accountId, rejected.SubmittedByAccountId, nowUtc, ct);
            await db.SaveChangesAsync(ct);

            await PublishAdminAppealNotificationAsync(rejected, ct);

            return Result<CargoItemSuggestionCheckResult>.Success(new CargoItemSuggestionCheckResult(
                DuplicateFound: false,
                SuggestionId: rejected.SuggestionId,
                ProposedName: rejected.ProposedName,
                Status: rejected.Status,
                OccurrenceCount: rejected.OccurrenceCount,
                MatchKind: "AppealSubmitted",
                FollowedByCaller: true));
        }

        // 4. Create brand-new pending suggestion
        var audience = await eligibility.ResolveAsync(ct);
        var accountType = audience.NormalizedAccountType is "SHIPPER_BUSINESS" or "TRANSPORT_PARTNER"
            ? audience.NormalizedAccountType
            : "SHIPPER_INDIVIDUAL";

        var suggestion = CargoItemSuggestion.CreatePending(
            request.CargoCategoryId,
            request.ProposedName,
            normalized,
            request.ShortDescription,
            accountType,
            nowUtc,
            accountId);

        db.CargoItemSuggestions.Add(suggestion);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            db.CargoItemSuggestions.Entry(suggestion).State = EntityState.Detached;
            var winner = await db.CargoItemSuggestions
                .AsNoTracking()
                .FirstOrDefaultAsync(
                    s => s.CargoCategoryId == request.CargoCategoryId
                      && s.NormalizedName == normalized
                      && ActiveStatuses.Contains(s.Status),
                    ct);
            if (winner is null) throw;
            return Result<CargoItemSuggestionCheckResult>.Success(new CargoItemSuggestionCheckResult(
                true, winner.SuggestionId, winner.ProposedName, winner.Status, winner.OccurrenceCount, MatchKind: "ActiveSuggestion"));
        }

        return Result<CargoItemSuggestionCheckResult>.Success(new CargoItemSuggestionCheckResult(
            DuplicateFound: false,
            SuggestionId: suggestion.SuggestionId,
            ProposedName: suggestion.ProposedName,
            Status: suggestion.Status,
            OccurrenceCount: suggestion.OccurrenceCount,
            MatchKind: "Created",
            FollowedByCaller: accountId.HasValue));
    }

    public async Task<Result<IReadOnlyList<MyCargoItemSuggestionDto>>> ListMineAsync(CancellationToken ct)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue)
        {
            return Result<IReadOnlyList<MyCargoItemSuggestionDto>>.Failure(
                new DomainError("Shared.Unauthorized", ErrorKind.Unauthorized));
        }

        var accountId = actor.AccountId.Value;
        var followedIds = await db.CargoItemSuggestionFollowers
            .AsNoTracking()
            .Where(f => f.AccountId == accountId)
            .Select(f => f.SuggestionId)
            .ToListAsync(ct);

        var rows = await db.CargoItemSuggestions
            .AsNoTracking()
            .Where(s => s.SubmittedByAccountId == accountId || followedIds.Contains(s.SuggestionId))
            .OrderByDescending(s => s.UpdatedAtUtc)
            .Take(100)
            .ToListAsync(ct);

        var matchedIds = rows
            .Where(r => r.MatchedItemTypeId.HasValue)
            .Select(r => r.MatchedItemTypeId!.Value)
            .Distinct()
            .ToList();

        var itemNames = matchedIds.Count == 0
            ? new Dictionary<Guid, (string Ar, string En)>()
            : await db.CargoItemTypes.AsNoTracking()
                .Where(i => matchedIds.Contains(i.CargoItemTypeId))
                .ToDictionaryAsync(i => i.CargoItemTypeId, i => (i.NameAr, i.NameEn), ct);

        var result = rows.Select(s =>
        {
            (string Ar, string En)? matchedName = s.MatchedItemTypeId.HasValue && itemNames.TryGetValue(s.MatchedItemTypeId.Value, out var n)
                ? n
                : null;
            return new MyCargoItemSuggestionDto(
                s.SuggestionId,
                s.CargoCategoryId,
                s.ProposedName,
                s.ShortDescription,
                s.Status,
                s.MatchedItemTypeId,
                matchedName?.Ar,
                matchedName?.En,
                s.AdminResolutionNote,
                IsFollower: s.SubmittedByAccountId != accountId,
                s.AppealCount,
                s.FirstSeenAtUtc,
                s.LastSeenAtUtc,
                s.LastRejectedAtUtc);
        }).ToList();

        return Result<IReadOnlyList<MyCargoItemSuggestionDto>>.Success(result);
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
            .ToListAsync(ct);

        var suggestionIds = rows.Select(r => r.SuggestionId).ToList();
        var safetyReviews = suggestionIds.Count == 0
            ? new Dictionary<Guid, Guid>()
            : await db.SafetyReviewItems.AsNoTracking()
                .Where(r => r.TargetType == SafetyReviewItem.TargetCargoSuggestion
                         && suggestionIds.Contains(r.TargetId))
                .GroupBy(r => r.TargetId)
                .Select(g => new { TargetId = g.Key, ReviewId = g.OrderByDescending(x => x.CreatedAtUtc).First().ReviewId })
                .ToDictionaryAsync(x => x.TargetId, x => x.ReviewId, ct);

        // Strictly Zero-PII: never project SubmittedByAccountId to AdminWeb
        var dtos = rows.Select(s => new CargoItemSuggestionDto(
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
            s.RowVersion.ToString(),
            s.LastRejectedAtUtc,
            s.AppealCount,
            s.AppealJustification,
            safetyReviews.TryGetValue(s.SuggestionId, out var revId) ? revId : null)).ToList();

        return Result<IReadOnlyList<CargoItemSuggestionDto>>.Success(dtos);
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
        Guid? safetyReviewId = null;
        string? matchedNameAr = null;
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
                matchedNameAr = created.Value.NameAr;
                nextStatus = CargoItemSuggestion.StatusApproved;
                break;

            case "MatchExisting":
                if (!request.MatchedItemTypeId.HasValue)
                {
                    return Result<CargoItemSuggestionDto>.Failure(
                        new DomainError("Administration.CargoCatalogs.MatchedItemRequired", ErrorKind.Validation));
                }
                var target = await db.CargoItemTypes
                    .AsNoTracking()
                    .FirstOrDefaultAsync(i => i.CargoItemTypeId == request.MatchedItemTypeId.Value, ct);
                if (target is null)
                {
                    return Result<CargoItemSuggestionDto>.Failure(
                        new DomainError("Administration.CargoCatalogs.ItemTypeNotFound", ErrorKind.Unprocessable));
                }
                matchedId = target.CargoItemTypeId;
                matchedNameAr = target.NameAr;
                nextStatus = CargoItemSuggestion.StatusMatchedExisting;

                // Create a real flat 1-hop searchable alias for the merged suggestion name
                var aliasExists = await db.CargoItemAliases.AnyAsync(
                    a => a.CargoItemTypeId == target.CargoItemTypeId
                      && a.NormalizedAlias == suggestion.NormalizedName
                      && a.RevertedAtUtc == null,
                    ct);
                if (!aliasExists)
                {
                    db.CargoItemAliases.Add(CargoItemAlias.Create(
                        target.CargoItemTypeId,
                        suggestion.ProposedName,
                        null,
                        suggestion.NormalizedName,
                        suggestion.SuggestionId,
                        staffId == Guid.Empty ? null : staffId,
                        nowUtc));
                }
                break;

            case "NeedsClarification":
                nextStatus = CargoItemSuggestion.StatusNeedsClarification;
                break;

            case "Reject":
                nextStatus = CargoItemSuggestion.StatusRejected;
                break;

            case "ReferToSafety":
                nextStatus = CargoItemSuggestion.StatusReferredToSafety;
                var openTicket = await db.SafetyReviewItems
                    .FirstOrDefaultAsync(
                        r => r.TargetType == SafetyReviewItem.TargetCargoSuggestion
                          && r.TargetId == suggestion.SuggestionId
                          && (r.Status == SafetyReviewItem.StatusOpen || r.Status == SafetyReviewItem.StatusNeedsInfo),
                        ct);
                if (openTicket is null)
                {
                    openTicket = SafetyReviewItem.OpenForSuggestion(
                        suggestion.SuggestionId,
                        suggestion.CargoCategoryId,
                        suggestion.ProposedName,
                        request.AdminNote,
                        nowUtc);
                    db.SafetyReviewItems.Add(openTicket);
                    db.SafetyReviewEvents.Add(SafetyReviewEvent.Create(
                        openTicket.ReviewId,
                        "OPENED_FROM_SUGGESTION",
                        staffId == Guid.Empty ? null : staffId,
                        request.AdminNote,
                        "{}",
                        nowUtc));
                }
                else
                {
                    openTicket.Reopen(request.AdminNote, nowUtc);
                    db.SafetyReviewEvents.Add(SafetyReviewEvent.Create(
                        openTicket.ReviewId,
                        "REFERRED_AGAIN",
                        staffId == Guid.Empty ? null : staffId,
                        request.AdminNote,
                        "{}",
                        nowUtc));
                }
                safetyReviewId = openTicket.ReviewId;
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
            new { suggestion.SuggestionId, nextStatus, matchedId, safetyReviewId, request.AdminNote },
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

        // Notify submitter + followers (and Admin staff for Safety referrals)
        await NotifySuggestionStakeholdersAsync(suggestion, nextStatus, matchedNameAr, request.AdminNote, safetyReviewId, ct);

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
            suggestion.RowVersion.ToString(),
            suggestion.LastRejectedAtUtc,
            suggestion.AppealCount,
            suggestion.AppealJustification,
            safetyReviewId));
    }

    internal async Task NotifySuggestionStakeholdersAsync(
        CargoItemSuggestion suggestion,
        string nextStatus,
        string? matchedNameAr,
        string? adminNote,
        Guid? safetyReviewId,
        CancellationToken ct)
    {
        if (notifications is null) return;

        var recipients = await db.CargoItemSuggestionFollowers
            .AsNoTracking()
            .Where(f => f.SuggestionId == suggestion.SuggestionId)
            .Select(f => f.AccountId)
            .ToListAsync(ct);

        if (suggestion.SubmittedByAccountId.HasValue && !recipients.Contains(suggestion.SubmittedByAccountId.Value))
        {
            recipients.Add(suggestion.SubmittedByAccountId.Value);
        }

        var (severity, titleAr, titleEn, bodyAr, bodyEn) = nextStatus switch
        {
            CargoItemSuggestion.StatusApproved => (
                NotificationSeverities.Success,
                "تم اعتماد اقتراح الصنف",
                "Cargo suggestion approved",
                $"تم اعتماد «{suggestion.ProposedName}» وإضافته إلى كتالوج البضائع الرسمي.",
                $"\"{suggestion.ProposedName}\" has been approved and added to the official catalog."),
            CargoItemSuggestion.StatusMatchedExisting => (
                NotificationSeverities.Info,
                "تم دمج اقتراح الصنف مع صنف قائم",
                "Cargo suggestion merged",
                $"تم ربط «{suggestion.ProposedName}» بالصنف الرسمي «{matchedNameAr ?? ""}» وأصبح قابلاً للبحث.",
                $"\"{suggestion.ProposedName}\" was merged with \"{matchedNameAr ?? ""}\" and is now searchable."),
            CargoItemSuggestion.StatusNeedsClarification => (
                NotificationSeverities.Info,
                "مطلوب توضيح حول اقتراح الصنف",
                "Clarification requested for suggestion",
                string.IsNullOrWhiteSpace(adminNote)
                    ? $"يرجى مراجعة اقتراح «{suggestion.ProposedName}»."
                    : $"حول «{suggestion.ProposedName}»: {adminNote}",
                string.IsNullOrWhiteSpace(adminNote)
                    ? $"Please review your suggestion \"{suggestion.ProposedName}\"."
                    : $"Regarding \"{suggestion.ProposedName}\": {adminNote}"),
            CargoItemSuggestion.StatusReferredToSafety => (
                NotificationSeverities.Warning,
                "تمت إحالة اقتراح الصنف لمراجعة السلامة",
                "Cargo suggestion referred to safety review",
                $"تم تحويل «{suggestion.ProposedName}» إلى فريق السلامة والمطابقة للتحقق قبل اعتماده.",
                $"\"{suggestion.ProposedName}\" was referred to safety & compliance review."),
            CargoItemSuggestion.StatusRejected => (
                NotificationSeverities.Warning,
                "تم رفض اقتراح الصنف",
                "Cargo suggestion rejected",
                string.IsNullOrWhiteSpace(adminNote)
                    ? $"تم رفض «{suggestion.ProposedName}» من قبل الإدارة."
                    : $"تم رفض «{suggestion.ProposedName}» — السبب: {adminNote}",
                string.IsNullOrWhiteSpace(adminNote)
                    ? $"\"{suggestion.ProposedName}\" was rejected by admin."
                    : $"\"{suggestion.ProposedName}\" was rejected — Reason: {adminNote}"),
            _ => (NotificationSeverities.Info, "تحديث اقتراح صنف", "Suggestion update", suggestion.ProposedName, suggestion.ProposedName),
        };

        var batch = recipients.Distinct().Select(accountId => new NotificationPublishRequest(
            PortalScope: NotificationPortalScopes.ShipperWeb,
            RecipientAccountId: accountId,
            RecipientStaffId: null,
            TargetStaffRole: null,
            Category: NotificationCategories.System,
            Severity: severity,
            EventCode: $"CargoSuggestion.{nextStatus}",
            TitleAr: titleAr,
            TitleEn: titleEn,
            BodyAr: bodyAr,
            BodyEn: bodyEn,
            ActionRoute: "/cargo-suggestions",
            EntityType: nameof(CargoItemSuggestion),
            EntityId: suggestion.SuggestionId,
            DedupeKey: $"cis:{suggestion.SuggestionId}:{nextStatus}:{suggestion.UpdatedAtUtc.ToUnixTimeSeconds()}:{accountId}")).ToList();

        if (nextStatus == CargoItemSuggestion.StatusReferredToSafety)
        {
            batch.Add(new NotificationPublishRequest(
                PortalScope: NotificationPortalScopes.AdminWeb,
                RecipientAccountId: null,
                RecipientStaffId: null,
                TargetStaffRole: NotificationStaffRoles.Admin,
                Category: NotificationCategories.System,
                Severity: NotificationSeverities.Warning,
                EventCode: "SafetyReview.Opened",
                TitleAr: "تذكرة مراجعة سلامة جديدة",
                TitleEn: "New safety review ticket",
                BodyAr: $"تمت إحالة الصنف المقترح «{suggestion.ProposedName}» لمراجعة السلامة والمواد الخطرة.",
                BodyEn: $"Suggested item \"{suggestion.ProposedName}\" was referred for safety/DG review.",
                ActionRoute: safetyReviewId.HasValue
                    ? $"/operations/safety-review?reviewId={safetyReviewId.Value}"
                    : "/operations/safety-review",
                EntityType: nameof(SafetyReviewItem),
                EntityId: safetyReviewId ?? suggestion.SuggestionId,
                DedupeKey: $"sri:{safetyReviewId ?? suggestion.SuggestionId}:opened:{suggestion.UpdatedAtUtc.ToUnixTimeSeconds()}"));
        }

        if (batch.Count > 0)
        {
            await notifications.PublishBatchAsync(batch, ct);
        }
    }

    private async Task PublishAdminAppealNotificationAsync(CargoItemSuggestion suggestion, CancellationToken ct)
    {
        if (notifications is null) return;
        await notifications.PublishAsync(new NotificationPublishRequest(
            PortalScope: NotificationPortalScopes.AdminWeb,
            RecipientAccountId: null,
            RecipientStaffId: null,
            TargetStaffRole: NotificationStaffRoles.Admin,
            Category: NotificationCategories.System,
            Severity: NotificationSeverities.Info,
            EventCode: "CargoSuggestion.Appealed",
            TitleAr: "طلب إعادة مراجعة لاقتراح مرفوض",
            TitleEn: "Appeal submitted for rejected suggestion",
            BodyAr: $"أعيد فتح «{suggestion.ProposedName}» للمراجعة بمبرر جديد من الشاحن.",
            BodyEn: $"\"{suggestion.ProposedName}\" was reopened for review with a new shipper justification.",
            ActionRoute: "/catalogs/cargo-specs?tab=suggestions",
            EntityType: nameof(CargoItemSuggestion),
            EntityId: suggestion.SuggestionId,
            DedupeKey: $"cis:{suggestion.SuggestionId}:appeal:{suggestion.AppealCount}"), ct);
    }

    private async Task<bool> EnsureFollowerAsync(
        Guid suggestionId,
        Guid? accountId,
        Guid? ownerAccountId,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        if (!accountId.HasValue || ownerAccountId == accountId.Value) return false;
        var exists = await db.CargoItemSuggestionFollowers
            .AnyAsync(f => f.SuggestionId == suggestionId && f.AccountId == accountId.Value, ct);
        if (exists) return true;
        db.CargoItemSuggestionFollowers.Add(CargoItemSuggestionFollower.Create(suggestionId, accountId.Value, nowUtc));
        return true;
    }

    private async Task<OfficialMatch?> FindOfficialItemOrAliasMatchAsync(
        Guid cargoCategoryId,
        string normalizedName,
        CancellationToken ct)
    {
        var items = await db.CargoItemTypes
            .AsNoTracking()
            .Where(i => i.CargoCategoryId == cargoCategoryId && i.IsActive)
            .Select(i => new { i.CargoItemTypeId, i.NameAr, i.NameEn })
            .ToListAsync(ct);

        foreach (var it in items)
        {
            if (CargoCatalogSupport.NormalizeSuggestionName(it.NameAr) == normalizedName
                || CargoCatalogSupport.NormalizeSuggestionName(it.NameEn) == normalizedName)
            {
                return new OfficialMatch(it.CargoItemTypeId, it.NameAr, it.NameEn);
            }
        }

        var aliasMatch = await (
            from a in db.CargoItemAliases.AsNoTracking()
            join i in db.CargoItemTypes.AsNoTracking() on a.CargoItemTypeId equals i.CargoItemTypeId
            where a.NormalizedAlias == normalizedName
               && a.RevertedAtUtc == null
               && i.IsActive
               && i.CargoCategoryId == cargoCategoryId
            select new OfficialMatch(i.CargoItemTypeId, i.NameAr, i.NameEn)
        ).FirstOrDefaultAsync(ct);

        return aliasMatch;
    }

    private sealed record OfficialMatch(Guid CargoItemTypeId, string NameAr, string NameEn);
}
