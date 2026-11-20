namespace Hamoola.BuildingBlocks.Contracts.Identity;

public interface IIdentityRegistrationOtp
{
    Task<IdentityPhoneValidationResult> ValidatePhoneNumberAsync(
        string phoneNumber,
        CancellationToken cancellationToken);

    Task<IdentityOtpResult> StartOtpChallengeAsync(
        Guid registrationBindingId,
        string phoneNumber,
        string clientIpAddress,
        CancellationToken cancellationToken);

    Task<IdentityOtpResult> VerifyOtpAsync(
        Guid registrationBindingId,
        string otp,
        string clientIpAddress,
        CancellationToken cancellationToken);

    Task<IdentityOtpResult> ResendOtpAsync(
        Guid registrationBindingId,
        string clientIpAddress,
        CancellationToken cancellationToken);

    Task<IdentityOtpChallengeStatus?> GetOtpChallengeStatusAsync(
        Guid registrationBindingId,
        CancellationToken cancellationToken);

    Task<IdentityVerificationProof?> GetCurrentVerificationProofAsync(
        Guid registrationBindingId,
        CancellationToken cancellationToken);
}

public sealed record IdentityVerificationProof(string Proof, DateTimeOffset ExpiresAtUtc);

public sealed record IdentityPhoneValidationResult(
    bool IsValid,
    bool IsAvailable,
    string? PhoneNumberE164);

public sealed record IdentityOtpResult(
    bool Succeeded,
    IdentityOtpFailure Failure,
    Guid? ChallengeId = null,
    string? PhoneNumberE164 = null,
    DateTimeOffset? ExpiresAtUtc = null,
    DateTimeOffset? ResendAvailableAtUtc = null,
    int FailedAttempts = 0,
    string? VerificationProof = null,
    DateTimeOffset? VerificationProofExpiresAtUtc = null);

public sealed record IdentityOtpChallengeStatus(
    Guid RegistrationBindingId,
    string PhoneNumberMasked,
    IdentityOtpChallengeState State,
    DateTimeOffset ExpiresAtUtc,
    DateTimeOffset ResendAvailableAtUtc,
    int FailedAttempts,
    int ResendCount);

public enum IdentityOtpFailure
{
    None,
    InvalidPhoneNumber,
    PhoneNumberAlreadyRegistered,
    ChallengeAlreadyExists,
    ChallengeNotFound,
    ChallengeExpired,
    InvalidCode,
    TooManyAttempts,
    ResendCooldown,
    HourlyResendLimit,
    AlreadyVerified,
    DeliveryFailed
}

public enum IdentityOtpChallengeState
{
    Pending,
    Expired,
    Locked,
    Verified
}
