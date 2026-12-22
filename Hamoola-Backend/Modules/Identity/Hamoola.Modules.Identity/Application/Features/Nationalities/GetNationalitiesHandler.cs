using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;

namespace Hamoola.Modules.Identity.Application.Features.Nationalities;

/// <summary>Bilingual Arab nationality reference item.</summary>
public sealed record NationalityDto(string Code, string NameAr, string NameEn, bool IsActive);

/// <summary>Bilingual supported country and mobile dial-code catalog item.</summary>
public sealed record CountryCatalogDto(
    string Code,
    string DialCode,
    string CountryNameAr,
    string CountryNameEn,
    string NationalityNameAr,
    string NationalityNameEn,
    int PhoneMinLength,
    int PhoneMaxLength,
    int DisplayOrder);

public sealed class GetNationalitiesHandler(IIdentityQueries queries)
{
    public async Task<Result<IReadOnlyList<NationalityDto>>> HandleAsync(
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var items = await queries.GetNationalitiesAsync(includeInactive, cancellationToken);
        return Result.Success(items);
    }

    public async Task<Result<IReadOnlyList<CountryCatalogDto>>> GetCountriesAsync(
        CancellationToken cancellationToken)
    {
        var items = await queries.GetCountriesAsync(cancellationToken);
        return Result.Success(items);
    }

    public async Task<Result<NationalityDto>> GetByCodeAsync(
        string? code,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            return Result.Failure<NationalityDto>(
                DomainError.NotFound(IdentityErrors.NationalityGetByCodeNotFound));
        }

        var normalized = code.Trim().ToUpperInvariant();
        var item = await queries.GetNationalityByCodeAsync(normalized, cancellationToken);
        if (item is null)
        {
            return Result.Failure<NationalityDto>(
                DomainError.NotFound(IdentityErrors.NationalityGetByCodeNotFound));
        }

        return Result.Success(item);
    }
}
