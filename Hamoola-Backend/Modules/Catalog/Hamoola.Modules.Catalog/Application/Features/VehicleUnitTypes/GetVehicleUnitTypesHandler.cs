using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Catalog.Application.Abstractions;

namespace Hamoola.Modules.Catalog.Application.Features.VehicleUnitTypes;

public sealed record VehicleUnitTypeDto(string Code, string NameAr, string NameEn, bool IsActive);

public sealed class GetVehicleUnitTypesHandler(ICatalogQueries queries)
{
    public async Task<Result<IReadOnlyList<VehicleUnitTypeDto>>> HandleAsync(
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var items = await queries.GetVehicleUnitTypesAsync(includeInactive, cancellationToken);
        return Result.Success(items);
    }
}
