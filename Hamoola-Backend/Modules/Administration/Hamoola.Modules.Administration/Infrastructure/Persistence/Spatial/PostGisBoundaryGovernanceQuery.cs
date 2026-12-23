using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Spatial;

/// <summary>Facade delegating boundary matching, PostGIS GeoJSON diffs, atomic swap, and pruning.</summary>
internal sealed class PostGisBoundaryGovernanceQuery(AdministrationDbContext db) : IBoundaryGovernanceQuery
{
    public Task<StageDraftRevisionsResult> StageDraftRevisionsAsync(
        Guid batchId,
        Guid sourceId,
        Guid countryId,
        string targetScope,
        IReadOnlyList<ExternalBoundaryFeature> features,
        CancellationToken ct)
        => PostGisBoundaryMatcher.StageDraftRevisionsAsync(db, batchId, sourceId, countryId, targetScope, features, ct);

    public Task<RevisionCompareGeoJsonDto?> GetCompareGeoJsonAsync(Guid revisionId, CancellationToken ct)
        => PostGisBoundaryQueryHelpers.GetCompareGeoJsonAsync(db, revisionId, ct);

    public Task<Result<int>> ApproveRevisionsAsync(
        Guid batchId,
        IReadOnlyList<Guid>? revisionIds,
        string? expectedTargetRowVersion,
        string reason,
        Guid? actorId,
        DateTimeOffset nowUtc,
        CancellationToken ct)
        => PostGisBoundarySwapCommand.ApproveRevisionsAsync(
            db, batchId, revisionIds, expectedTargetRowVersion, reason, actorId, nowUtc, ct);

    public Task<Result<int>> RejectBatchAsync(
        Guid batchId,
        string reason,
        Guid? actorId,
        DateTimeOffset nowUtc,
        CancellationToken ct)
        => PostGisBoundarySwapCommand.RejectBatchAsync(db, batchId, reason, actorId, nowUtc, ct);

    public Task<Result<Guid>> RestoreRevisionAsync(
        string targetLevel,
        Guid targetId,
        Guid sourceRevisionId,
        string? expectedTargetRowVersion,
        string reason,
        Guid? actorId,
        DateTimeOffset nowUtc,
        CancellationToken ct)
        => PostGisBoundarySwapCommand.RestoreRevisionAsync(
            db, targetLevel, targetId, sourceRevisionId, expectedTargetRowVersion, reason, actorId, nowUtc, ct);

    public Task<int> PruneExpiredRejectedGeometriesAsync(int retentionDays, DateTimeOffset nowUtc, CancellationToken ct)
        => PostGisBoundaryQueryHelpers.PruneExpiredRejectedGeometriesAsync(db, retentionDays, nowUtc, ct);
}
