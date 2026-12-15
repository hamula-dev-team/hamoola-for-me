using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Domain.Entities;

/// <summary>
/// Represents a phone OTP verification challenge in <c>identity.otp_verifications</c>.
/// </summary>
public sealed class OtpVerification
{
    private OtpVerification() { }

    public Guid Id { get; private set; }
    public Guid? UserId { get; private set; }
    public string PortalCode { get; private set; } = string.Empty;
    public string CountryCode { get; private set; } = "+967";
    public string PhoneNumber { get; private set; } = string.Empty;
    public OtpPurpose Purpose { get; private set; }
    public string OtpCodeHash { get; private set; } = string.Empty;
    public short AttemptCount { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset? VerifiedAt { get; private set; }
    public DateTimeOffset? ConsumedAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    public User? User { get; private set; }
    public Portal? Portal { get; private set; }

    public static OtpVerification Create(
        Guid id,
        Guid? userId,
        string portalCode,
        string countryCode,
        string phoneNumber,
        OtpPurpose purpose,
        string otpCodeHash,
        DateTimeOffset expiresAt,
        DateTimeOffset createdAt)
    {
        return new OtpVerification
        {
            Id = id,
            UserId = userId,
            PortalCode = portalCode.Trim().ToUpperInvariant(),
            CountryCode = countryCode.Trim(),
            PhoneNumber = phoneNumber.Trim(),
            Purpose = purpose,
            OtpCodeHash = otpCodeHash,
            AttemptCount = 0,
            ExpiresAt = expiresAt,
            VerifiedAt = null,
            CreatedAt = createdAt
        };
    }

    public void IncrementAttempt()
    {
        if (AttemptCount < short.MaxValue)
        {
            AttemptCount += 1;
        }
    }

    public void MarkVerified(DateTimeOffset verifiedAt)
    {
        VerifiedAt = verifiedAt;
    }

    public void MarkConsumed(DateTimeOffset consumedAt)
    {
        var anchor = VerifiedAt ?? CreatedAt;
        ConsumedAt = consumedAt < anchor ? anchor : consumedAt;
    }
}
