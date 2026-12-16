namespace Hamoola.Modules.Catalog.Domain.Enums;

/// <summary>
/// Driving license categories supported by Hamoola compatibility rules.
/// </summary>
public enum LicenseCategory
{
    HeavyTransport = 1,
    MediumTransport = 2,
    PublicWorks = 3
}

/// <summary>
/// Maps <see cref="LicenseCategory"/> to and from canonical PostgreSQL CHECK values.
/// </summary>
public static class LicenseCategoryCodec
{
    public static string ToDatabaseValue(LicenseCategory category) => category switch
    {
        LicenseCategory.HeavyTransport => "HEAVY_TRANSPORT",
        LicenseCategory.MediumTransport => "MEDIUM_TRANSPORT",
        LicenseCategory.PublicWorks => "PUBLIC_WORKS",
        _ => throw new ArgumentOutOfRangeException(nameof(category), category, "Unsupported license category.")
    };

    public static LicenseCategory ParseFromDatabase(string raw)
        => TryParse(raw, out var category)
            ? category
            : throw new InvalidOperationException($"Unknown license category value '{raw}' in database.");

    public static bool TryParse(string? raw, out LicenseCategory category)
    {
        switch (raw?.Trim().ToUpperInvariant())
        {
            case "HEAVY_TRANSPORT":
                category = LicenseCategory.HeavyTransport;
                return true;
            case "MEDIUM_TRANSPORT":
                category = LicenseCategory.MediumTransport;
                return true;
            case "PUBLIC_WORKS":
                category = LicenseCategory.PublicWorks;
                return true;
            default:
                category = default;
                return false;
        }
    }
}
