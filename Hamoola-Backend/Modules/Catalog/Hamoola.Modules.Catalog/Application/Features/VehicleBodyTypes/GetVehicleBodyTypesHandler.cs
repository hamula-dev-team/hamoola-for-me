using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Catalog.Application.Abstractions;

namespace Hamoola.Modules.Catalog.Application.Features.VehicleBodyTypes;

public sealed record VehicleBodyTypeDto(string Code, string NameAr, string NameEn, bool IsActive);

public sealed class GetVehicleBodyTypesHandler(ICatalogQueries queries)
{
    public async Task<Result<IReadOnlyList<VehicleBodyTypeDto>>> HandleAsync(
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var items = await queries.GetVehicleBodyTypesAsync(includeInactive, cancellationToken);
        return Result.Success(items);
    }
}
