namespace Hamoola.Modules.Profiles.Domain;

/// <summary>
/// Deterministic hierarchical localization keys for the Profiles module.
/// </summary>
public static class ProfilesErrors
{
    public const string ShipperGetMeSuccess = "Profiles.Shipper.GetMe.Success";
    public const string ShipperGetMeNotFound = "Profiles.Shipper.GetMe.NotFound";

    public const string ShippersListSuccess = "Profiles.Shippers.List.Success";
    public const string SummaryGetSuccess = "Profiles.Summary.Get.Success";
    public const string DirectoryListSuccess = "Profiles.Directory.List.Success";
    public const string ShipperDetailSuccess = "Profiles.Shippers.Get.Success";
    public const string ShipperNotFound = "Profiles.Shippers.Get.NotFound";

    public const string DriversListSuccess = "Profiles.Drivers.List.Success";
    public const string DriverDetailSuccess = "Profiles.Drivers.Get.Success";
    public const string DriverNotFound = "Profiles.Drivers.Get.NotFound";

    public const string PartnersListSuccess = "Profiles.Partners.List.Success";
    public const string PartnerDetailSuccess = "Profiles.Partners.Get.Success";
    public const string PartnerNotFound = "Profiles.Partners.Get.NotFound";

    public const string ApprovedDocumentNotFound = "Profiles.Documents.Get.NotFound";

    public const string OperationalStatusUpdateSuccess = "Profiles.OperationalStatus.Update.Success";
    public const string OperationalStatusInvalid = "Profiles.OperationalStatus.Invalid";
    public const string OperationalStatusReasonRequired = "Profiles.OperationalStatus.ReasonRequired";
    public const string OperationalStatusRowVersionInvalid = "Profiles.OperationalStatus.RowVersionInvalid";
    public const string OperationalStatusConcurrencyConflict = "Profiles.OperationalStatus.ConcurrencyConflict";
    public const string OperationalStatusParentUserBlocked = "Profiles.OperationalStatus.ParentUserBlocked";
    public const string OperationalStatusParentUserLocked = "Profiles.OperationalStatus.ParentUserLocked";
    public const string OperationalStatusNoOpTransition = "Profiles.OperationalStatus.NoOpTransition";
    public const string OperationalStatusRevokedToSuspendedNotAllowed = "Profiles.OperationalStatus.RevokedToSuspendedNotAllowed";
    public const string OperationalStatusSuperAdminRequired = "Profiles.OperationalStatus.SuperAdminRequired";
    public const string UnsupportedEntityType = "Profiles.EntityType.Unsupported";
}
