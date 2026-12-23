namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>Crosswalk linking external geographic identifiers (OCHA P-Codes, shapeISO, UN/LOCODE) to Hamoola catalog entities.</summary>
public sealed class GeoSourceEntityMapping
{
    private GeoSourceEntityMapping() { }

    public Guid MappingId { get; private set; }
    public Guid SourceId { get; private set; }
    public Guid CountryId { get; private set; }
    public string TargetScope { get; private set; } = string.Empty;
    public Guid TargetEntityId { get; private set; }
    public string ExternalCode { get; private set; } = string.Empty;
    public string? ExternalParentCode { get; private set; }
    public string? ExternalName { get; private set; }
    public decimal MatchConfidence { get; private set; } = 1.000m;
    public bool IsVerified { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
}
