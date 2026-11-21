using System.ComponentModel.DataAnnotations;

namespace Hamoola.Identity.Application;

public sealed record ChangePasswordRequest(
    [property: Required(ErrorMessage = "Validation_Required")]
    string CurrentPassword,
    [property: Required(ErrorMessage = "Validation_Required")]
    string NewPassword,
    [property: Required(ErrorMessage = "Validation_Required")]
    string ConfirmNewPassword);

public sealed record StartPasswordRecoveryRequest(
    [property: Required(ErrorMessage = "Validation_Required")]
    string PhoneNumber);

public sealed record VerifyPasswordRecoveryRequest(
    [property: Required(ErrorMessage = "Validation_Required")]
    Guid RecoveryRequestId,
    [property: Required(ErrorMessage = "Validation_Required")]
    string Otp);

public sealed record CompletePasswordRecoveryRequest(
    [property: Required(ErrorMessage = "Validation_Required")]
    string RecoveryToken,
    [property: Required(ErrorMessage = "Validation_Required")]
    string NewPassword,
    [property: Required(ErrorMessage = "Validation_Required")]
    string ConfirmNewPassword);

public sealed record PasswordRecoveryStartResponse(
    Guid RecoveryRequestId,
    DateTimeOffset ExpiresAtUtc);

public sealed record PasswordRecoveryVerificationResponse(
    string RecoveryToken,
    DateTimeOffset ExpiresAtUtc);

public enum PasswordRecoveryFailure
{
    None,
    InvalidRequest,
    InvalidOtp,
    Expired,
    Locked,
    InvalidToken,
    PasswordRejected,
    PasswordsDoNotMatch,
    CurrentPasswordIncorrect,
    DependencyUnavailable
}

public sealed record PasswordManagementResult(
    bool Succeeded,
    PasswordRecoveryFailure Failure = PasswordRecoveryFailure.None,
    PasswordRecoveryStartResponse? Start = null,
    PasswordRecoveryVerificationResponse? Verification = null);

public sealed class PasswordRecoveryRecord
{
    public Guid RecoveryRequestId { get; init; }
    public Guid? UserId { get; init; }
    public string PhoneNumberE164 { get; init; } = string.Empty;
    public byte[] OtpDigest { get; init; } = [];
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset ExpiresAtUtc { get; init; }
    public DateTimeOffset ResendAvailableAtUtc { get; init; }
    public bool CanVerifyOtp { get; set; }
    public int FailedAttempts { get; set; }
    public byte[]? RecoveryTokenHash { get; set; }
    public DateTimeOffset? RecoveryTokenExpiresAtUtc { get; set; }
    public bool IsCompleted { get; set; }
}

public interface IPasswordRecoveryStore
{
    ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken);
    Task<PasswordRecoveryRecord?> FindByIdAsync(Guid recoveryRequestId, CancellationToken cancellationToken = default);
    Task<PasswordRecoveryRecord?> FindByTokenHashAsync(byte[] tokenHash, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DateTimeOffset>> GetSendTimesAsync(string phoneNumberE164, CancellationToken cancellationToken = default);
    Task RecordSendAsync(string phoneNumberE164, DateTimeOffset sentAtUtc, CancellationToken cancellationToken = default);
    Task SaveAsync(PasswordRecoveryRecord record, CancellationToken cancellationToken = default);
    Task RemoveExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
}

public interface IPasswordManagementService
{
    Task<PasswordManagementResult> ChangePasswordAsync(
        Guid userId,
        ChangePasswordRequest request,
        CancellationToken cancellationToken);

    Task<PasswordManagementResult> StartRecoveryAsync(
        StartPasswordRecoveryRequest request,
        CancellationToken cancellationToken);

    Task<PasswordManagementResult> VerifyRecoveryOtpAsync(
        VerifyPasswordRecoveryRequest request,
        CancellationToken cancellationToken);

    Task<PasswordManagementResult> CompleteRecoveryAsync(
        CompletePasswordRecoveryRequest request,
        CancellationToken cancellationToken);
}
