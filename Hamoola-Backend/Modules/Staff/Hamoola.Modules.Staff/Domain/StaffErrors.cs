namespace Hamoola.Modules.Staff.Domain;

/// <summary>
/// Deterministic hierarchical keys for the Staff module.
/// </summary>
public static class StaffErrors
{
    public const string SystemSettingsListSuccess = "Staff.SystemSettings.List.Success";

    public const string SystemSettingsGetByKeySuccess = "Staff.SystemSettings.GetByKey.Success";
    public const string SystemSettingsGetByKeyNotFound = "Staff.SystemSettings.GetByKey.NotFound";

    public const string SystemSettingsUpdateSuccess = "Staff.SystemSettings.Update.Success";
    public const string SystemSettingsUpdateNotFound = "Staff.SystemSettings.Update.NotFound";
    public const string SystemSettingsUpdateReadOnly = "Staff.SystemSettings.Update.ReadOnlySetting";
    public const string SystemSettingsUpdateConcurrencyConflict = "Staff.SystemSettings.Update.ConcurrencyConflict";
    public const string SystemSettingsUpdateInvalidValue = "Staff.SystemSettings.Update.InvalidValue";
    public const string SystemSettingsUpdateOutOfBounds = "Staff.SystemSettings.Update.OutOfBounds";
    public const string SystemSettingsUpdateForbidden = "Staff.SystemSettings.Update.Forbidden";

    public const string SystemSettingsSmsGatewayTestSuccess = "Staff.SystemSettings.SmsGatewayTest.Success";
    public const string SystemSettingsSmsGatewayTestInvalidPhone = "Staff.SystemSettings.SmsGatewayTest.InvalidPhone";
    public const string SystemSettingsSmsGatewayTestMissingConfig = "Staff.SystemSettings.SmsGatewayTest.MissingConfig";
    public const string SystemSettingsSmsGatewayTestFailed = "Staff.SystemSettings.SmsGatewayTest.Failed";

    public const string AuthLoginSuccess = "Staff.Auth.Login.Success";
    public const string AuthLoginInvalidInput = "Staff.Auth.Login.InvalidInput";
    public const string AuthLoginInvalidCredentials = "Staff.Auth.Login.InvalidCredentials";
    public const string AuthLoginAccountInactive = "Staff.Auth.Login.AccountInactive";
    public const string AuthLoginAccountLocked = "Staff.Auth.Login.AccountLocked";
    public const string AuthLoginNoActivePermissions = "Staff.Auth.Login.NoActivePermissions";

    public const string AuthMeSuccess = "Staff.Auth.Me.Success";
    public const string AuthMeUnauthorized = "Staff.Auth.Me.Unauthorized";
    public const string AuthMeAccountInactive = "Staff.Auth.Me.AccountInactive";
    public const string AuthMeNoActivePermissions = "Staff.Auth.Me.NoActivePermissions";

    public const string AuthRefreshSuccess = "Staff.Auth.Refresh.Success";
    public const string AuthRefreshInvalidToken = "Staff.Auth.Refresh.InvalidToken";
    public const string AuthRefreshAccountInactive = "Staff.Auth.Refresh.AccountInactive";
    public const string AuthLogoutSuccess = "Staff.Auth.Logout.Success";

    public const string DepartmentsListSuccess = "Staff.Departments.List.Success";
    public const string RolesListSuccess = "Staff.Roles.List.Success";
    public const string PermissionsListSuccess = "Staff.Permissions.List.Success";
    public const string AuditLogsListSuccess = "Staff.AuditLogs.List.Success";

    public const string StaffListSuccess = "Staff.Staff.List.Success";
    public const string StaffGetByIdSuccess = "Staff.Staff.GetById.Success";
    public const string StaffGetByIdNotFound = "Staff.Staff.GetById.NotFound";

