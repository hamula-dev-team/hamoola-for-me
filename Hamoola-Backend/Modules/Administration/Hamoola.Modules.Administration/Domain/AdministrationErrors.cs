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
}
