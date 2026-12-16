namespace Hamoola.Modules.Identity.Domain;

/// <summary>
/// Deterministic hierarchical keys for the Identity module (<c>Identity.&lt;Feature&gt;.&lt;Endpoint&gt;.&lt;Case&gt;</c>).
/// </summary>
public static class IdentityErrors
{
    public const string PortalsListSuccess = "Identity.Portals.List.Success";

    public const string TermsGetActiveSuccess = "Identity.Terms.GetActive.Success";
    public const string TermsGetActiveInvalidRole = "Identity.Terms.GetActive.InvalidRole";
    public const string TermsGetActiveNotFound = "Identity.Terms.GetActive.NotFound";

    public const string RegistrationStartSuccess = "Identity.Registration.Start.Success";
    public const string RegistrationStartInvalidInput = "Identity.Registration.Start.InvalidInput";
    public const string RegistrationStartInvalidNames = "Identity.Registration.Start.InvalidNames";
    public const string RegistrationStartInvalidPhone = "Identity.Registration.Start.InvalidPhone";
    public const string RegistrationStartInvalidPortal = "Identity.Registration.Start.InvalidPortal";
    public const string RegistrationStartInvalidTerms = "Identity.Registration.Start.InvalidTerms";
    public const string RegistrationStartAlreadyRegistered = "Identity.Registration.Start.AlreadyRegistered";
    public const string RegistrationStartPhoneBelongsToDifferentRole = "Identity.Registration.Start.PhoneBelongsToDifferentRole";
    public const string RegistrationStartPendingRegistrationActive = "Identity.Registration.Start.PendingRegistrationActive";

    public const string OtpResendSuccess = "Identity.Otp.Resend.Success";
    public const string OtpResendInvalidInput = "Identity.Otp.Resend.InvalidInput";
    public const string OtpResendInvalidPhone = "Identity.Otp.Resend.InvalidPhone";
    public const string OtpResendInvalidPortal = "Identity.Otp.Resend.InvalidPortal";
    public const string OtpResendUserNotFound = "Identity.Otp.Resend.UserNotFound";
    public const string OtpResendAlreadyCompleted = "Identity.Otp.Resend.AlreadyCompleted";
    public const string OtpResendCooldownActive = "Identity.Otp.Resend.CooldownActive";
    public const string OtpResendRateLimitExceeded = "Identity.Otp.Resend.RateLimitExceeded";
    public const string OtpResendDeliveryFailed = "Identity.Otp.Resend.DeliveryFailed";

    public const string OtpVerifySuccess = "Identity.Otp.Verify.Success";
    public const string OtpVerifyInvalidInput = "Identity.Otp.Verify.InvalidInput";
    public const string OtpVerifyInvalidPhone = "Identity.Otp.Verify.InvalidPhone";
    public const string OtpVerifyInvalidPortal = "Identity.Otp.Verify.InvalidPortal";
    public const string OtpVerifyChallengeNotFound = "Identity.Otp.Verify.ChallengeNotFound";
    public const string OtpVerifyExpired = "Identity.Otp.Verify.Expired";
    public const string OtpVerifyMaxAttemptsExceeded = "Identity.Otp.Verify.MaxAttemptsExceeded";
    public const string OtpVerifyInvalidCode = "Identity.Otp.Verify.InvalidCode";

    public const string AuthSetPasswordSuccess = "Identity.Auth.SetPassword.Success";
    public const string AuthSetPasswordInvalidInput = "Identity.Auth.SetPassword.InvalidInput";
    public const string AuthSetPasswordPasswordMismatch = "Identity.Auth.SetPassword.PasswordMismatch";
    public const string AuthSetPasswordWeakPassword = "Identity.Auth.SetPassword.WeakPassword";
    public const string AuthSetPasswordInvalidToken = "Identity.Auth.SetPassword.InvalidToken";
    public const string AuthSetPasswordAlreadySet = "Identity.Auth.SetPassword.AlreadySet";
    public const string AuthSetPasswordTokenAlreadyUsed = "Identity.Auth.SetPassword.TokenAlreadyUsed";

    public const string AuthLoginSuccess = "Identity.Auth.Login.Success";
    public const string AuthLoginInvalidInput = "Identity.Auth.Login.InvalidInput";
    public const string AuthLoginInvalidPhone = "Identity.Auth.Login.InvalidPhone";
    public const string AuthLoginInvalidPortal = "Identity.Auth.Login.InvalidPortal";
    public const string AuthLoginInvalidCredentials = "Identity.Auth.Login.InvalidCredentials";
    public const string AuthLoginRegistrationIncomplete = "Identity.Auth.Login.RegistrationIncomplete";
    public const string AuthLoginWrongPortal = "Identity.Auth.Login.WrongPortal";
    public const string AuthLoginAccountLocked = "Identity.Auth.Login.AccountLocked";
    public const string AuthLoginAccountBanned = "Identity.Auth.Login.AccountBanned";
    public const string AuthLoginAccountSuspended = "Identity.Auth.Login.AccountSuspended";

    public const string AuthMeSuccess = "Identity.Auth.Me.Success";
    public const string AuthMeUnauthorized = "Identity.Auth.Me.Unauthorized";
    public const string AuthMeAccountBanned = "Identity.Auth.Me.AccountBanned";
    public const string AuthMeAccountSuspended = "Identity.Auth.Me.AccountSuspended";
    public const string AuthMeAccountNotFound = "Identity.Auth.Me.AccountNotFound";
}
