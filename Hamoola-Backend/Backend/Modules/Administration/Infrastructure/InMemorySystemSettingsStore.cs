using System.Collections.Concurrent;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;

namespace Hamoola.Administration.Infrastructure;

public sealed class InMemorySystemSettingsStore : ISystemSettingsStore
{
    private readonly ConcurrentDictionary<string, SystemSetting> _settings = new(StringComparer.OrdinalIgnoreCase);

    public InMemorySystemSettingsStore()
    {
        SeedDefault(new SystemSetting
        {
            Key = "Platform:MaintenanceMode",
            Value = "false",
            Description = "Enables system-wide maintenance mode.",
            UpdatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedByUserId = Guid.Empty
        });
        SeedDefault(new SystemSetting
        {
            Key = "Platform:AllowRegistration",
            Value = "true",
            Description = "Determines whether new user registration is permitted.",
            UpdatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedByUserId = Guid.Empty
        });
        SeedDefault(new SystemSetting
        {
            Key = "Platform:AnnouncementBanner",
            Value = "",
            Description = "Optional system-wide broadcast message shown to users.",
            UpdatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedByUserId = Guid.Empty
        });
    }

    private void SeedDefault(SystemSetting setting)
    {
        _settings.TryAdd(setting.Key, setting);
    }

    public Task<IReadOnlyList<SystemSetting>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        IReadOnlyList<SystemSetting> list = _settings.Values.OrderBy(s => s.Key).ToList();
        return Task.FromResult(list);
    }

    public Task<SystemSetting?> GetByKeyAsync(string key, CancellationToken cancellationToken = default)
    {
        _settings.TryGetValue(key, out var setting);
        return Task.FromResult(setting);
    }

    public Task UpsertAsync(SystemSetting setting, CancellationToken cancellationToken = default)
    {
        _settings[setting.Key] = setting;
        return Task.CompletedTask;
    }

    public Task<int> CountAsync(CancellationToken cancellationToken = default)
    {
        return Task.FromResult(_settings.Count);
    }
}
