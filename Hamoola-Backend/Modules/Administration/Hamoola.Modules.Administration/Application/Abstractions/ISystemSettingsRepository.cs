using Hamoola.Modules.Administration.Application.Features.SystemSettings;
using Hamoola.Modules.Administration.Domain.Entities;

namespace Hamoola.Modules.Administration.Application.Abstractions;

/// <summary>
/// Persistence abstraction for reading and updating <c>administration.system_settings</c>.
/// </summary>
public interface ISystemSettingsRepository
{
    Task<IReadOnlyList<SystemSettingDto>> GetAllAsync(
        string? category,
        bool includeSensitive,
        CancellationToken cancellationToken);

    Task<SystemSettingDto?> GetByKeyAsync(string key, CancellationToken cancellationToken);
    Task<SystemSetting?> GetTrackedForUpdateAsync(string key, CancellationToken cancellationToken);
    Task<bool> StaffHasActivePermissionAsync(Guid staffId, string permissionCode, CancellationToken cancellationToken);

    Task<bool> SaveUpdatedSettingAsync(
        SystemSetting setting,
        int expectedVersion,
        string oldValue,
        Guid actorStaffId,
        string? reason,
        CancellationToken cancellationToken);
}
