namespace Hamoola.Identity.Domain.Entities;

public class OtpChallenge
{
    public Guid Id { get; set; }

    public Guid RegistrationBindingId { get; set; }

    public string PhoneNumber { get; set; } = string.Empty;

    public string CodeHash { get; set; } = string.Empty;

    public string HmacKeyVersion { get; set; } = string.Empty;

    public DateTimeOffset ExpiresAtUtc { get; set; }

    public DateTimeOffset ResendAvailableAtUtc { get; set; }

    public int AttemptCount { get; set; }

    public int ResendCount { get; set; }

    public int State { get; set; }

    public bool IsConsumed { get; set; }

    public DateTimeOffset? ConsumedAtUtc { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; }
}
