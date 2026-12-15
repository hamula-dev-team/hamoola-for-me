using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain;

namespace Hamoola.Modules.Administration.Application.Features.SystemSettings;

public sealed record SystemSettingDto(
    string Key,
    string Category,
    string ValueType,
    string ValueText,
    string DefaultValueText,
    decimal? MinNumericValue,
    decimal? MaxNumericValue,
    string NameAr,
    string NameEn,
    string? DescriptionAr,
    string? DescriptionEn,
    string? UnitAr,
    string? UnitEn,
    bool IsEditable,
    int Version,
    DateTimeOffset UpdatedAt);

public sealed class GetSystemSettingsHandler(ISystemSettingsRepository repository)
{
    public async Task<Result<IReadOnlyList<SystemSettingDto>>> HandleAsync(
        string? category,
        CancellationToken cancellationToken)
    {
        var items = await repository.GetAllAsync(category, includeSensitive: false, cancellationToken);
        return Result.Success(items);
    }

    public async Task<Result<SystemSettingDto>> GetByKeyAsync(
        string? key,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(key))
        {
            return Result.Failure<SystemSettingDto>(
                Error.NotFound(AdministrationErrors.SystemSettingsGetByKeyNotFound));
        }

        var normalizedKey = key.Trim().ToLowerInvariant();
        var item = await repository.GetByKeyAsync(normalizedKey, cancellationToken);
        if (item is null)
        {
            return Result.Failure<SystemSettingDto>(
                Error.NotFound(AdministrationErrors.SystemSettingsGetByKeyNotFound));
        }

        return Result.Success(item);
    }
}
