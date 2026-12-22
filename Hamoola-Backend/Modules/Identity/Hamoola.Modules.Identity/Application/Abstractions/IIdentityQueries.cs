using Hamoola.Modules.Identity.Application.Features.Nationalities;
using Hamoola.Modules.Identity.Application.Features.Portals;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Abstractions;

/// <summary>
/// Read-only persistence abstraction for Identity onboarding catalog queries.
/// </summary>
public interface IIdentityQueries
{
    Task<IReadOnlyList<PortalDto>> GetPortalsAsync(bool includeInactive, CancellationToken cancellationToken);
    Task<ActiveTermsDto?> GetActiveTermsByRoleAsync(UserRole targetRole, CancellationToken cancellationToken);
    Task<IReadOnlyList<NationalityDto>> GetNationalitiesAsync(bool includeInactive, CancellationToken cancellationToken);
    Task<IReadOnlyList<CountryCatalogDto>> GetCountriesAsync(CancellationToken cancellationToken);
    Task<NationalityDto?> GetNationalityByCodeAsync(string code, CancellationToken cancellationToken);
}
