using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Catalog.Application.Abstractions;
using Hamoola.Modules.Catalog.Domain;

namespace Hamoola.Modules.Catalog.Application.Features.Nationalities;

public sealed record NationalityDto(string Code, string NameAr, string NameEn, bool IsActive);

public sealed class GetNationalitiesHandler(ICatalogQueries queries)
{
    public async Task<Result<IReadOnlyList<NationalityDto>>> HandleAsync(
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var items = await queries.GetNationalitiesAsync(includeInactive, cancellationToken);
        return Result.Success(items);
    }

    public async Task<Result<NationalityDto>> GetByCodeAsync(
        string? code,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            return Result.Failure<NationalityDto>(
                Error.NotFound(CatalogErrors.NationalityGetByCodeNotFound));
        }

        var normalized = code.Trim().ToUpperInvariant();
        var item = await queries.GetNationalityByCodeAsync(normalized, cancellationToken);
        if (item is null)
        {
            return Result.Failure<NationalityDto>(
                Error.NotFound(CatalogErrors.NationalityGetByCodeNotFound));
        }

        return Result.Success(item);
    }
}
