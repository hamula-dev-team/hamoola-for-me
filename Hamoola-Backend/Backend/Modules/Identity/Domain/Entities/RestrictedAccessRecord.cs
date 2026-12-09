namespace Hamoola.Identity.Domain.Entities;

public class RestrictedAccessRecord
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public Guid IssuanceAttemptId { get; set; }

    public Guid LoginAttemptId { get; set; }

    public Guid? TrustedDeviceId { get; set; }

    public string DeviceUuid { get; set; } = string.Empty;

    public string? DeviceName { get; set; }

    public string ClientChannel { get; set; } = string.Empty;

    public string ApplicationScope { get; set; } = string.Empty;

    public byte[]? CredentialHash { get; set; }

    public string? CredentialKeyVersion { get; set; }

    public string IssuanceStatus { get; set; } = string.Empty;

    public string SupportReviewStatus { get; set; } = "NotRequired";

    public DateTimeOffset IssuanceStartedAtUtc { get; set; }

    public DateTimeOffset? IssuedAtUtc { get; set; }

    public DateTimeOffset? ExpiresAtUtc { get; set; }

    public DateTimeOffset? LastStatusCheckedAtUtc { get; set; }

    public DateTimeOffset? SupportReviewRequiredAtUtc { get; set; }

    public Guid? ReplacesRecordId { get; set; }

    public DateTimeOffset? ReplacedAtUtc { get; set; }

    public DateTimeOffset? RevokedAtUtc { get; set; }

    public string? RevokeReasonCode { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; }

    public DateTimeOffset UpdatedAtUtc { get; set; }

    public TrustedDevice? TrustedDevice { get; set; }

    public RestrictedAccessRecord? ReplacesRecord { get; set; }
}
