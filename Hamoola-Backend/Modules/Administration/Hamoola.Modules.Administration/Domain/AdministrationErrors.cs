namespace Hamoola.Modules.Administration.Domain;

/// <summary>
/// Deterministic hierarchical keys for the Administration module.
/// </summary>
public static class AdministrationErrors
{
    public const string SystemSettingsListSuccess = "Administration.SystemSettings.List.Success";

    public const string SystemSettingsGetByKeySuccess = "Administration.SystemSettings.GetByKey.Success";
    public const string SystemSettingsGetByKeyNotFound = "Administration.SystemSettings.GetByKey.NotFound";

    public const string SystemSettingsUpdateSuccess = "Administration.SystemSettings.Update.Success";
    public const string SystemSettingsUpdateNotFound = "Administration.SystemSettings.Update.NotFound";
    public const string SystemSettingsUpdateReadOnly = "Administration.SystemSettings.Update.ReadOnlySetting";
    public const string SystemSettingsUpdateConcurrencyConflict = "Administration.SystemSettings.Update.ConcurrencyConflict";
    public const string SystemSettingsUpdateInvalidValue = "Administration.SystemSettings.Update.InvalidValue";
    public const string SystemSettingsUpdateOutOfBounds = "Administration.SystemSettings.Update.OutOfBounds";
    public const string SystemSettingsUpdateForbidden = "Administration.SystemSettings.Update.Forbidden";

    public const string AuthLoginSuccess = "Administration.Auth.Login.Success";
    public const string AuthLoginInvalidInput = "Administration.Auth.Login.InvalidInput";
    public const string AuthLoginInvalidCredentials = "Administration.Auth.Login.InvalidCredentials";
    public const string AuthLoginAccountInactive = "Administration.Auth.Login.AccountInactive";
    public const string AuthLoginAccountLocked = "Administration.Auth.Login.AccountLocked";
    public const string AuthLoginNoActivePermissions = "Administration.Auth.Login.NoActivePermissions";

    public const string AuthMeSuccess = "Administration.Auth.Me.Success";
    public const string AuthMeUnauthorized = "Administration.Auth.Me.Unauthorized";
    public const string AuthMeAccountInactive = "Administration.Auth.Me.AccountInactive";
    public const string AuthMeNoActivePermissions = "Administration.Auth.Me.NoActivePermissions";

    public const string DepartmentsListSuccess = "Administration.Departments.List.Success";
    public const string RolesListSuccess = "Administration.Roles.List.Success";
    public const string PermissionsListSuccess = "Administration.Permissions.List.Success";

    public const string StaffListSuccess = "Administration.Staff.List.Success";
    public const string StaffGetByIdSuccess = "Administration.Staff.GetById.Success";
    public const string StaffGetByIdNotFound = "Administration.Staff.GetById.NotFound";

