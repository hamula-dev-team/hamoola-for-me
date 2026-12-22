namespace Hamoola.Modules.Identity.Domain.Enums;

public enum UserRole
{
    Shipper = 1,
    Driver = 2,
    Partner = 3
}

public enum UserGlobalStatus
{
    Active = 1,
    Locked = 2,
    Banned = 3,
    PendingDeletion = 4,
    Deleted = 5
}

public enum AccountDeletionRequestStatus
{
    Pending = 1,
    Cancelled = 2,
    Rejected = 3,
    Approved = 4
}

public enum PortalCategory
{
    PublicInfo = 1,
    Transactional = 2,
    Admin = 3
}

public enum PortalAuthMethod
{
    None = 1,
    Phone = 2,
    EmailPassword = 3
}

public enum PortalAccountType
{
    ShipperIndividual = 1,
    ShipperBusiness = 2,
    Driver = 3,
    DriverIndependent = 4,
    DriverFleet = 5,
    TransportPartner = 6
}

public enum AccountVerificationStatus
{
    Unverified = 1,
    UnderReview = 2,
    Verified = 3,
    Rejected = 4
}

public enum PortalAccountStatus
{
    Active = 1,
    Suspended = 2,
    Revoked = 3
}

public enum OtpPurpose
{
    Registration = 1,
    PasswordReset = 2,
    PhoneChange = 3,
    DeviceVerification = 4
}

/// <summary>
/// Centralized bidirectional codec mapping Identity enums to canonical PostgreSQL string codes.
/// </summary>
public static class IdentityEnumCodec
{
    private static readonly Dictionary<Type, (IReadOnlyDictionary<Enum, string> ToDb, IReadOnlyDictionary<string, Enum> FromDb)> Maps = new()
    {
        [typeof(UserRole)] = BuildMap(
            (UserRole.Shipper, "SHIPPER"),
            (UserRole.Driver, "DRIVER"),
            (UserRole.Partner, "PARTNER")),
        [typeof(UserGlobalStatus)] = BuildMap(
            (UserGlobalStatus.Active, "ACTIVE"),
            (UserGlobalStatus.Locked, "LOCKED"),
            (UserGlobalStatus.Banned, "BANNED"),
            (UserGlobalStatus.PendingDeletion, "PENDING_DELETION"),
            (UserGlobalStatus.Deleted, "DELETED")),
        [typeof(AccountDeletionRequestStatus)] = BuildMap(
            (AccountDeletionRequestStatus.Pending, "PENDING"),
            (AccountDeletionRequestStatus.Cancelled, "CANCELLED"),
            (AccountDeletionRequestStatus.Rejected, "REJECTED"),
            (AccountDeletionRequestStatus.Approved, "APPROVED")),
        [typeof(PortalCategory)] = BuildMap(
            (PortalCategory.PublicInfo, "PUBLIC_INFO"),
            (PortalCategory.Transactional, "TRANSACTIONAL"),
            (PortalCategory.Admin, "ADMIN")),
        [typeof(PortalAuthMethod)] = BuildMap(
            (PortalAuthMethod.None, "NONE"),
            (PortalAuthMethod.Phone, "PHONE"),
            (PortalAuthMethod.EmailPassword, "EMAIL_PASSWORD")),
        [typeof(PortalAccountType)] = BuildMap(
            (PortalAccountType.ShipperIndividual, "SHIPPER_INDIVIDUAL"),
            (PortalAccountType.ShipperBusiness, "SHIPPER_BUSINESS"),
            (PortalAccountType.Driver, "DRIVER"),
            (PortalAccountType.DriverIndependent, "DRIVER_INDEPENDENT"),
            (PortalAccountType.DriverFleet, "DRIVER_FLEET"),
            (PortalAccountType.TransportPartner, "TRANSPORT_PARTNER")),
        [typeof(AccountVerificationStatus)] = BuildMap(
            (AccountVerificationStatus.Unverified, "UNVERIFIED"),
            (AccountVerificationStatus.UnderReview, "UNDER_REVIEW"),
            (AccountVerificationStatus.Verified, "VERIFIED"),
            (AccountVerificationStatus.Rejected, "REJECTED")),
        [typeof(PortalAccountStatus)] = BuildMap(
            (PortalAccountStatus.Active, "ACTIVE"),
            (PortalAccountStatus.Suspended, "SUSPENDED"),
            (PortalAccountStatus.Revoked, "REVOKED")),
        [typeof(OtpPurpose)] = BuildMap(
            (OtpPurpose.Registration, "REGISTRATION"),
            (OtpPurpose.PasswordReset, "PASSWORD_RESET"),
            (OtpPurpose.PhoneChange, "PHONE_CHANGE"),
            (OtpPurpose.DeviceVerification, "DEVICE_VERIFICATION"))
    };

    public static string ToDatabaseValue<TEnum>(TEnum value) where TEnum : struct, Enum
    {
        if (Maps.TryGetValue(typeof(TEnum), out var map) && map.ToDb.TryGetValue(value, out var code))
        {
            return code;
        }

        throw new ArgumentOutOfRangeException(nameof(value), value, $"Unsupported enum value for {typeof(TEnum).Name}.");
    }

    public static bool TryParse<TEnum>(string? raw, out TEnum value) where TEnum : struct, Enum
    {
        if (!string.IsNullOrWhiteSpace(raw) &&
            Maps.TryGetValue(typeof(TEnum), out var map) &&
            map.FromDb.TryGetValue(raw.Trim().ToUpperInvariant(), out var boxed))
        {
            value = (TEnum)boxed;
            return true;
        }

        value = default;
        return false;
    }

    public static TEnum ParseFromDatabase<TEnum>(string raw) where TEnum : struct, Enum
        => TryParse<TEnum>(raw, out var value)
            ? value
            : throw new InvalidOperationException($"Unknown {typeof(TEnum).Name} value '{raw}' in database.");

    private static (IReadOnlyDictionary<Enum, string>, IReadOnlyDictionary<string, Enum>) BuildMap<TEnum>(
        params (TEnum Value, string Code)[] entries) where TEnum : struct, Enum
    {
        var toDb = new Dictionary<Enum, string>(entries.Length);
        var fromDb = new Dictionary<string, Enum>(entries.Length, StringComparer.Ordinal);
        foreach (var (value, code) in entries)
        {
            toDb[value] = code;
            fromDb[code] = value;
        }

        return (toDb, fromDb);
    }
}
