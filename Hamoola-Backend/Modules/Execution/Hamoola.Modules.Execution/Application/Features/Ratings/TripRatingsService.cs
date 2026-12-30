using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Execution;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Execution.Application.Abstractions;
using Hamoola.Modules.Execution.Domain.Ratings;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Execution.Application.Features.Ratings;

public sealed record SubmitTripRatingRequest(
    int OverallStars,
    IReadOnlyList<string>? OperationalTags = null,
    string? CommentText = null);

public sealed record ModerateTripRatingRequest(
    string ModerationStatus,
    string ModerationReason);

public sealed record TripRatingDto(
    Guid RatingId,
    Guid AssignmentId,
    Guid LoadId,
    string PublicLoadNumber,
    Guid RaterAccountId,
    string? RaterDisplayName,
    Guid RatedProviderAccountId,
    string? ProviderDisplayName,
    int OverallStars,
    IReadOnlyList<string> OperationalTags,
    string? CommentText,
    string ModerationStatus,
    string? AutoHeldReason,
    string? ModerationReason,
    DateTimeOffset? ModeratedAtUtc,
    DateTimeOffset CreatedAtUtc);

public sealed record CarrierRatingsSummaryDto(
    Guid ProviderAccountId,
    int PublishedRatingsCount,
    int MinimumRatingsRequired,
    bool IsRatingSampleSufficient,
    decimal? AverageRating,
    IReadOnlyDictionary<string, int> TagCounts,
    IReadOnlyList<TripRatingDto> RecentRatings);

