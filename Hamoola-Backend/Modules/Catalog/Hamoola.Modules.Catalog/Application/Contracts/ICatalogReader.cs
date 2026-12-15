namespace Hamoola.Modules.Catalog.Application.Contracts;

/// <summary>
/// Cross-module read contract exposed by the Catalog bounded context for validating static reference codes.
/// </summary>
public interface ICatalogReader
{
    Task<bool> IsActiveNationalityAsync(string nationalityCode, CancellationToken cancellationToken);
    Task<bool> IsActiveVehicleUnitTypeAsync(string transportUnitTypeCode, CancellationToken cancellationToken);
    Task<bool> IsActiveVehicleBodyTypeAsync(string bodyTypeCode, CancellationToken cancellationToken);
    Task<bool> IsLicenseCompatibleWithUnitTypeAsync(string licenseCategory, string transportUnitTypeCode, CancellationToken cancellationToken);
}