    public const string StaffCreateSuccess = "Administration.Staff.Create.Success";
    public const string StaffCreateInvalidInput = "Administration.Staff.Create.InvalidInput";
    public const string StaffCreateWeakPassword = "Administration.Staff.Create.WeakPassword";
    public const string StaffCreateEmailAlreadyExists = "Administration.Staff.Create.EmailAlreadyExists";
    public const string StaffCreateDepartmentNotFoundOrInactive = "Administration.Staff.Create.DepartmentNotFoundOrInactive";
    public const string StaffCreateAtLeastOneRoleRequired = "Administration.Staff.Create.AtLeastOneRoleRequired";
    public const string StaffCreateInvalidOrInactiveRole = "Administration.Staff.Create.InvalidOrInactiveRole";
    public const string StaffCreateInvalidOrInactivePermission = "Administration.Staff.Create.InvalidOrInactivePermission";
    public const string StaffCreateDirectPermissionDepartmentMismatch = "Administration.Staff.Create.DirectPermissionDepartmentMismatch";
    public const string StaffCreateAuditReasonRequired = "Administration.Staff.Create.AuditReasonRequired";
    public const string StaffCreateForbidden = "Administration.Staff.Create.Forbidden";
    public const string StaffUpdateAccessSuccess = "Administration.Staff.UpdateAccess.Success";
    public const string StaffUpdateAccessInvalidInput = "Administration.Staff.UpdateAccess.InvalidInput";
    public const string StaffUpdateAccessNotFound = "Administration.Staff.UpdateAccess.NotFound";
    public const string StaffUpdateAccessConcurrencyConflict = "Administration.Staff.UpdateAccess.ConcurrencyConflict";
    public const string StaffUpdateAccessDepartmentNotFoundOrInactive = "Administration.Staff.UpdateAccess.DepartmentNotFoundOrInactive";
    public const string StaffUpdateAccessAtLeastOneRoleRequired = "Administration.Staff.UpdateAccess.AtLeastOneRoleRequired";
    public const string StaffUpdateAccessInvalidOrInactiveRole = "Administration.Staff.UpdateAccess.InvalidOrInactiveRole";
    public const string StaffUpdateAccessInvalidOrInactivePermission = "Administration.Staff.UpdateAccess.InvalidOrInactivePermission";
    public const string StaffUpdateAccessDirectPermissionDepartmentMismatch = "Administration.Staff.UpdateAccess.DirectPermissionDepartmentMismatch";
    public const string StaffUpdateAccessInactiveStaff = "Administration.Staff.UpdateAccess.InactiveStaff";
    public const string StaffUpdateAccessProtectedDepartmentLocked = "Administration.Staff.UpdateAccess.ProtectedDepartmentLocked";
    public const string StaffUpdateAccessProtectedSuperAdminRequired = "Administration.Staff.UpdateAccess.ProtectedSuperAdminRequired";
    public const string StaffUpdateAccessCannotSelfRevokeSuperAdmin = "Administration.Staff.UpdateAccess.CannotSelfRevokeSuperAdmin";
    public const string StaffUpdateAccessCannotRevokeLastSuperAdmin = "Administration.Staff.UpdateAccess.CannotRevokeLastSuperAdmin";
    public const string StaffUpdateAccessCannotSelfGrantAccess = "Administration.Staff.UpdateAccess.CannotSelfGrantAccess";
    public const string StaffUpdateAccessAuditReasonRequired = "Administration.Staff.UpdateAccess.AuditReasonRequired";
    public const string StaffUpdateAccessForbidden = "Administration.Staff.UpdateAccess.Forbidden";
    public const string StaffChangeStatusSuccess = "Administration.Staff.ChangeStatus.Success";
    public const string StaffChangeStatusInvalidInput = "Administration.Staff.ChangeStatus.InvalidInput";
    public const string StaffChangeStatusNotFound = "Administration.Staff.ChangeStatus.NotFound";
    public const string StaffChangeStatusConcurrencyConflict = "Administration.Staff.ChangeStatus.ConcurrencyConflict";
    public const string StaffChangeStatusStatusUnchanged = "Administration.Staff.ChangeStatus.StatusUnchanged";
    public const string StaffChangeStatusStatusReasonRequired = "Administration.Staff.ChangeStatus.StatusReasonRequired";
    public const string StaffChangeStatusProtectedAccountLocked = "Administration.Staff.ChangeStatus.ProtectedAccountLocked";
    public const string StaffChangeStatusAlreadyTerminated = "Administration.Staff.ChangeStatus.AlreadyTerminated";
    public const string StaffChangeStatusCannotSelfDeactivate = "Administration.Staff.ChangeStatus.CannotSelfDeactivate";
    public const string StaffChangeStatusCannotDeactivateLastSuperAdmin = "Administration.Staff.ChangeStatus.CannotDeactivateLastSuperAdmin";
    public const string StaffChangeStatusAuditReasonRequired = "Administration.Staff.ChangeStatus.AuditReasonRequired";
    public const string StaffChangeStatusForbidden = "Administration.Staff.ChangeStatus.Forbidden";
    public const string StaffResetPasswordSuccess = "Administration.Staff.ResetPassword.Success";
    public const string StaffResetPasswordInvalidInput = "Administration.Staff.ResetPassword.InvalidInput";
    public const string StaffResetPasswordWeakPassword = "Administration.Staff.ResetPassword.WeakPassword";
    public const string StaffResetPasswordNotFound = "Administration.Staff.ResetPassword.NotFound";
    public const string StaffResetPasswordConcurrencyConflict = "Administration.Staff.ResetPassword.ConcurrencyConflict";
    public const string StaffResetPasswordProtectedAccountSelfOnly = "Administration.Staff.ResetPassword.ProtectedAccountSelfOnly";
    public const string StaffResetPasswordTerminatedStaff = "Administration.Staff.ResetPassword.TerminatedStaff";
    public const string StaffResetPasswordAuditReasonRequired = "Administration.Staff.ResetPassword.AuditReasonRequired";
    public const string StaffResetPasswordForbidden = "Administration.Staff.ResetPassword.Forbidden";
    public const string StaffUnlockSuccess = "Administration.Staff.Unlock.Success";
    public const string StaffUnlockInvalidInput = "Administration.Staff.Unlock.InvalidInput";
    public const string StaffUnlockNotFound = "Administration.Staff.Unlock.NotFound";
    public const string StaffUnlockConcurrencyConflict = "Administration.Staff.Unlock.ConcurrencyConflict";
    public const string StaffUnlockTerminatedStaff = "Administration.Staff.Unlock.TerminatedStaff";
    public const string StaffUnlockAccountNotLocked = "Administration.Staff.Unlock.AccountNotLocked";
    public const string StaffUnlockAuditReasonRequired = "Administration.Staff.Unlock.AuditReasonRequired";
    public const string StaffUnlockForbidden = "Administration.Staff.Unlock.Forbidden";
}
