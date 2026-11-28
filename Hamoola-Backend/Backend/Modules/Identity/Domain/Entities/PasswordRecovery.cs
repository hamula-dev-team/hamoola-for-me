namespace Hamoola.Identity.Domain.Entities;

public class PasswordRecovery
{
    public Guid Id { get; set; }

    public Guid? UserId { get; set; }

    public string PhoneNumber { get; set; } = string.Empty;

    public byte[]? OtpHash { get; set; }

    public byte[]? RecoveryTokenHash { get; set; }

    public bool CanVerifyOtp { get; set; } = true;

    public int FailedAttempts { get; set; }

    public bool IsCompleted { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; }

    public DateTimeOffset ExpiresAtUtc { get; set; }

    public DateTimeOffset ResendAvailableAtUtc { get; set; }

    public DateTimeOffset? RecoveryTokenExpiresAtUtc { get; set; }
}
