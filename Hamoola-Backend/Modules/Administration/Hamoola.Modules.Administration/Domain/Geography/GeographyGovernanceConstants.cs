namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>Allowed domain values and validation sets for Geography v1 hierarchy, classification, and spatial governance.</summary>
public static class GeographyGovernanceConstants
{
    public static readonly IReadOnlySet<string> DataSources = new HashSet<string>(StringComparer.Ordinal)
    {
        "Manual",
        "OCHA_HDX",
        "GeoBoundaries",
        "OSM_Nominatim",
        "ShipperSuggestion",
    };

    public static readonly IReadOnlySet<string> VerificationStatuses = new HashSet<string>(StringComparer.Ordinal)
    {
        "Draft",
        "NeedsReview",
        "Verified",
    };

    public static readonly IReadOnlySet<string> BoundaryQualities = new HashSet<string>(StringComparer.Ordinal)
    {
        "None",
        "Approximate",
        "Exact",
    };

    public static readonly IReadOnlySet<string> SettlementKinds = new HashSet<string>(StringComparer.Ordinal)
    {
        "City",
        "TownOrVillage",
    };

    public static readonly IReadOnlySet<string> LocalUnitKinds = new HashSet<string>(StringComparer.Ordinal)
    {
        "Neighborhood",
        "UzlahOrSector",
    };

    public static readonly IReadOnlySet<string> HubKinds = new HashSet<string>(StringComparer.Ordinal)
    {
        "Port",
        "BorderCrossing",
        "IndustrialZone",
    };

    public static readonly IReadOnlySet<string> SuggestionTargetLevels = new HashSet<string>(StringComparer.Ordinal)
    {
        "City",
        "District",
        "LogisticsHub",
    };

    public static readonly IReadOnlySet<string> SuggestionStatuses = new HashSet<string>(StringComparer.Ordinal)
    {
        "Pending",
        "Promoted",
        "Merged",
        "Archived",
    };
}
