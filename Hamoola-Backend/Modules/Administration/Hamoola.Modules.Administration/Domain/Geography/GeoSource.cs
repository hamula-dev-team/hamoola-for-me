namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>Registered external or institutional geographic data provider with licensing governance metadata.</summary>
public sealed class GeoSource
{
    private GeoSource() { }

    public Guid SourceId { get; private set; }
    public string SourceCode { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string ProducerName { get; private set; } = string.Empty;
    public string OfficialUrl { get; private set; } = string.Empty;
    public string AdapterKey { get; private set; } = "NONE";
    public string DataCategory { get; private set; } = "Boundaries";
    public string DefaultLicenseCode { get; private set; } = string.Empty;
    public string? LicenseUrl { get; private set; }
    public bool AllowsCommercialUse { get; private set; }
    public bool HasShareAlike { get; private set; }
    public string AttributionTemplate { get; private set; } = string.Empty;
    public string TrustTier { get; private set; } = "Institutional";
    public bool IsActive { get; private set; } = true;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
}
