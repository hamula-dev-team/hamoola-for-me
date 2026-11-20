using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;
using Microsoft.Extensions.Hosting;

namespace Hamoola.Administration.Application.Services;

public sealed class AdministrationStatusService : IAdministrationStatusService
{
    private static readonly DateTimeOffset ProcessStartTime = DateTimeOffset.UtcNow;
    private readonly IAdminAuditStore _auditStore;
    private readonly ISystemSettingsStore _settingsStore;
    private readonly IHostEnvironment _environment;
    private readonly TimeProvider _timeProvider;

    public AdministrationStatusService(
        IAdminAuditStore auditStore,
        ISystemSettingsStore settingsStore,
        IHostEnvironment environment,
        TimeProvider? timeProvider = null)
    {
        _auditStore = auditStore;
        _settingsStore = settingsStore;
        _environment = environment;
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    public async Task<SystemStatusSummaryDto> GetStatusSummaryAsync(CancellationToken cancellationToken = default)
    {
        var now = _timeProvider.GetUtcNow();
        var uptime = now > ProcessStartTime ? now - ProcessStartTime : TimeSpan.Zero;
        var totalAudits = await _auditStore.CountAsync(cancellationToken);
        var totalSettings = await _settingsStore.CountAsync(cancellationToken);

        var modulesStatus = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["Identity"] = "Active / Healthy",
            ["UserManagement"] = "Active / Healthy",
            ["Administration"] = "Active / Healthy"
        };

        return new SystemStatusSummaryDto(
            Status: "Healthy",
            Environment: _environment.EnvironmentName,
            TimestampUtc: now,
            Uptime: uptime,
            StartedAtUtc: ProcessStartTime,
            ModulesStatus: modulesStatus,
            TotalAuditLogsRecorded: totalAudits,
            TotalSystemSettingsConfigured: totalSettings);
    }

    public async Task<IReadOnlyList<SystemSettingDto>> GetAllSettingsAsync(CancellationToken cancellationToken = default)
    {
        var settings = await _settingsStore.GetAllAsync(cancellationToken);
        return settings.Select(MapToDto).ToList();
    }

    public async Task<SystemSettingDto?> GetSettingByKeyAsync(string key, CancellationToken cancellationToken = default)
    {
        var setting = await _settingsStore.GetByKeyAsync(key, cancellationToken);
        return setting is null ? null : MapToDto(setting);
    }

    public async Task<SystemSettingDto> UpsertSettingAsync(
        string key,
        string value,
        string? description,
        Guid updatedByUserId,
        CancellationToken cancellationToken = default)
    {
        var now = _timeProvider.GetUtcNow();
        var existing = await _settingsStore.GetByKeyAsync(key, cancellationToken);
        var setting = new SystemSetting
        {
            Key = key,
            Value = value,
            Description = description ?? existing?.Description ?? string.Empty,
            UpdatedAtUtc = now,
            UpdatedByUserId = updatedByUserId
        };

        await _settingsStore.UpsertAsync(setting, cancellationToken);
        return MapToDto(setting);
    }

    private static SystemSettingDto MapToDto(SystemSetting s) => new(
        s.Key,
        s.Value,
        s.Description,
        s.UpdatedAtUtc,
        s.UpdatedByUserId);
}
