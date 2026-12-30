namespace Hamoola.Modules.Profiles.Domain.Enums;

public enum OperationalStatus
{
    Active,
    Suspended,
    Revoked
}

public enum ShipperType
{
    Individual,
    Business
}

public enum IdDocumentType
{
    NationalId
}

public enum DriverType
{
    Independent,
    Fleet
}

public enum LicenseCategory
{
    HeavyTransport,
    PublicWorks,
    MediumTransport
}

public static class ProfileEnumCodec
{
    public static string ToDatabaseValue(OperationalStatus status) => status switch
    {
        OperationalStatus.Active => "ACTIVE",
        OperationalStatus.Suspended => "SUSPENDED",
        OperationalStatus.Revoked => "REVOKED",
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, null)
    };

    public static string ToDatabaseValue(ShipperType type) => type switch
    {
        ShipperType.Individual => "INDIVIDUAL",
        ShipperType.Business => "BUSINESS",
        _ => throw new ArgumentOutOfRangeException(nameof(type), type, null)
    };

    public static string ToDatabaseValue(IdDocumentType docType) => docType switch
    {
        IdDocumentType.NationalId => "NATIONAL_ID",
        _ => throw new ArgumentOutOfRangeException(nameof(docType), docType, null)
    };

    public static string ToDatabaseValue(DriverType driverType) => driverType switch
    {
        DriverType.Independent => "INDEPENDENT",
        DriverType.Fleet => "FLEET",
        _ => throw new ArgumentOutOfRangeException(nameof(driverType), driverType, null)
    };

    public static string ToDatabaseValue(LicenseCategory category) => category switch
    {
        LicenseCategory.HeavyTransport => "HEAVY_TRANSPORT",
        LicenseCategory.PublicWorks => "PUBLIC_WORKS",
        LicenseCategory.MediumTransport => "MEDIUM_TRANSPORT",
        _ => throw new ArgumentOutOfRangeException(nameof(category), category, null)
    };

    public static bool TryParse<TEnum>(string? raw, out TEnum value) where TEnum : struct, Enum
    {
        value = default;
        if (string.IsNullOrWhiteSpace(raw))
        {
            return false;
        }

        var normalized = raw.Trim().Replace("_", string.Empty, StringComparison.Ordinal);
        return Enum.TryParse(normalized, ignoreCase: true, out value);
    }
}
