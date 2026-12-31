using Hamoola.BuildingBlocks.Results;

namespace Hamoola.BuildingBlocks.Geography;

/// <summary>
/// Cross-module contract in <c>BuildingBlocks</c> used by <c>TransportRequests</c> (via Outbox)
/// to ingest custom location suggestions into <c>Administration</c> without cross-schema table coupling.
/// </summary>
public interface ICustomLocationSuggestionIngestion
{
    Task<Result<CustomLocationSuggestionIngestionResult>> IngestAsync(
        CustomLocationSuggestedEvent payload,
        CancellationToken cancellationToken = default);
}

public sealed record CustomLocationSuggestedEvent(
    Guid SourceLoadLocationId,
    Guid CountryId,
    Guid ParentRegionId,
    Guid? ParentCityId,
    string TargetLevel,
    string EnteredName,
    decimal? SampleLatitude,
    decimal? SampleLongitude,
    DateTimeOffset OccurredAtUtc,
    string? PendingParentCityName = null,
    string? SampleLandmark = null);

public sealed record CustomLocationSuggestionIngestionResult(
    Guid SuggestionId,
    bool DeduplicatedExisting,
    bool AlreadyResolved,
    int OccurrenceCount);
