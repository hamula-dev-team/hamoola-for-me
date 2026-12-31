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
        "GeoNames",
        "Saudi_MOMRAH",
        "Yemen_OpenSource",
        "ShipperSuggestion",
    };

    /// <summary>Explicit mapping from entity `data_source` values to `administration.geo_sources.source_code`.</summary>
    public static readonly IReadOnlyDictionary<string, string> DataSourceToRegistryCode =
        new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["OCHA_HDX"] = "OCHA_HDX_COD",
            ["GeoBoundaries"] = "GEOBOUNDARIES_V6",
            ["OSM_Nominatim"] = "OSM_READONLY",
            ["GeoNames"] = "GEONAMES",
            ["Saudi_MOMRAH"] = "SAUDI_MOMRAH",
            ["Yemen_OpenSource"] = "YEMEN_INFO",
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
