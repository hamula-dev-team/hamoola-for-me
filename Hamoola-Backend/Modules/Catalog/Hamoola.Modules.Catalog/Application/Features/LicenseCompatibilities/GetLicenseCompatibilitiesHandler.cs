using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Catalog.Application.Abstractions;
using Hamoola.Modules.Catalog.Domain;
using Hamoola.Modules.Catalog.Domain.Enums;

namespace Hamoola.Modules.Catalog.Application.Features.LicenseCompatibilities;

public sealed record LicenseCompatibilityDto(
    string LicenseCategory,
    string TransportUnitType,
    string TransportUnitNameAr,
    string TransportUnitNameEn,
    bool IsActive,
    string? NotesAr);

public sealed record LicenseCompatibilityCheckDto(
    string LicenseCategory,
    string TransportUnitType,
    bool IsCompatible);

public sealed class GetLicenseCompatibilitiesHandler(ICatalogQueries queries)
{
    public async Task<Result<IReadOnlyList<LicenseCompatibilityDto>>> HandleAsync(
        string? licenseCategory,
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        LicenseCategory? parsedCategory = null;
        if (!string.IsNullOrWhiteSpace(licenseCategory))
        {
            if (!LicenseCategoryCodec.TryParse(licenseCategory, out var category))
            {
                return Result.Failure<IReadOnlyList<LicenseCompatibilityDto>>(
                    Error.Validation(CatalogErrors.LicenseCompatibilitiesListInvalidCategory));
            }

            parsedCategory = category;
        }

        var items = await queries.GetLicenseCompatibilitiesAsync(parsedCategory, includeInactive, cancellationToken);
        return Result.Success(items);
    }

    public async Task<Result<LicenseCompatibilityCheckDto>> CheckAsync(
        string? licenseCategory,
        string? transportUnitType,
        CancellationToken cancellationToken)
    {
        if (!LicenseCategoryCodec.TryParse(licenseCategory, out var category) ||
            string.IsNullOrWhiteSpace(transportUnitType))
        {
            return Result.Failure<LicenseCompatibilityCheckDto>(
                Error.Validation(CatalogErrors.LicenseCompatibilitiesCheckInvalidInput));
        }

        var normalizedUnitType = transportUnitType.Trim().ToUpperInvariant();
        var isCompatible = await queries.CheckLicenseCompatibilityAsync(category, normalizedUnitType, cancellationToken);

        return Result.Success(new LicenseCompatibilityCheckDto(
            LicenseCategoryCodec.ToDatabaseValue(category),
            normalizedUnitType,
            isCompatible));
    }
}
