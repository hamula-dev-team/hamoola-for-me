namespace Hamoola.Modules.Identity.Domain.Entities;

/// <summary>
/// Persisted refresh token session for an external portal account with per-device token family rotation.
/// </summary>
public sealed class IdentityRefreshToken
{
    private IdentityRefreshToken()
    {
    }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public Guid PortalAccountId { get; private set; }
    public Guid TokenFamilyId { get; private set; }
    public string TokenHash { get; private set; } = string.Empty;
    public string ClientPlatform { get; private set; } = "WEB";
    public string? DeviceId { get; private set; }
    public Guid? TrustedDeviceId { get; private set; }
    public string? DeviceName { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset AbsoluteExpiresAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset? RevokedAt { get; private set; }
    public Guid? ReplacedByTokenId { get; private set; }
    public string? RevokeReason { get; private set; }
    public string? ClientIp { get; private set; }
    public string? UserAgent { get; private set; }

    /// <summary>Creates a newly issued refresh token bounded by both sliding and absolute session deadlines.</summary>
    public static IdentityRefreshToken Create(
        Guid userId,
        Guid portalAccountId,
        string tokenHash,
        string clientPlatform,
        string? deviceId,
        DateTimeOffset expiresAt,
        DateTimeOffset absoluteExpiresAt,
        DateTimeOffset nowUtc,
        string? clientIp,
        string? userAgent,
        Guid? tokenFamilyId = null,
        Guid? trustedDeviceId = null,
        string? deviceName = null)
    {
        var effectiveAbsolute = absoluteExpiresAt > nowUtc ? absoluteExpiresAt : expiresAt;
        var effectiveExpires = expiresAt <= effectiveAbsolute ? expiresAt : effectiveAbsolute;
        var normalizedDeviceName = string.IsNullOrWhiteSpace(deviceName)
            ? null
            : (deviceName.Trim().Length <= 120 ? deviceName.Trim() : deviceName.Trim()[..120]);

        return new IdentityRefreshToken
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            PortalAccountId = portalAccountId,
            TokenFamilyId = tokenFamilyId ?? Guid.CreateVersion7(),
            TokenHash = tokenHash,
            ClientPlatform = clientPlatform,
            DeviceId = deviceId,
            TrustedDeviceId = trustedDeviceId,
            DeviceName = normalizedDeviceName,
            ExpiresAt = effectiveExpires,
            AbsoluteExpiresAt = effectiveAbsolute,
            CreatedAt = nowUtc,
            ClientIp = clientIp,
            UserAgent = userAgent
        };
    }

    /// <summary>Marks this token as rotated and links it to its replacement token ID.</summary>
    public void MarkRotated(Guid replacementId, DateTimeOffset nowUtc)
    {
        RevokedAt = nowUtc;
        ReplacedByTokenId = replacementId;
        RevokeReason = "ROTATED";
    }

    /// <summary>Revokes the token with an explicit audit reason.</summary>
    public void Revoke(string reason, DateTimeOffset nowUtc)
    {
        if (RevokedAt.HasValue)
        {
            return;
        }

        RevokedAt = nowUtc;
        RevokeReason = reason;
    }
}
