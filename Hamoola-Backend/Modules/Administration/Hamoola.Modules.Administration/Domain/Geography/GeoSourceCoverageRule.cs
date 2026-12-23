namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>Country- and admin-level-specific coverage rule assigning source preference and effective license overrides.</summary>
public sealed class GeoSourceCoverageRule
{
    private GeoSourceCoverageRule() { }

    public Guid RuleId { get; private set; }
    public Guid SourceId { get; private set; }
    public Guid CountryId { get; private set; }
    public string ExternalLevelCode { get; private set; } = string.Empty;
    public short ExternalLevelRank { get; private set; }
    public string TargetScope { get; private set; } = string.Empty;
    public string DatasetRef { get; private set; } = string.Empty;
    public string PreferenceRole { get; private set; } = "SecondaryCompare";
    public string? LicenseCodeOverride { get; private set; }
    public bool? AllowsCommercialOverride { get; private set; }
    public bool? HasShareAlikeOverride { get; private set; }
    public string? AttributionOverride { get; private set; }
    public string? Notes { get; private set; }
    public bool IsActive { get; private set; } = true;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public void UpdateRule(
        string preferenceRole,
        string? attributionOverride,
        string? notes,
        bool isActive,
        DateTimeOffset updatedAtUtc)
    {
        PreferenceRole = preferenceRole.Trim();
        AttributionOverride = string.IsNullOrWhiteSpace(attributionOverride) ? null : attributionOverride.Trim();
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        IsActive = isActive;
        UpdatedAtUtc = updatedAtUtc;
    }
}
