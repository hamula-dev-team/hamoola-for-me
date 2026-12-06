using Hamoola.Administration.Application.DTOs;

namespace Hamoola.Administration.Application.Interfaces;

public interface IAdministrationStatusService
{
    Task<SystemStatusSummaryDto> GetStatusSummaryAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<SystemSettingDto>> GetAllSettingsAsync(CancellationToken cancellationToken = default);
    Task<SystemSettingDto?> GetSettingByKeyAsync(string key, CancellationToken cancellationToken = default);
    Task<SystemSettingDto> UpsertSettingAsync(
        string key,
        string value,
        string? description,
        Guid updatedByUserId,
        CancellationToken cancellationToken = default);
}
