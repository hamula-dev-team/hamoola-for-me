using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed record StartRegistrationRequest(
    Guid IdempotencyKey,
    string AccountType,
    string? RequesterProfileType,
    string FullName,
    string PhoneNumber,
    bool TermsAccepted,
    string TermsVersion);

public sealed record StartRegistrationResponse(
    Guid RegistrationBindingId,
    string RegistrationAccessToken,
    DateTimeOffset RegistrationAccessTokenExpiresAtUtc,
    RegistrationProcessStatus Status,
    string MaskedPhoneNumber,
    DateTimeOffset? OtpExpiresAtUtc,
    DateTimeOffset? ResendAvailableAtUtc);

public sealed record RegistrationStatusResponse(
    Guid RegistrationBindingId,
    UserAccountType AccountType,
    RequesterProfileType? RequesterProfileType,
    string FullName,
    RegistrationProcessStatus Status,
    string? MaskedPhoneNumber,
    Guid? IdentityUserId,
    int RetryCount,
    string? LastError,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc);

public sealed record RegistrationPhoneValidationRequest(string PhoneNumber);
public sealed record RegistrationPhoneValidationResponse(bool IsValid, bool IsAvailable, string? PhoneNumberE164);
public sealed record VerifyRegistrationOtpRequest(string Otp);
public sealed record RegistrationPhoneOperationResponse(
    Guid RegistrationBindingId,
    RegistrationProcessStatus Status,
    string? MaskedPhoneNumber,
    DateTimeOffset? OtpExpiresAtUtc,
    DateTimeOffset? ResendAvailableAtUtc,
    int FailedAttempts = 0);
public sealed record CompleteRegistrationRequest(string Password);
public sealed record CompleteRegistrationResponse(
    Guid RegistrationBindingId,
    RegistrationProcessStatus Status,
    Guid? IdentityUserId,
    int RetryCount,
    DateTimeOffset? NextRetryAtUtc);
public sealed record RecoverRegistrationRequest(StartRegistrationRequest Registration);

public sealed record RegistrationOperationResult<T>(
    bool Succeeded,
    RegistrationFailure Failure,
    T? Value = default);

public enum RegistrationFailure
{
    None,
    InvalidRequest,
    InvalidAccountType,
    InvalidRequesterProfileType,
    InvalidFullName,
    TermsNotAccepted,
    TermsVersionNotApproved,
    InvalidPhoneNumber,
    PhoneNumberAlreadyRegistered,
    IdempotencyConflict,
    RegistrationNotFound,
    InvalidAccessToken,
    AccessTokenExpired,
    InvalidOtp,
    OtpExpired,
    OtpLocked,
    ResendCooldown,
    HourlyResendLimit,
    DependencyUnavailable,
    RegistrationNotReady,
    VerificationProofExpired,
    PasswordRejected,
    ProfileCreationFailed
}

public sealed class RegistrationOptions
{
    public TimeSpan AccessTokenLifetime { get; set; } = TimeSpan.FromMinutes(30);
    public TimeSpan IdempotencyRetention { get; set; } = TimeSpan.FromHours(24);
    public string[] ApprovedTermsVersions { get; set; } = [];
}

public sealed record RegistrationSecurityKeys(byte[] HmacKey, byte[] EncryptionKey, string KeyVersion);

public sealed record ProtectedRegistrationToken(
    string Token,
    byte[] Hash,
    byte[] EncryptedToken,
    string KeyVersion,
    DateTimeOffset ExpiresAtUtc);

public interface IRegistrationTokenProtector
{
    ProtectedRegistrationToken CreateAccessToken(Guid registrationBindingId, DateTimeOffset nowUtc, TimeSpan lifetime);
    bool ValidateAccessToken(Guid registrationBindingId, string token, byte[] expectedHash, DateTimeOffset expiresAtUtc, DateTimeOffset nowUtc);
    string DecryptAccessToken(Guid registrationBindingId, byte[] encryptedToken);
    string ComputeRequestFingerprint(string canonicalRequest);
    byte[] EncryptSensitiveValue(string value, string purpose);
    string DecryptSensitiveValue(byte[] ciphertext, string purpose);
}

public sealed record RegistrationEligibilityResult(
    bool IsEligible,
    RegistrationFailure Failure,
    UserAccountType? AccountType,
    RequesterProfileType? RequesterProfileType,
    string? FullName);

public interface IRegistrationEligibilityService
{
    RegistrationEligibilityResult Validate(StartRegistrationRequest request);
}

public interface IRegistrationSessionService
{
    Task<RegistrationOperationResult<RegistrationStatusResponse>> GetRegistrationStatusAsync(
        Guid registrationBindingId,
        string accessToken,
        CancellationToken cancellationToken);

    Task<RegistrationOperationResult<StartRegistrationResponse>> RefreshRegistrationAccessAsync(
        Guid registrationBindingId,
        string accessToken,
        CancellationToken cancellationToken);

    Task<bool> ValidateRegistrationAccessTokenAsync(
        Guid registrationBindingId,
        string accessToken,
        CancellationToken cancellationToken);

    Task<bool> ExpireRegistrationAsync(
        Guid registrationBindingId,
        CancellationToken cancellationToken);
}

public interface IRegistrationPhoneVerificationService
{
    Task<RegistrationOperationResult<RegistrationPhoneOperationResponse>> VerifyOtpAsync(
        Guid registrationBindingId,
        string accessToken,
        string otp,
        string clientIpAddress,
        CancellationToken cancellationToken);

    Task<RegistrationOperationResult<RegistrationPhoneOperationResponse>> ResendOtpAsync(
        Guid registrationBindingId,
        string accessToken,
        string clientIpAddress,
        CancellationToken cancellationToken);
}

public interface IUserProfileCreationService
{
    Task<ProfileCreationResult> CreateUserProfileAsync(
        CreateUserProfileRequest request,
        CancellationToken cancellationToken);
}

public sealed record CreateUserProfileRequest(
    Guid IdentityUserId,
    UserAccountType AccountType,
    RequesterProfileType? RequesterProfileType,
    string FullName);

public sealed record ProfileCreationResult(
    bool Succeeded,
    Guid? UserProfileId,
    RegistrationFailure Failure = RegistrationFailure.None,
    bool IsTransient = false);
