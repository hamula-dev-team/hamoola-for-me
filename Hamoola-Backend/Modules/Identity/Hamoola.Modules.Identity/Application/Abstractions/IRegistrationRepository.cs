using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Abstractions;

public enum OtpVerificationStatusCode
{
    Verified = 1,
    NotFound = 2,
    Expired = 3,
    MaxAttemptsExceeded = 4,
    InvalidCode = 5
}

public sealed record OtpVerificationOutcome(
    OtpVerificationStatusCode Status,
    Guid? UserId = null,
    Guid? PortalAccountId = null,
    Guid? OtpId = null,
    UserRole? Role = null,
    string? PortalCode = null,
    int RemainingAttempts = 0);

public interface IRegistrationRepository
{
    Task<Portal?> GetActiveTransactionalPortalAsync(string portalCode, CancellationToken cancellationToken);
    Task<TermsVersion?> GetActiveTermsByIdAsync(Guid termsVersionId, CancellationToken cancellationToken);
    Task<User?> FindUserByPhoneAsync(string countryCode, string phoneNumber, CancellationToken cancellationToken);
    Task<UserPortalAccount?> GetPortalAccountByUserIdAsync(Guid userId, CancellationToken cancellationToken);
    Task<bool> HasTermsAcceptanceAsync(Guid userId, Guid termsVersionId, CancellationToken cancellationToken);
    Task<OtpVerification?> GetLatestOpenOtpAsync(string countryCode, string phoneNumber, string portalCode, OtpPurpose purpose, CancellationToken cancellationToken);
    Task<int> CountRecentOtpRequestsAsync(string countryCode, string phoneNumber, DateTimeOffset sinceUtc, CancellationToken cancellationToken);
    Task<bool> HasActiveUnverifiedOtpAsync(string countryCode, string phoneNumber, DateTimeOffset nowUtc, CancellationToken cancellationToken);
    Task DeleteUnverifiedOrphanUserAsync(Guid userId, CancellationToken cancellationToken);

    Task SaveRegistrationAndOtpAsync(
        User user,
        UserPortalAccount? newAccount,
        UserTermsAcceptance? newAcceptance,
        OtpVerification otp,
        bool isNewUser,
        CancellationToken cancellationToken);

    Task SaveOtpChallengeAsync(OtpVerification otp, CancellationToken cancellationToken);
    Task DeleteOtpChallengeAsync(Guid otpId, CancellationToken cancellationToken);

    Task<OtpVerificationOutcome> VerifyLatestOtpAtomicAsync(
        string countryCode,
        string phoneNumber,
        string portalCode,
        OtpPurpose purpose,
        string providedCode,
        int maxAttempts,
        DateTimeOffset nowUtc,
        Func<Guid, string, string, bool> verifyHash,
        CancellationToken cancellationToken);
}
