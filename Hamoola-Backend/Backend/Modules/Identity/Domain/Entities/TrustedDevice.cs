namespace Hamoola.Identity.Domain.Entities;

public class TrustedDevice
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public string DeviceUuid { get; set; } = string.Empty;

    public byte[] DeviceSecretTokenHash { get; set; } = [];

    public byte[]? PreviousDeviceSecretTokenHash { get; set; }

    public DateTimeOffset? PreviousSecretGraceUntilUtc { get; set; }

    public string SecretKeyVersion { get; set; } = "v1";

    public string DeviceName { get; set; } = string.Empty;

    public string Platform { get; set; } = string.Empty;

    public string ClientChannel { get; set; } = string.Empty;

    public bool IsPrimary { get; set; }

    public DateTimeOffset TrustedAtUtc { get; set; }

    public DateTimeOffset TrustExpiresAtUtc { get; set; }

    public DateTimeOffset LastActiveAtUtc { get; set; }

    public bool IsRevoked { get; set; }

    public DateTimeOffset? RevokedAtUtc { get; set; }

    public string? RevokeReason { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; }

    public DateTimeOffset UpdatedAtUtc { get; set; }
}
