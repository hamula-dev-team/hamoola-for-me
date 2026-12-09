namespace Hamoola.Identity.Domain.Entities;

public class DeviceVerificationChallenge
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public Guid? LoginAttemptId { get; set; }

    public Guid? TrustedDeviceId { get; set; }

    public string DeviceUuid { get; set; } = string.Empty;

    public string? DeviceName { get; set; }

    public string? Platform { get; set; }

    public string ClientChannel { get; set; } = string.Empty;

    public string ApplicationScope { get; set; } = string.Empty;

    public string Purpose { get; set; } = string.Empty;

    public string PhoneNumberE164 { get; set; } = string.Empty;

    public byte[] OtpDigest { get; set; } = [];

    public string HmacKeyVersion { get; set; } = string.Empty;

    public bool CanVerifyOtp { get; set; }

    public int FailedAttempts { get; set; }

    public int ResendCount { get; set; }

    public DateTimeOffset? LastSentAtUtc { get; set; }

    public DateTimeOffset? ResendAvailableAtUtc { get; set; }

    public DateTimeOffset? ExpiresAtUtc { get; set; }

    public bool IsConsumed { get; set; }

    public DateTimeOffset? ConsumedAtUtc { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; }

    public Guid? UserSessionId { get; set; }

    public TrustedDevice? TrustedDevice { get; set; }

    public UserSession? UserSession { get; set; }
}
