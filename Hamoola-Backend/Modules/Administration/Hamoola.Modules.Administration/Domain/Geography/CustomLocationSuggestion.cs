using Hamoola.Modules.Administration.Domain.Common;

namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>
/// Aggregated public custom-location suggestion submitted by shippers and curated by Administration supervisors
/// before optional promotion or merge into the shared catalog.
/// </summary>
public sealed class CustomLocationSuggestion
{
    private CustomLocationSuggestion() { }

    public Guid SuggestionId { get; private set; }
    public Guid CountryId { get; private set; }
    public Guid ParentRegionId { get; private set; }
    public Guid? ParentCityId { get; private set; }
    public string? PendingParentCityName { get; private set; }
    public string? NormalizedPendingParentCityName { get; private set; }
    public string? SampleLandmark { get; private set; }
    public string TargetLevel { get; private set; } = string.Empty;
    public string EnteredName { get; private set; } = string.Empty;
    public string NormalizedEnteredName { get; private set; } = string.Empty;
    public string CoordBucket { get; private set; } = "NONE";
    public decimal? SampleLatitude { get; private set; }
    public decimal? SampleLongitude { get; private set; }
    public int OccurrenceCount { get; private set; } = 1;
    public string Status { get; private set; } = "Pending";
    public string? ResolutionReason { get; private set; }
    public Guid? ResolvedCityId { get; private set; }
    public Guid? ResolvedDistrictId { get; private set; }
    public Guid? ResolvedHubId { get; private set; }
    public bool HasMixedCoordAvailability { get; private set; }
    public DateTimeOffset LastSeenAtUtc { get; private set; }
    public Guid? ResolvedByActorId { get; private set; }
    public DateTimeOffset? ResolvedAtUtc { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static CustomLocationSuggestion CreatePending(
        Guid countryId,
        Guid parentRegionId,
        Guid? parentCityId,
        string targetLevel,
        string enteredName,
        decimal? sampleLatitude,
        decimal? sampleLongitude,
        DateTimeOffset nowUtc,
        string? pendingParentCityName = null,
        string? sampleLandmark = null)
    {
        var cleanName = enteredName.Trim();
        var cleanPendingParent = string.IsNullOrWhiteSpace(pendingParentCityName) ? null : pendingParentCityName.Trim();
        var cleanLandmark = string.IsNullOrWhiteSpace(sampleLandmark) ? null : sampleLandmark.Trim();
        var hasCoords = sampleLatitude.HasValue && sampleLongitude.HasValue;

        return new CustomLocationSuggestion
        {
            SuggestionId = Guid.CreateVersion7(),
            CountryId = countryId,
            ParentRegionId = parentRegionId,
            ParentCityId = parentCityId,
            PendingParentCityName = cleanPendingParent,
            NormalizedPendingParentCityName = cleanPendingParent is null
                ? null
                : SearchTextNormalizer.Normalize(cleanPendingParent, string.Empty),
            SampleLandmark = cleanLandmark,
            TargetLevel = targetLevel.Trim(),
            EnteredName = cleanName,
            NormalizedEnteredName = SearchTextNormalizer.Normalize(cleanName, string.Empty),
            CoordBucket = hasCoords ? "GEO" : "NONE",
            SampleLatitude = hasCoords ? decimal.Round(sampleLatitude!.Value, 6, MidpointRounding.AwayFromZero) : null,
            SampleLongitude = hasCoords ? decimal.Round(sampleLongitude!.Value, 6, MidpointRounding.AwayFromZero) : null,
            OccurrenceCount = 1,
            Status = "Pending",
            HasMixedCoordAvailability = false,
            LastSeenAtUtc = nowUtc,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void RecordOccurrence(
        decimal? incomingLat,
        decimal? incomingLon,
        DateTimeOffset seenAtUtc,
        string? sampleLandmark = null)
    {
        OccurrenceCount += 1;
        LastSeenAtUtc = seenAtUtc;
        UpdatedAtUtc = seenAtUtc;

        if (SampleLandmark is null && !string.IsNullOrWhiteSpace(sampleLandmark))
        {
            SampleLandmark = sampleLandmark.Trim();
        }

        var incomingHasCoords = incomingLat.HasValue && incomingLon.HasValue;
        var currentHasCoords = SampleLatitude.HasValue && SampleLongitude.HasValue;
        if (incomingHasCoords != currentHasCoords)
        {
            HasMixedCoordAvailability = true;
            if (incomingHasCoords)
            {
                SampleLatitude = decimal.Round(incomingLat!.Value, 6, MidpointRounding.AwayFromZero);
                SampleLongitude = decimal.Round(incomingLon!.Value, 6, MidpointRounding.AwayFromZero);
                CoordBucket = "GEO";
            }
        }
    }

    public void MarkResolved(
        string status,
        Guid? resolvedCityId,
        Guid? resolvedDistrictId,
        Guid? resolvedHubId,
        string? reason,
        Guid actorUserId,
        DateTimeOffset nowUtc)
    {
        Status = status;
        ResolvedCityId = resolvedCityId;
        ResolvedDistrictId = resolvedDistrictId;
        ResolvedHubId = resolvedHubId;
        ResolutionReason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim();
        ResolvedByActorId = actorUserId;
        ResolvedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
    }

    public void MarkArchived(string reason, Guid actorUserId, DateTimeOffset nowUtc)
    {
        Status = "Archived";
        ResolvedCityId = null;
        ResolvedDistrictId = null;
        ResolvedHubId = null;
        ResolutionReason = reason.Trim();
        ResolvedByActorId = actorUserId;
        ResolvedAtUtc = null;
        UpdatedAtUtc = nowUtc;
    }

    public void Reopen(DateTimeOffset nowUtc)
    {
        Status = "Pending";
        ResolvedCityId = null;
        ResolvedDistrictId = null;
        ResolvedHubId = null;
        ResolutionReason = null;
        ResolvedByActorId = null;
        ResolvedAtUtc = null;
        UpdatedAtUtc = nowUtc;
    }
}
