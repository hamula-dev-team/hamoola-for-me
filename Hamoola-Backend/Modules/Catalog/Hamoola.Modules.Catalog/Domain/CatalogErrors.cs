namespace Hamoola.Modules.Catalog.Domain;

/// <summary>
/// Deterministic hierarchical keys for the Catalog module (<c>Catalog.&lt;Feature&gt;.&lt;Endpoint&gt;.&lt;Case&gt;</c>).
/// </summary>
public static class CatalogErrors
{
    public const string NationalitiesListSuccess = "Catalog.Nationalities.List.Success";
    public const string NationalityGetByCodeSuccess = "Catalog.Nationalities.GetByCode.Success";
    public const string NationalityGetByCodeNotFound = "Catalog.Nationalities.GetByCode.NotFound";

    public const string VehicleUnitTypesListSuccess = "Catalog.VehicleUnitTypes.List.Success";
    public const string VehicleBodyTypesListSuccess = "Catalog.VehicleBodyTypes.List.Success";

    public const string LicenseCompatibilitiesListSuccess = "Catalog.LicenseCompatibilities.List.Success";
    public const string LicenseCompatibilitiesListInvalidCategory = "Catalog.LicenseCompatibilities.List.InvalidLicenseCategory";

    public const string LicenseCompatibilitiesCheckSuccess = "Catalog.LicenseCompatibilities.Check.Success";
    public const string LicenseCompatibilitiesCheckInvalidInput = "Catalog.LicenseCompatibilities.Check.InvalidInput";
}
