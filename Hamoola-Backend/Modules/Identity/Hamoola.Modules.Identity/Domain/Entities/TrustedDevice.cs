namespace Hamoola.Modules.Identity.Domain.Entities;

/// <summary>
/// Persisted trusted device record in <c>identity.trusted_devices</c> for an external user account.
/// </summary>
public sealed class TrustedDevice
{
    private TrustedDevice()
    {
    }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public string DeviceId { get; private set; } = string.Empty;
    public string DeviceName { get; private set; } = string.Empty;
    public string? DeviceModel { get; private set; }
    public string? OsName { get; private set; }
    public string ClientPlatform { get; private set; } = "WEB";
    public bool IsPrimary { get; private set; }
    public string TrustSource { get; private set; } = "DEVICE_OTP";
    public DateTimeOffset? TrustExpiresAt { get; private set; }
    public DateTimeOffset FirstTrustedAt { get; private set; }
    public DateTimeOffset LastLoginAt { get; private set; }
    public string? LastSeenIp { get; private set; }
    public DateTimeOffset? RevokedAt { get; private set; }
    public string? RevokeReason { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    /// <summary>Creates a new trusted device record respecting primary-no-expiry and length invariants.</summary>
    public static TrustedDevice Create(
        Guid userId,
        string deviceId,
        string deviceName,
        string? deviceModel,
        string? osName,
        string clientPlatform,
        bool isPrimary,
        string trustSource,
        DateTimeOffset? trustExpiresAt,
        string? lastSeenIp,
        DateTimeOffset nowUtc)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(deviceId);
        ArgumentException.ThrowIfNullOrWhiteSpace(deviceName);

        var normalizedPlatform = NormalizeTrustedPlatform(clientPlatform, osName);
        var normalizedDeviceId = Truncate(deviceId.Trim(), 128)!;
        var normalizedDeviceName = Truncate(deviceName.Trim(), 120)!;
        var normalizedModel = Truncate(deviceModel, 120);
        var normalizedOs = Truncate(osName, 60);
        var normalizedIp = Truncate(lastSeenIp, 64);

        return new TrustedDevice
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            DeviceId = normalizedDeviceId,
            DeviceName = normalizedDeviceName,
            DeviceModel = normalizedModel,
            OsName = normalizedOs,
            ClientPlatform = normalizedPlatform,
            IsPrimary = isPrimary,
            TrustSource = trustSource,
            TrustExpiresAt = isPrimary ? null : trustExpiresAt,
            FirstTrustedAt = nowUtc,
            LastLoginAt = nowUtc,
            LastSeenIp = normalizedIp,
            CreatedAt = nowUtc,
            UpdatedAt = nowUtc
        };
    }

    /// <summary>Returns true when the device is neither revoked nor past its secondary trust expiry.</summary>
    public bool IsActive(DateTimeOffset nowUtc)
        => !RevokedAt.HasValue && (!TrustExpiresAt.HasValue || TrustExpiresAt.Value > nowUtc);

    /// <summary>Returns true when a non-revoked secondary device has exceeded its trust TTL.</summary>
    public bool IsExpired(DateTimeOffset nowUtc)
        => !RevokedAt.HasValue && TrustExpiresAt.HasValue && TrustExpiresAt.Value <= nowUtc;

    /// <summary>Updates device metadata and last-login telemetry upon successful login.</summary>
    public void RecordLogin(
        string deviceName,
        string? deviceModel,
        string? osName,
        string? lastSeenIp,
        DateTimeOffset nowUtc)
    {
        if (!string.IsNullOrWhiteSpace(deviceName))
        {
            DeviceName = Truncate(deviceName.Trim(), 120)!;
        }

        if (!string.IsNullOrWhiteSpace(deviceModel))
        {
            DeviceModel = Truncate(deviceModel, 120);
        }

        if (!string.IsNullOrWhiteSpace(osName))
        {
            OsName = Truncate(osName, 60);
        }

        if (!string.IsNullOrWhiteSpace(lastSeenIp))
        {
            LastSeenIp = Truncate(lastSeenIp, 64);
        }

        LastLoginAt = nowUtc < FirstTrustedAt ? FirstTrustedAt : nowUtc;
        UpdatedAt = nowUtc;
    }

    /// <summary>Refreshes hardware/OS metadata (e.g. upgrading a backfilled generic name) without altering login timestamp.</summary>
    public bool RefreshMetadata(
        string deviceName,
        string? deviceModel,
        string? osName,
        string? lastSeenIp,
        DateTimeOffset nowUtc)
    {
        var changed = false;
        if (!string.IsNullOrWhiteSpace(deviceName))
        {
            var nextName = Truncate(deviceName.Trim(), 120)!;
            if (!string.Equals(DeviceName, nextName, StringComparison.Ordinal))
            {
                DeviceName = nextName;
                changed = true;
            }
        }

        if (!string.IsNullOrWhiteSpace(deviceModel))
        {
            var nextModel = Truncate(deviceModel, 120);
            if (!string.Equals(DeviceModel, nextModel, StringComparison.Ordinal))
            {
                DeviceModel = nextModel;
                changed = true;
            }
        }

        if (!string.IsNullOrWhiteSpace(osName))
        {
            var nextOs = Truncate(osName, 60);
            if (!string.Equals(OsName, nextOs, StringComparison.Ordinal))
            {
                OsName = nextOs;
                changed = true;
            }
        }

        if (!string.IsNullOrWhiteSpace(lastSeenIp))
        {
            var nextIp = Truncate(lastSeenIp, 64);
            if (!string.Equals(LastSeenIp, nextIp, StringComparison.Ordinal))
            {
                LastSeenIp = nextIp;
                changed = true;
            }
        }

        if (changed)
        {
            UpdatedAt = nowUtc;
        }

        return changed;
    }

    /// <summary>Promotes this device to primary and clears any secondary trust expiry.</summary>
    public void PromoteToPrimary(DateTimeOffset nowUtc)
    {
        IsPrimary = true;
        TrustExpiresAt = null;
        UpdatedAt = nowUtc;
    }

    /// <summary>Demotes a previous primary device to secondary with a bounded trust TTL.</summary>
    public void DemoteFromPrimary(DateTimeOffset? secondaryTrustExpiresAt, DateTimeOffset nowUtc)
    {
        IsPrimary = false;
        TrustExpiresAt = secondaryTrustExpiresAt;
        UpdatedAt = nowUtc;
    }

    /// <summary>Revokes trust on this device with an explicit audit reason.</summary>
    public void Revoke(string reason, DateTimeOffset nowUtc)
    {
        if (RevokedAt.HasValue)
        {
            return;
        }

        RevokedAt = nowUtc < FirstTrustedAt ? FirstTrustedAt : nowUtc;
        RevokeReason = Truncate(reason, 64);
        IsPrimary = false;
        UpdatedAt = nowUtc;
    }

    public static string NormalizeTrustedPlatform(string? clientPlatform, string? osName = null)
    {
        if (string.Equals(clientPlatform, "MOBILE_ANDROID", StringComparison.OrdinalIgnoreCase))
        {
            return "MOBILE_ANDROID";
        }

        if (string.Equals(clientPlatform, "MOBILE_IOS", StringComparison.OrdinalIgnoreCase))
        {
            return "MOBILE_IOS";
        }

        if (string.Equals(clientPlatform, "MOBILE", StringComparison.OrdinalIgnoreCase))
        {
            if (!string.IsNullOrWhiteSpace(osName) &&
                (osName.Contains("iOS", StringComparison.OrdinalIgnoreCase) ||
                 osName.Contains("iPhone", StringComparison.OrdinalIgnoreCase) ||
                 osName.Contains("iPad", StringComparison.OrdinalIgnoreCase)))
            {
                return "MOBILE_IOS";
            }

            return "MOBILE_ANDROID";
        }

        return "WEB";
    }

    private static string? Truncate(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var trimmed = value.Trim();
        return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
    }
}
