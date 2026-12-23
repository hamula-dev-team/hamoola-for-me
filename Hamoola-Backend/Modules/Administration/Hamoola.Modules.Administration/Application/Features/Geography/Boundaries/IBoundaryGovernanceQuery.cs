using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Boundaries;

/// <summary>Result of staging external GeoJSON features into PostGIS-validated draft revisions.</summary>
public sealed record StageDraftRevisionsResult(
    int StagedCount,
    int MatchedCount,
    IReadOnlyList<string> UnmatchedExternalFeatures);

/// <summary>Simplified GeoJSON overlays (Current, Draft, Added, Removed) for visual comparison in AdminWeb.</summary>
public sealed record RevisionCompareGeoJsonDto(
    Guid RevisionId,
    string TargetLevel,
    Guid TargetId,
    string TargetNameAr,
    string TargetNameEn,
    string? CurrentGeoJson,
    string? DraftGeoJson,
    string? AddedGeoJson,
    string? RemovedGeoJson,
    decimal? IouScore,
    decimal? SymDiffAreaKm2,
    decimal? HausdorffDistanceM,
    int ImpactedChildrenCount);

/// <summary>Database-level PostGIS operations for matching, comparison, atomic zero-duplicate swap, and rollback.</summary>
internal interface IBoundaryGovernanceQuery
{
    Task<StageDraftRevisionsResult> StageDraftRevisionsAsync(
        Guid batchId,
        Guid sourceId,
        Guid countryId,
        string targetScope,
        IReadOnlyList<ExternalBoundaryFeature> features,
        CancellationToken ct);

    Task<RevisionCompareGeoJsonDto?> GetCompareGeoJsonAsync(
        Guid revisionId,
        CancellationToken ct);

    Task<Result<int>> ApproveRevisionsAsync(
        Guid batchId,
        IReadOnlyList<Guid>? revisionIds,
        string? expectedTargetRowVersion,
        string reason,
        Guid? actorId,
        DateTimeOffset nowUtc,
        CancellationToken ct);

    Task<Result<int>> RejectBatchAsync(
        Guid batchId,
        string reason,
        Guid? actorId,
        DateTimeOffset nowUtc,
        CancellationToken ct);

    Task<Result<Guid>> RestoreRevisionAsync(
        string targetLevel,
        Guid targetId,
        Guid sourceRevisionId,
        string? expectedTargetRowVersion,
        string reason,
        Guid? actorId,
        DateTimeOffset nowUtc,
        CancellationToken ct);

    Task<int> PruneExpiredRejectedGeometriesAsync(
        int retentionDays,
        DateTimeOffset nowUtc,
        CancellationToken ct);
}