    public const string StaffCreateSuccess = "Staff.Staff.Create.Success";
    public const string StaffCreateInvalidInput = "Staff.Staff.Create.InvalidInput";
    public const string StaffCreateWeakPassword = "Staff.Staff.Create.WeakPassword";
    public const string StaffCreateEmailAlreadyExists = "Staff.Staff.Create.EmailAlreadyExists";
    public const string StaffCreateDepartmentNotFoundOrInactive = "Staff.Staff.Create.DepartmentNotFoundOrInactive";
    public const string StaffCreateAtLeastOneRoleRequired = "Staff.Staff.Create.AtLeastOneRoleRequired";
    public const string StaffCreateInvalidOrInactiveRole = "Staff.Staff.Create.InvalidOrInactiveRole";
    public const string StaffCreateInvalidOrInactivePermission = "Staff.Staff.Create.InvalidOrInactivePermission";
    public const string StaffCreateDirectPermissionDepartmentMismatch = "Staff.Staff.Create.DirectPermissionDepartmentMismatch";
    public const string StaffCreateRoleDepartmentMismatch = "Staff.Staff.Create.RoleDepartmentMismatch";
    public const string StaffCreateSuperAdminSingletonLocked = "Staff.Staff.Create.SuperAdminSingletonLocked";
    public const string StaffCreateHierarchyForbidden = "Staff.Staff.Create.HierarchyForbidden";
    public const string StaffCreateGrantRequiresOwnership = "Staff.Staff.Create.GrantRequiresOwnership";
    public const string StaffCreateAuditReasonRequired = "Staff.Staff.Create.AuditReasonRequired";
    public const string StaffCreateForbidden = "Staff.Staff.Create.Forbidden";
    public const string StaffUpdateAccessSuccess = "Staff.Staff.UpdateAccess.Success";
    public const string StaffUpdateAccessInvalidInput = "Staff.Staff.UpdateAccess.InvalidInput";
    public const string StaffUpdateAccessNotFound = "Staff.Staff.UpdateAccess.NotFound";
    public const string StaffUpdateAccessConcurrencyConflict = "Staff.Staff.UpdateAccess.ConcurrencyConflict";
    public const string StaffUpdateAccessDepartmentNotFoundOrInactive = "Staff.Staff.UpdateAccess.DepartmentNotFoundOrInactive";
    public const string StaffUpdateAccessAtLeastOneRoleRequired = "Staff.Staff.UpdateAccess.AtLeastOneRoleRequired";
    public const string StaffUpdateAccessInvalidOrInactiveRole = "Staff.Staff.UpdateAccess.InvalidOrInactiveRole";
    public const string StaffUpdateAccessInvalidOrInactivePermission = "Staff.Staff.UpdateAccess.InvalidOrInactivePermission";
    public const string StaffUpdateAccessDirectPermissionDepartmentMismatch = "Staff.Staff.UpdateAccess.DirectPermissionDepartmentMismatch";
    public const string StaffUpdateAccessRoleDepartmentMismatch = "Staff.Staff.UpdateAccess.RoleDepartmentMismatch";
    public const string StaffUpdateAccessHierarchyForbidden = "Staff.Staff.UpdateAccess.HierarchyForbidden";
    public const string StaffUpdateAccessSuperAdminGrantLocked = "Staff.Staff.UpdateAccess.SuperAdminGrantLocked";
    public const string StaffUpdateAccessInactiveStaff = "Staff.Staff.UpdateAccess.InactiveStaff";
    public const string StaffUpdateAccessProtectedDepartmentLocked = "Staff.Staff.UpdateAccess.ProtectedDepartmentLocked";
    public const string StaffUpdateAccessProtectedSuperAdminRequired = "Staff.Staff.UpdateAccess.ProtectedSuperAdminRequired";
    public const string StaffUpdateAccessCannotSelfRevokeSuperAdmin = "Staff.Staff.UpdateAccess.CannotSelfRevokeSuperAdmin";
    public const string StaffUpdateAccessCannotRevokeLastSuperAdmin = "Staff.Staff.UpdateAccess.CannotRevokeLastSuperAdmin";
    public const string StaffUpdateAccessCannotSelfGrantAccess = "Staff.Staff.UpdateAccess.CannotSelfGrantAccess";
    public const string StaffUpdateAccessGrantRequiresOwnership = "Staff.Staff.UpdateAccess.GrantRequiresOwnership";
    public const string StaffUpdateAccessAuditReasonRequired = "Staff.Staff.UpdateAccess.AuditReasonRequired";
    public const string StaffUpdateAccessForbidden = "Staff.Staff.UpdateAccess.Forbidden";
    public const string StaffChangeStatusSuccess = "Staff.Staff.ChangeStatus.Success";
    public const string StaffChangeStatusInvalidInput = "Staff.Staff.ChangeStatus.InvalidInput";
    public const string StaffChangeStatusNotFound = "Staff.Staff.ChangeStatus.NotFound";
    public const string StaffChangeStatusConcurrencyConflict = "Staff.Staff.ChangeStatus.ConcurrencyConflict";
    public const string StaffChangeStatusStatusUnchanged = "Staff.Staff.ChangeStatus.StatusUnchanged";
    public const string StaffChangeStatusStatusReasonRequired = "Staff.Staff.ChangeStatus.StatusReasonRequired";
    public const string StaffChangeStatusProtectedAccountLocked = "Staff.Staff.ChangeStatus.ProtectedAccountLocked";
    public const string StaffChangeStatusHierarchyForbidden = "Staff.Staff.ChangeStatus.HierarchyForbidden";
    public const string StaffChangeStatusAlreadyTerminated = "Staff.Staff.ChangeStatus.AlreadyTerminated";
    public const string StaffChangeStatusCannotSelfDeactivate = "Staff.Staff.ChangeStatus.CannotSelfDeactivate";
    public const string StaffChangeStatusCannotDeactivateLastSuperAdmin = "Staff.Staff.ChangeStatus.CannotDeactivateLastSuperAdmin";
    public const string StaffChangeStatusAuditReasonRequired = "Staff.Staff.ChangeStatus.AuditReasonRequired";
    public const string StaffChangeStatusForbidden = "Staff.Staff.ChangeStatus.Forbidden";
    public const string StaffResetPasswordSuccess = "Staff.Staff.ResetPassword.Success";
    public const string StaffResetPasswordInvalidInput = "Staff.Staff.ResetPassword.InvalidInput";
    public const string StaffResetPasswordWeakPassword = "Staff.Staff.ResetPassword.WeakPassword";
    public const string StaffResetPasswordNotFound = "Staff.Staff.ResetPassword.NotFound";
    public const string StaffResetPasswordConcurrencyConflict = "Staff.Staff.ResetPassword.ConcurrencyConflict";
    public const string StaffResetPasswordProtectedAccountSelfOnly = "Staff.Staff.ResetPassword.ProtectedAccountSelfOnly";
    public const string StaffResetPasswordHierarchyForbidden = "Staff.Staff.ResetPassword.HierarchyForbidden";
    public const string StaffResetPasswordTerminatedStaff = "Staff.Staff.ResetPassword.TerminatedStaff";
    public const string StaffResetPasswordAuditReasonRequired = "Staff.Staff.ResetPassword.AuditReasonRequired";
    public const string StaffResetPasswordForbidden = "Staff.Staff.ResetPassword.Forbidden";
    public const string StaffUnlockSuccess = "Staff.Staff.Unlock.Success";
    public const string StaffUnlockInvalidInput = "Staff.Staff.Unlock.InvalidInput";
    public const string StaffUnlockNotFound = "Staff.Staff.Unlock.NotFound";
    public const string StaffUnlockConcurrencyConflict = "Staff.Staff.Unlock.ConcurrencyConflict";
    public const string StaffUnlockHierarchyForbidden = "Staff.Staff.Unlock.HierarchyForbidden";
    public const string StaffUnlockTerminatedStaff = "Staff.Staff.Unlock.TerminatedStaff";
    public const string StaffUnlockAccountNotLocked = "Staff.Staff.Unlock.AccountNotLocked";
    public const string StaffUnlockAuditReasonRequired = "Staff.Staff.Unlock.AuditReasonRequired";
    public const string StaffUnlockForbidden = "Staff.Staff.Unlock.Forbidden";

