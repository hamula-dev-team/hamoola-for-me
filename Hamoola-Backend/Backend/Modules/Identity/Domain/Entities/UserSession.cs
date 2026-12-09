namespace Hamoola.Identity.Domain.Entities;

public class UserSession
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public Guid? TrustedDeviceId { get; set; }

    public string ApplicationScope { get; set; } = string.Empty;

    public string ClientChannel { get; set; } = string.Empty;

    public string DeviceId { get; set; } = string.Empty;

    public string? DeviceName { get; set; }

    public string? IpAddress { get; set; }

    public string? UserAgent { get; set; }

    public bool IsActive { get; set; } = true;

    public bool IsAdministrativeSession { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; }

    public DateTimeOffset LastActivityAtUtc { get; set; }

    public DateTimeOffset ExpiresAtUtc { get; set; }

    public DateTimeOffset RefreshTokenExpiresAtUtc { get; set; }

    public DateTimeOffset? MaxSessionExpiresAtUtc { get; set; }

    public DateTimeOffset? RevokedAtUtc { get; set; }

    public string? RevokeReason { get; set; }

    public string? RevokeReasonCode { get; set; }

    public string? ReplacedByDeviceName { get; set; }

    public DateTimeOffset? ReplacedAtUtc { get; set; }

    public TrustedDevice? TrustedDevice { get; set; }

    public ICollection<RefreshToken> RefreshTokens { get; set; } = new List<RefreshToken>();
}