/// <summary>
/// Manages verified post-delivery shipper ratings, anti-retaliation auto-hold checks,
/// carrier rating summaries, and AdminWeb moderation.
/// </summary>
internal sealed class TripRatingsService(
    IExecutionDbContext db,
    ICurrentActorContext actor,
    IAccountDisplayReader accountDisplayReader,
    TimeProvider timeProvider,
    INotificationPublisher? notifications = null)
{
    public async Task<Result<TripRatingDto>> SubmitRatingAsync(
        Guid loadId,
        SubmitTripRatingRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue || !actor.ActorUserId.HasValue)
        {
            return Result<TripRatingDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var assignment = await db.LoadAssignments
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.LoadId == loadId, ct);

        if (assignment is null)
        {
            return Result<TripRatingDto>.Failure(
                new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
        }

        if (assignment.OwnerAccountId != actor.AccountId.Value)
        {
            return Result<TripRatingDto>.Failure(
                new DomainError("Execution.Access.Forbidden", ErrorKind.Forbidden));
        }

        if (assignment.ExecutionStatus != "Completed" || !assignment.CompletedAtUtc.HasValue)
        {
            return Result<TripRatingDto>.Failure(
                new DomainError("Execution.Ratings.TripNotCompleted", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        if (nowUtc > assignment.CompletedAtUtc.Value.AddDays(TripRating.RatingWindowDays))
        {
            return Result<TripRatingDto>.Failure(
                new DomainError("Execution.Ratings.WindowExpired", ErrorKind.Conflict));
        }

        var alreadyRated = await db.TripRatings
            .AsNoTracking()
            .AnyAsync(r => r.AssignmentId == assignment.AssignmentId, ct);
        if (alreadyRated)
        {
            return Result<TripRatingDto>.Failure(
                new DomainError("Execution.Ratings.AlreadySubmitted", ErrorKind.Conflict));
        }

        // Anti-retaliation hold: if a post-closure claim exists on this assignment, hold for admin review.
        var hasClaim = await db.PostClosureClaims
            .AsNoTracking()
            .AnyAsync(c => c.AssignmentId == assignment.AssignmentId, ct);

        var autoHeldReason = hasClaim ? "OPEN_POST_CLOSURE_CLAIM" : null;

        var createRes = TripRating.Create(
            assignment.AssignmentId,
            assignment.LoadId,
            assignment.AwardId,
            assignment.PublicLoadNumber,
            assignment.OwnerAccountId,
            actor.ActorUserId.Value,
            assignment.ProviderAccountId,
            request.OverallStars,
            request.OperationalTags,
            request.CommentText,
            autoHeldReason,
            nowUtc);

        if (!createRes.IsSuccess)
        {
            return Result<TripRatingDto>.Failure(createRes.Error!);
        }

        var rating = createRes.Value!;
        db.TripRatings.Add(rating);
        await db.SaveChangesAsync(ct);

        if (rating.ModerationStatus == "Published")
        {
            await NotifyCarrierPublishedRatingAsync(rating, ct);
        }

        return Result<TripRatingDto>.Success(await ToDtoAsync(rating, includeRaterName: false, ct));
    }

    public async Task<Result<CarrierRatingsSummaryDto>> GetCarrierRatingsSummaryAsync(
        Guid providerAccountId,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated)
        {
            return Result<CarrierRatingsSummaryDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var published = await db.TripRatings
            .AsNoTracking()
            .Where(r => r.RatedProviderAccountId == providerAccountId
                     && r.ModerationStatus == "Published")
            .OrderByDescending(r => r.CreatedAtUtc)
            .ToListAsync(ct);

        var count = published.Count;
        var sufficient = count >= TripRating.MinimumRatingsForAverage;
        decimal? avg = sufficient && count > 0
            ? decimal.Round((decimal)published.Average(r => r.OverallStars), 2, MidpointRounding.AwayFromZero)
            : null;

        var tagCounts = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var r in published)
        {
            foreach (var tag in r.OperationalTags)
            {
                tagCounts[tag] = tagCounts.TryGetValue(tag, out var existing) ? existing + 1 : 1;
            }
        }

        var recentDtos = published.Take(10).Select(r => new TripRatingDto(
            r.RatingId,
            r.AssignmentId,
            r.LoadId,
            r.PublicLoadNumber,
            r.RaterAccountId,
            null, // Privacy: keep rater name neutral in public/carrier summary
            r.RatedProviderAccountId,
            null,
            r.OverallStars,
            r.OperationalTags,
            r.CommentText,
            r.ModerationStatus,
            null,
            null,
            r.ModeratedAtUtc,
            r.CreatedAtUtc)).ToList();

        return Result<CarrierRatingsSummaryDto>.Success(new CarrierRatingsSummaryDto(
            providerAccountId,
            count,
            TripRating.MinimumRatingsForAverage,
            sufficient,
            avg,
            tagCounts,
            recentDtos));
    }

    public async Task<Result<(IReadOnlyList<TripRatingDto> Items, PaginationMeta Meta)>> ListAdminRatingsAsync(
        string? moderationStatus,
        string? search,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        if (!IsAdminRole())
        {
            return Result<(IReadOnlyList<TripRatingDto>, PaginationMeta)>.Failure(
                new DomainError("Execution.Access.AdminRequired", ErrorKind.Forbidden));
        }

        var query = db.TripRatings.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(moderationStatus)
            && !string.Equals(moderationStatus, "All", StringComparison.OrdinalIgnoreCase))
        {
            var trimmedStatus = moderationStatus.Trim();
            query = query.Where(r => r.ModerationStatus == trimmedStatus);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var q = search.Trim();
            query = query.Where(r =>
                r.PublicLoadNumber.Contains(q)
                || (r.CommentText != null && r.CommentText.Contains(q)));
        }

        var (p, ps) = PaginationMeta.Normalize(page, pageSize);
        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderByDescending(r => r.ModerationStatus == "HeldForModeration")
            .ThenByDescending(r => r.CreatedAtUtc)
            .Skip((p - 1) * ps)
            .Take(ps)
            .ToListAsync(ct);

        var accountIds = rows.SelectMany(r => new[] { r.RaterAccountId, r.RatedProviderAccountId }).Distinct().ToArray();
        var names = accountIds.Length == 0
            ? new Dictionary<Guid, AccountDisplaySummary>()
            : await accountDisplayReader.GetAccountSummariesAsync(accountIds, ct);

        var dtos = rows.Select(r => new TripRatingDto(
            r.RatingId,
            r.AssignmentId,
            r.LoadId,
            r.PublicLoadNumber,
            r.RaterAccountId,
            names.TryGetValue(r.RaterAccountId, out var rater) ? rater.DisplayName : null,
            r.RatedProviderAccountId,
            names.TryGetValue(r.RatedProviderAccountId, out var provider) ? provider.DisplayName : null,
            r.OverallStars,
            r.OperationalTags,
            r.CommentText,
            r.ModerationStatus,
            r.AutoHeldReason,
            r.ModerationReason,
            r.ModeratedAtUtc,
            r.CreatedAtUtc)).ToList();

        return Result<(IReadOnlyList<TripRatingDto>, PaginationMeta)>.Success(
            (dtos, new PaginationMeta(p, ps, total, p * ps < total)));
    }

    public async Task<Result<TripRatingDto>> ModerateRatingAsync(
        Guid ratingId,
        ModerateTripRatingRequest request,
        CancellationToken ct = default)
    {
        if (!IsAdminRole() || !actor.ActorUserId.HasValue)
        {
            return Result<TripRatingDto>.Failure(
                new DomainError("Execution.Access.AdminRequired", ErrorKind.Forbidden));
        }

        var rating = await db.TripRatings.FirstOrDefaultAsync(r => r.RatingId == ratingId, ct);
        if (rating is null)
        {
            return Result<TripRatingDto>.Failure(
                new DomainError("Execution.Ratings.NotFound", ErrorKind.NotFound));
        }

        var wasPublished = rating.ModerationStatus == "Published";
        var modRes = rating.Moderate(
            request.ModerationStatus?.Trim() ?? string.Empty,
            actor.ActorUserId.Value,
            request.ModerationReason,
            timeProvider.GetUtcNow());

        if (!modRes.IsSuccess)
        {
            return Result<TripRatingDto>.Failure(modRes.Error!);
        }

        await db.SaveChangesAsync(ct);

        if (!wasPublished && rating.ModerationStatus == "Published")
        {
            await NotifyCarrierPublishedRatingAsync(rating, ct);
        }

        return Result<TripRatingDto>.Success(await ToDtoAsync(rating, includeRaterName: true, ct));
    }

    private async Task<TripRatingDto> ToDtoAsync(TripRating rating, bool includeRaterName, CancellationToken ct)
    {
        var names = await accountDisplayReader.GetAccountSummariesAsync(
            [rating.RaterAccountId, rating.RatedProviderAccountId], ct);

        return new TripRatingDto(
            rating.RatingId,
            rating.AssignmentId,
            rating.LoadId,
            rating.PublicLoadNumber,
            rating.RaterAccountId,
            includeRaterName && names.TryGetValue(rating.RaterAccountId, out var rater) ? rater.DisplayName : null,
            rating.RatedProviderAccountId,
            names.TryGetValue(rating.RatedProviderAccountId, out var provider) ? provider.DisplayName : null,
            rating.OverallStars,
            rating.OperationalTags,
            rating.CommentText,
            rating.ModerationStatus,
            rating.AutoHeldReason,
            rating.ModerationReason,
            rating.ModeratedAtUtc,
            rating.CreatedAtUtc);
    }

    private async Task NotifyCarrierPublishedRatingAsync(TripRating rating, CancellationToken ct)
    {
        if (notifications is null) return;

        try
        {
            await notifications.PublishAsync(new NotificationPublishRequest(
                PortalScope: NotificationPortalScopes.PartnerWeb,
                RecipientAccountId: rating.RatedProviderAccountId,
                RecipientStaffId: null,
                TargetStaffRole: null,
                Category: NotificationCategories.Execution,
                Severity: NotificationSeverities.Info,
                EventCode: "Execution.TripRated",
                TitleAr: $"تقييم موثّق جديد للرحلة {rating.PublicLoadNumber}",
                TitleEn: $"New verified rating for trip {rating.PublicLoadNumber}",
                BodyAr: $"تم نشر تقييم موثّق ({rating.OverallStars} من 5 نجوم) على الرحلة {rating.PublicLoadNumber} ضمن مؤشر موثوقية الأداء.",
                BodyEn: $"A verified rating ({rating.OverallStars}/5 stars) has been published for trip {rating.PublicLoadNumber}.",
                ActionRoute: $"/execution/{rating.LoadId}",
                EntityType: "Load",
                EntityId: rating.LoadId,
                DedupeKey: $"exec:rated:{rating.RatingId:N}"), ct);
        }
        catch
        {
            // Non-blocking notification hook: rating persistence must never fail on notification error.
        }
    }

    private bool IsAdminRole() =>
        actor.IsAuthenticated && actor.IsInRole(HamoolaActorRoles.Admin, HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.FinanceAdmin);
}
