using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;

namespace Hamoola.Modules.Identity.Application.Features.Portals;

public sealed record PortalDto(
    string Code,
    string NameAr,
    string NameEn,
    string PortalCategory,
    string AllowedAuthMethod,
    bool IsActive);

public sealed class GetPortalsHandler(IIdentityQueries queries)
{
    public async Task<Result<IReadOnlyList<PortalDto>>> HandleAsync(
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var items = await queries.GetPortalsAsync(includeInactive, cancellationToken);
        return Result.Success(items);
    }
}
