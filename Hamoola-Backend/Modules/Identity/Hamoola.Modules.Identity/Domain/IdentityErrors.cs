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
}
