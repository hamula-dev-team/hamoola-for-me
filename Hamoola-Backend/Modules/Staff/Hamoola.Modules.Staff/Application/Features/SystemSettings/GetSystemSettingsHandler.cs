using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain;

namespace Hamoola.Modules.Staff.Application.Features.SystemSettings;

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
    DateTimeOffset UpdatedAt,
    string? RowVersion = null,
    bool IsSensitive = false);

public sealed class GetSystemSettingsHandler(ISystemSettingsRepository repository)
{
    public async Task<Result<IReadOnlyList<SystemSettingDto>>> HandleAsync(
        string? category,
        CancellationToken cancellationToken)
    {
        var items = await repository.GetAllAsync(category, includeSensitive: true, cancellationToken);
        return Result.Success(items);
    }

    public async Task<Result<SystemSettingDto>> GetByKeyAsync(
        string? key,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(key))
        {
            return Result.Failure<SystemSettingDto>(
                DomainError.NotFound(StaffErrors.SystemSettingsGetByKeyNotFound));
        }

        var normalizedKey = key.Trim().ToLowerInvariant();
        var item = await repository.GetByKeyAsync(normalizedKey, cancellationToken);
        if (item is null)
        {
            return Result.Failure<SystemSettingDto>(
                DomainError.NotFound(StaffErrors.SystemSettingsGetByKeyNotFound));
        }

        return Result.Success(item);
    }
}
