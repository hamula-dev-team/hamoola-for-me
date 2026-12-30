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
    public const string RegistrationStartAccountBanned = "Identity.Registration.Start.AccountBanned";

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
    public const string AuthLoginAccountPendingDeletion = "Identity.Auth.Login.AccountPendingDeletion";
    public const string AuthLoginAccountDeleted = "Identity.Auth.Login.AccountDeleted";
    public const string AuthLoginAccountSuspended = "Identity.Auth.Login.AccountSuspended";
    public const string AuthLoginAccountRevoked = "Identity.Auth.Login.AccountRevoked";
    public const string AuthLoginDeviceOtpRequired = "Identity.Auth.Login.DeviceOtpRequired";
    public const string AuthLoginDeviceLimitReached = "Identity.Auth.Login.DeviceLimitReached";

    public const string AuthMeSuccess = "Identity.Auth.Me.Success";
    public const string AuthMeUnauthorized = "Identity.Auth.Me.Unauthorized";
    public const string AuthMeAccountLocked = "Identity.Auth.Me.AccountLocked";
    public const string AuthMeAccountBanned = "Identity.Auth.Me.AccountBanned";
    public const string AuthMeAccountPendingDeletion = "Identity.Auth.Me.AccountPendingDeletion";
    public const string AuthMeAccountDeleted = "Identity.Auth.Me.AccountDeleted";
    public const string AuthMeAccountSuspended = "Identity.Auth.Me.AccountSuspended";
    public const string AuthMeAccountRevoked = "Identity.Auth.Me.AccountRevoked";
    public const string AuthMeAccountNotFound = "Identity.Auth.Me.AccountNotFound";

    public const string AuthRefreshSuccess = "Identity.Auth.Refresh.Success";
    public const string AuthRefreshInvalidToken = "Identity.Auth.Refresh.InvalidToken";
    public const string AuthRefreshAccountInactive = "Identity.Auth.Refresh.AccountInactive";
    public const string AuthRefreshAccountLocked = "Identity.Auth.Refresh.AccountLocked";
    public const string AuthRefreshAccountBanned = "Identity.Auth.Refresh.AccountBanned";
    public const string AuthRefreshAccountPendingDeletion = "Identity.Auth.Refresh.AccountPendingDeletion";
    public const string AuthRefreshAccountDeleted = "Identity.Auth.Refresh.AccountDeleted";
    public const string AuthRefreshAccountSuspended = "Identity.Auth.Refresh.AccountSuspended";
    public const string AuthRefreshAccountRevoked = "Identity.Auth.Refresh.AccountRevoked";
    public const string AuthLogoutSuccess = "Identity.Auth.Logout.Success";

    public const string AuthChangePasswordSuccess = "Identity.Auth.ChangePassword.Success";
    public const string AuthChangePasswordInvalidInput = "Identity.Auth.ChangePassword.InvalidInput";
    public const string AuthChangePasswordInvalidCurrentPassword = "Identity.Auth.ChangePassword.InvalidCurrentPassword";
    public const string AuthChangePasswordPasswordMismatch = "Identity.Auth.ChangePassword.PasswordMismatch";
    public const string AuthChangePasswordWeakPassword = "Identity.Auth.ChangePassword.WeakPassword";
    public const string AuthChangePasswordSameAsCurrent = "Identity.Auth.ChangePassword.SameAsCurrent";

    public const string AuthSessionsListSuccess = "Identity.Auth.Sessions.List.Success";
    public const string AuthSessionRevokeSuccess = "Identity.Auth.Sessions.Revoke.Success";
    public const string AuthSessionRevokeOthersSuccess = "Identity.Auth.Sessions.RevokeOthers.Success";
    public const string AuthSessionNotFound = "Identity.Auth.Sessions.NotFound";
    public const string AuthSessionCannotRevokePrimary = "Identity.Auth.Sessions.CannotRevokePrimary";
    public const string AuthSessionSetPrimarySuccess = "Identity.Auth.Sessions.SetPrimary.Success";
    public const string AuthSessionSetPrimaryInvalidInput = "Identity.Auth.Sessions.SetPrimary.InvalidInput";
    public const string AuthSessionSetPrimaryInvalidCurrentPassword = "Identity.Auth.Sessions.SetPrimary.InvalidCurrentPassword";
    public const string AuthSessionSetPrimaryDeviceMissing = "Identity.Auth.Sessions.SetPrimary.DeviceMissing";

    public const string AuthDevicesListSuccess = "Identity.Auth.Devices.List.Success";
    public const string AuthDevicesPromotePrimarySuccess = "Identity.Auth.Devices.PromotePrimary.Success";
    public const string AuthDevicesPromotePrimaryInvalidPassword = "Identity.Auth.Devices.PromotePrimary.InvalidCurrentPassword";
    public const string AuthDevicesRemoveSuccess = "Identity.Auth.Devices.Remove.Success";
    public const string AuthDevicesRemoveInvalidPassword = "Identity.Auth.Devices.Remove.InvalidCurrentPassword";
    public const string AuthDevicesCannotRemovePrimary = "Identity.Auth.Devices.CannotRemovePrimary";
    public const string AuthDevicesNotFound = "Identity.Auth.Devices.NotFound";
    public const string AuthDevicesLogoutOthersSuccess = "Identity.Auth.Devices.LogoutOthers.Success";

    public const string AccountDeletionRequestSuccess = "Identity.Account.Deletion.Request.Success";
    public const string AccountDeletionRequestInvalidInput = "Identity.Account.Deletion.Request.InvalidInput";
    public const string AccountDeletionRequestInvalidCurrentPassword = "Identity.Account.Deletion.Request.InvalidCurrentPassword";
    public const string AccountDeletionRequestAlreadyPending = "Identity.Account.Deletion.Request.AlreadyPending";
    public const string AccountDeletionCancelSuccess = "Identity.Account.Deletion.Cancel.Success";
    public const string AccountDeletionCancelNotPending = "Identity.Account.Deletion.Cancel.NotPending";

    public const string AdminUsersListSuccess = "Identity.Admin.Users.List.Success";
    public const string AdminUsersDetailSuccess = "Identity.Admin.Users.Detail.Success";
    public const string AdminUsersNotFound = "Identity.Admin.Users.NotFound";
    public const string AdminUsersReasonRequired = "Identity.Admin.Users.ReasonRequired";
    public const string AdminUsersLockSuccess = "Identity.Admin.Users.Lock.Success";
    public const string AdminUsersLockInvalidUntil = "Identity.Admin.Users.Lock.InvalidUntil";
    public const string AdminUsersUnlockSuccess = "Identity.Admin.Users.Unlock.Success";
    public const string AdminUsersResetLockoutSuccess = "Identity.Admin.Users.ResetLockout.Success";
    public const string AdminUsersResetLockoutInvalidState = "Identity.Admin.Users.ResetLockout.InvalidState";
    public const string AdminUsersInvalidStateTransition = "Identity.Admin.Users.InvalidStateTransition";
    public const string AdminUsersBanSuccess = "Identity.Admin.Users.Ban.Success";
    public const string AdminUsersUnbanSuccess = "Identity.Admin.Users.Unban.Success";
    public const string AdminUsersChangePhoneSuccess = "Identity.Admin.Users.ChangePhone.Success";
    public const string AdminUsersChangePhoneConflict = "Identity.Admin.Users.ChangePhone.Conflict";
    public const string AdminUsersChangePhoneBlockedState = "Identity.Admin.Users.ChangePhone.BlockedState";
    public const string AdminUsersLanguageSuccess = "Identity.Admin.Users.Language.Success";
    public const string AdminUsersLanguageInvalid = "Identity.Admin.Users.Language.Invalid";

    public const string AdminAccountsNotFound = "Identity.Admin.Accounts.NotFound";
    public const string AdminAccountsSuspendSuccess = "Identity.Admin.Accounts.Suspend.Success";
    public const string AdminAccountsUnsuspendSuccess = "Identity.Admin.Accounts.Unsuspend.Success";
    public const string AdminAccountsRevokeSuccess = "Identity.Admin.Accounts.Revoke.Success";
    public const string AdminAccountsRestoreSuccess = "Identity.Admin.Accounts.Restore.Success";
    public const string AdminAccountsRestoreBlockedDeleted = "Identity.Admin.Accounts.Restore.BlockedDeleted";

    public const string AdminSessionsListSuccess = "Identity.Admin.Sessions.List.Success";
    public const string AdminSessionsRevokeSuccess = "Identity.Admin.Sessions.Revoke.Success";
    public const string AdminSessionsRevokeAllSuccess = "Identity.Admin.Sessions.RevokeAll.Success";
    public const string AdminDevicesRevokeSuccess = "Identity.Admin.Devices.Revoke.Success";
    public const string AdminDevicesCannotRevokePrimary = "Identity.Admin.Devices.CannotRevokePrimary";
    public const string AdminDevicesNotFound = "Identity.Admin.Devices.NotFound";
    public const string AdminDevicesResetPrimarySuccess = "Identity.Admin.Devices.ResetPrimary.Success";
    public const string AdminDevicesRevokeAllSuccess = "Identity.Admin.Devices.RevokeAll.Success";
    public const string AdminOtpLogsSuccess = "Identity.Admin.Otp.Logs.Success";
    public const string AdminOtpResetRateLimitSuccess = "Identity.Admin.Otp.ResetRateLimit.Success";
    public const string AdminTermsAcceptancesSuccess = "Identity.Admin.TermsAcceptances.List.Success";

    public const string AdminDeletionListSuccess = "Identity.Admin.Deletion.List.Success";
    public const string AdminDeletionNotFound = "Identity.Admin.Deletion.NotFound";
    public const string AdminDeletionAlreadyReviewed = "Identity.Admin.Deletion.AlreadyReviewed";
    public const string AdminDeletionRejectSuccess = "Identity.Admin.Deletion.Reject.Success";
    public const string AdminDeletionApproveSuccess = "Identity.Admin.Deletion.Approve.Success";

    public const string AdminPortalsListSuccess = "Identity.Admin.Portals.List.Success";
    public const string AdminPortalsNotFound = "Identity.Admin.Portals.NotFound";
    public const string AdminPortalsCannotDisableAdmin = "Identity.Admin.Portals.CannotDisableAdmin";
    public const string AdminPortalsToggleSuccess = "Identity.Admin.Portals.Toggle.Success";

    public const string AdminNationalitiesListSuccess = "Identity.Admin.Nationalities.List.Success";
    public const string AdminNationalitiesNotFound = "Identity.Admin.Nationalities.NotFound";
    public const string AdminNationalitiesConflict = "Identity.Admin.Nationalities.Conflict";
    public const string AdminNationalitiesCreateSuccess = "Identity.Admin.Nationalities.Create.Success";
    public const string AdminNationalitiesUpdateSuccess = "Identity.Admin.Nationalities.Update.Success";
    public const string AdminNationalitiesToggleSuccess = "Identity.Admin.Nationalities.Toggle.Success";

    public const string AdminTermsListSuccess = "Identity.Admin.Terms.List.Success";
    public const string AdminTermsPublishSuccess = "Identity.Admin.Terms.Publish.Success";
    public const string AdminTermsConflict = "Identity.Admin.Terms.Conflict";

    public const string AuthPolicyGetSuccess = "Identity.Auth.Policy.Success";

    public const string PasswordResetStartSuccess = "Identity.PasswordReset.Start.Success";
    public const string PasswordResetStartInvalidInput = "Identity.PasswordReset.Start.InvalidInput";
    public const string PasswordResetStartInvalidPortal = "Identity.PasswordReset.Start.InvalidPortal";
    public const string PasswordResetStartInvalidPhone = "Identity.PasswordReset.Start.InvalidPhone";
    public const string PasswordResetStartUserNotFound = "Identity.PasswordReset.Start.UserNotFound";
    public const string PasswordResetStartAccountInactive = "Identity.PasswordReset.Start.AccountInactive";
    public const string PasswordResetStartAccountLocked = "Identity.PasswordReset.Start.AccountLocked";
    public const string PasswordResetStartAccountBanned = "Identity.PasswordReset.Start.AccountBanned";
    public const string PasswordResetStartAccountPendingDeletion = "Identity.PasswordReset.Start.AccountPendingDeletion";
    public const string PasswordResetStartAccountDeleted = "Identity.PasswordReset.Start.AccountDeleted";
    public const string PasswordResetStartAccountSuspended = "Identity.PasswordReset.Start.AccountSuspended";
    public const string PasswordResetStartAccountRevoked = "Identity.PasswordReset.Start.AccountRevoked";
    public const string PasswordResetVerifySuccess = "Identity.PasswordReset.VerifyOtp.Success";
    public const string PasswordResetResetSuccess = "Identity.PasswordReset.Reset.Success";
    public const string PasswordResetResetInvalidInput = "Identity.PasswordReset.Reset.InvalidInput";
    public const string PasswordResetResetPasswordMismatch = "Identity.PasswordReset.Reset.PasswordMismatch";
    public const string PasswordResetResetWeakPassword = "Identity.PasswordReset.Reset.WeakPassword";
    public const string PasswordResetResetInvalidToken = "Identity.PasswordReset.Reset.InvalidToken";
    public const string PasswordResetResetTokenAlreadyUsed = "Identity.PasswordReset.Reset.TokenAlreadyUsed";

    public const string NationalitiesListSuccess = "Identity.Nationalities.List.Success";
    public const string NationalityGetByCodeSuccess = "Identity.Nationalities.GetByCode.Success";
    public const string NationalityGetByCodeNotFound = "Identity.Nationalities.GetByCode.NotFound";
}
