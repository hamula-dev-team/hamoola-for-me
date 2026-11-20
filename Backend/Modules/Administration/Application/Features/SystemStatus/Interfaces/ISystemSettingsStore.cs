using Hamoola.Administration.Domain.Entities;

namespace Hamoola.Administration.Application.Interfaces;

public interface ISystemSettingsStore
{
    Task<IReadOnlyList<SystemSetting>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<SystemSetting?> GetByKeyAsync(string key, CancellationToken cancellationToken = default);
    Task UpsertAsync(SystemSetting setting, CancellationToken cancellationToken = default);
    Task<int> CountAsync(CancellationToken cancellationToken = default);
}
