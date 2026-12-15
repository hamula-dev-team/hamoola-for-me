using Hamoola.Modules.Catalog.Application.Features.LicenseCompatibilities;
using Hamoola.Modules.Catalog.Application.Features.Nationalities;
using Hamoola.Modules.Catalog.Application.Features.VehicleBodyTypes;
using Hamoola.Modules.Catalog.Application.Features.VehicleUnitTypes;
using Hamoola.Modules.Catalog.Domain.Enums;

namespace Hamoola.Modules.Catalog.Application.Abstractions;

/// <summary>
/// Read-only persistence abstraction for Catalog reference queries.
/// </summary>
public interface ICatalogQueries
{
    Task<IReadOnlyList<NationalityDto>> GetNationalitiesAsync(bool includeInactive, CancellationToken cancellationToken);
    Task<NationalityDto?> GetNationalityByCodeAsync(string code, CancellationToken cancellationToken);
    Task<IReadOnlyList<VehicleUnitTypeDto>> GetVehicleUnitTypesAsync(bool includeInactive, CancellationToken cancellationToken);
    Task<IReadOnlyList<VehicleBodyTypeDto>> GetVehicleBodyTypesAsync(bool includeInactive, CancellationToken cancellationToken);
    Task<IReadOnlyList<LicenseCompatibilityDto>> GetLicenseCompatibilitiesAsync(
        LicenseCategory? licenseCategory,
        bool includeInactive,
        CancellationToken cancellationToken);
    Task<bool> CheckLicenseCompatibilityAsync(
        LicenseCategory licenseCategory,
        string transportUnitTypeCode,
        CancellationToken cancellationToken);
}
