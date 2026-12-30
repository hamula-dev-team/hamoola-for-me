using Hamoola.Modules.Staff.Application.Features.SystemSettings;
using Hamoola.Modules.Staff.Domain.Entities;

namespace Hamoola.Modules.Staff.Application.Abstractions;

/// <summary>
/// Persistence abstraction for reading and updating <c>settings.entries</c>.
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

    Task<bool> SaveBatchUpdatedSettingsAsync(
        IReadOnlyList<(SystemSetting Setting, int ExpectedVersion, string OldValue)> items,
        Guid actorStaffId,
        string? reason,
        CancellationToken cancellationToken) =>
        throw new NotSupportedException();
}
