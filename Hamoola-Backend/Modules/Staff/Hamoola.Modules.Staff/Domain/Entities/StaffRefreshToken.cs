namespace Hamoola.Modules.Staff.Domain.Entities;

/// <summary>
/// Persisted refresh token session for an internal staff member with family-based rotation tracking.
/// </summary>
public sealed class StaffRefreshToken
{
    private StaffRefreshToken()
    {
    }

    public Guid Id { get; private set; }
    public Guid StaffId { get; private set; }
    public Guid TokenFamilyId { get; private set; }
    public string TokenHash { get; private set; } = string.Empty;
    public string ClientPlatform { get; private set; } = "WEB";
    public string? DeviceId { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset? RevokedAt { get; private set; }
    public Guid? ReplacedByTokenId { get; private set; }
    public string? RevokeReason { get; private set; }
    public string? ClientIp { get; private set; }
    public string? UserAgent { get; private set; }

    /// <summary>Creates a newly issued root refresh token inside a fresh token family.</summary>
    public static StaffRefreshToken Create(
        Guid staffId,
        string tokenHash,
        string clientPlatform,
        string? deviceId,
        DateTimeOffset expiresAt,
        DateTimeOffset nowUtc,
        string? clientIp,
        string? userAgent,
        Guid? tokenFamilyId = null)
    {
        return new StaffRefreshToken
        {
            Id = Guid.CreateVersion7(),
            StaffId = staffId,
            TokenFamilyId = tokenFamilyId ?? Guid.CreateVersion7(),
            TokenHash = tokenHash,
            ClientPlatform = clientPlatform,
            DeviceId = deviceId,
            ExpiresAt = expiresAt,
            CreatedAt = nowUtc,
            ClientIp = clientIp,
            UserAgent = userAgent
        };
    }

    /// <summary>Indicates whether the token has not been revoked and has not yet expired.</summary>
    public bool IsActiveAt(DateTimeOffset nowUtc) =>
        !RevokedAt.HasValue && ExpiresAt > nowUtc;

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
