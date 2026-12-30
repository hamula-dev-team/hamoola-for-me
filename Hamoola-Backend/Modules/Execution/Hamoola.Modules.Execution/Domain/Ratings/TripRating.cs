using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Execution.Domain.Ratings;

/// <summary>
/// Verified post-delivery shipper rating (<c>execution.trip_ratings</c>).
/// Strictly limited to 1 rating per completed trip within the post-delivery window,
/// with automatic moderation hold whenever an open claim or dispute exists on the trip.
/// </summary>
public sealed class TripRating
{
    public const int RatingWindowDays = 14;
    public const int MinimumRatingsForAverage = 3;

    public static readonly HashSet<string> AllowedOperationalTags = new(StringComparer.Ordinal)
    {
        "punctual",
        "delayed",
        "cargo_safe",
        "handling_issue",
        "clear_communication",
        "communication_gap",
        "clean_epod",
        "docs_issue",
    };

    private TripRating() { }

    public Guid RatingId { get; private set; }
    public Guid AssignmentId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid AwardId { get; private set; }
    public string PublicLoadNumber { get; private set; } = string.Empty;

    public Guid RaterAccountId { get; private set; }
    public Guid RaterUserId { get; private set; }
    public Guid RatedProviderAccountId { get; private set; }

    public short OverallStars { get; private set; }
    public string[] OperationalTags { get; private set; } = [];
    public string? CommentText { get; private set; }

    public string ModerationStatus { get; private set; } = "Published";
    public string? AutoHeldReason { get; private set; }
    public Guid? ModeratedByStaffId { get; private set; }
    public string? ModerationReason { get; private set; }
    public DateTimeOffset? ModeratedAtUtc { get; private set; }

    public int ConcurrencyVersion { get; private set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Result<TripRating> Create(
        Guid assignmentId,
        Guid loadId,
        Guid awardId,
        string publicLoadNumber,
        Guid raterAccountId,
        Guid raterUserId,
        Guid ratedProviderAccountId,
        int overallStars,
        IReadOnlyCollection<string>? operationalTags,
        string? commentText,
        string? autoHeldReason,
        DateTimeOffset nowUtc)
    {
        if (overallStars < 1 || overallStars > 5)
        {
            return Result<TripRating>.Failure(
                new DomainError("Execution.Ratings.InvalidStars", ErrorKind.Validation));
        }

        var normalizedTags = (operationalTags ?? [])
            .Where(t => !string.IsNullOrWhiteSpace(t))
            .Select(t => t.Trim())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        if (normalizedTags.Any(t => !AllowedOperationalTags.Contains(t)))
        {
            return Result<TripRating>.Failure(
                new DomainError("Execution.Ratings.InvalidTag", ErrorKind.Validation));
        }

        var trimmedComment = string.IsNullOrWhiteSpace(commentText) ? null : commentText.Trim();
        if (trimmedComment is not null && trimmedComment.Length > 300)
        {
            return Result<TripRating>.Failure(
                new DomainError("Execution.Ratings.CommentTooLong", ErrorKind.Validation));
        }

        var held = !string.IsNullOrWhiteSpace(autoHeldReason);
        return Result<TripRating>.Success(new TripRating
        {
            RatingId = Guid.CreateVersion7(),
            AssignmentId = assignmentId,
            LoadId = loadId,
            AwardId = awardId,
            PublicLoadNumber = publicLoadNumber.Trim(),
            RaterAccountId = raterAccountId,
            RaterUserId = raterUserId,
            RatedProviderAccountId = ratedProviderAccountId,
            OverallStars = (short)overallStars,
            OperationalTags = normalizedTags,
            CommentText = trimmedComment,
            ModerationStatus = held ? "HeldForModeration" : "Published",
            AutoHeldReason = held ? autoHeldReason!.Trim() : null,
            ConcurrencyVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public Result Moderate(
        string targetStatus,
        Guid staffId,
        string reason,
        DateTimeOffset nowUtc)
    {
        if (targetStatus is not ("Published" or "HiddenByAdmin"))
        {
            return Result.Failure(
                new DomainError("Execution.Ratings.InvalidModerationStatus", ErrorKind.Validation));
        }

        var trimmedReason = reason?.Trim() ?? string.Empty;
        if (trimmedReason.Length < 10)
        {
            return Result.Failure(
                new DomainError("Execution.Ratings.ModerationReasonRequired", ErrorKind.Validation));
        }

        ModerationStatus = targetStatus;
        ModeratedByStaffId = staffId;
        ModerationReason = trimmedReason;
        ModeratedAtUtc = nowUtc;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }
}
