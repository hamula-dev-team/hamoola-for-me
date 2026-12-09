namespace Hamoola.Identity.Domain.Entities;

public class DeviceOtpSendLog
{
    public Guid Id { get; set; }

    public Guid ChallengeId { get; set; }

    public Guid UserId { get; set; }

    public string PhoneNumberE164 { get; set; } = string.Empty;

    public string Purpose { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public DateTimeOffset SentAtUtc { get; set; }

    public DateTimeOffset? ReservationExpiresAtUtc { get; set; }

    public DateTimeOffset? CompletedAtUtc { get; set; }

    public DeviceVerificationChallenge? Challenge { get; set; }
}
