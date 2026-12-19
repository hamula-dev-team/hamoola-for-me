namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>
/// Unified boundary draft, rejected proposal, approved baseline link, and superseded historical revision.
/// Implements Zero-Duplicate Live-Cache Swap: active geometry resides solely on Country/Region rows.
/// </summary>
public sealed class GeoBoundaryRevision
{
    private GeoBoundaryRevision() { }

    public Guid RevisionId { get; private set; }
    public Guid BatchId { get; private set; }
    public string TargetLevel { get; private set; } = string.Empty;
    public Guid TargetId { get; private set; }
    public int RevisionNo { get; private set; }
    public string Status { get; private set; } = "Draft";
    public string BoundaryQuality { get; private set; } = "Exact";
    public bool IsGeometryPruned { get; private set; }
    public DateTimeOffset? GeometryPrunedAtUtc { get; private set; }
    public string? ExternalCode { get; private set; }
    public string? ExternalName { get; private set; }
    public string? MatchMethod { get; private set; }
    public decimal? MatchConfidence { get; private set; }
    public decimal? IouScore { get; private set; }
    public decimal? SymDiffAreaKm2 { get; private set; }
    public decimal? HausdorffDistanceM { get; private set; }
    public int ImpactedChildrenCount { get; private set; }
    public bool IsValidGeom { get; private set; } = true;
    public string? ValidationSummary { get; private set; }
    public Guid? RestoredFromRevisionId { get; private set; }
    public Guid? ReviewedByActorId { get; private set; }
    public DateTimeOffset? ReviewedAtUtc { get; private set; }
    public string? ReviewNote { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
}
