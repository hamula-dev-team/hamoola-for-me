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
}
