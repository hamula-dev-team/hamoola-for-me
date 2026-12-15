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
    public DateTimeOffset CreatedAt { get; private set; }

    public User? User { get; private set; }
    public Portal? Portal { get; private set; }
}