    public const string RbacDepartmentCreateSuccess = "Staff.Rbac.DepartmentCreate.Success";
    public const string RbacDepartmentUpdateSuccess = "Staff.Rbac.DepartmentUpdate.Success";
    public const string RbacDepartmentNotFound = "Staff.Rbac.DepartmentNotFound";
    public const string RbacDepartmentDuplicate = "Staff.Rbac.DepartmentDuplicate";
    public const string RbacDepartmentInvalidInput = "Staff.Rbac.DepartmentInvalidInput";
    public const string RbacDepartmentProtectedLocked = "Staff.Rbac.DepartmentProtectedLocked";
    public const string RbacDepartmentCorePermissionLocked = "Staff.Rbac.DepartmentCorePermissionLocked";

    public const string RbacRoleCreateSuccess = "Staff.Rbac.RoleCreate.Success";
    public const string RbacRoleUpdateSuccess = "Staff.Rbac.RoleUpdate.Success";
    public const string RbacRoleNotFound = "Staff.Rbac.RoleNotFound";
    public const string RbacRoleDuplicate = "Staff.Rbac.RoleDuplicate";
    public const string RbacRoleInvalidInput = "Staff.Rbac.RoleInvalidInput";
    public const string RbacRoleProtectedLocked = "Staff.Rbac.RoleProtectedLocked";
    public const string RbacExecutivePermissionIsolated = "Staff.Rbac.ExecutivePermissionIsolated";

    public const string RbacPermissionUpdateSuccess = "Staff.Rbac.PermissionUpdate.Success";
    public const string RbacPermissionNotFound = "Staff.Rbac.PermissionNotFound";
    public const string RbacPermissionInvalidInput = "Staff.Rbac.PermissionInvalidInput";
    public const string RbacPermissionCoreProtected = "Staff.Rbac.PermissionCoreProtected";
}
