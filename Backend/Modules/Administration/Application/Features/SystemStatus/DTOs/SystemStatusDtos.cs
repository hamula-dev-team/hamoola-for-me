namespace Hamoola.Administration.Application.DTOs;

public sealed record SystemStatusSummaryDto(
    string Status,
    string Environment,
    DateTimeOffset TimestampUtc,
    TimeSpan Uptime,
    DateTimeOffset StartedAtUtc,
    IReadOnlyDictionary<string, string> ModulesStatus,
    int TotalAuditLogsRecorded,
    int TotalSystemSettingsConfigured);

public sealed record SystemSettingDto(
    string Key,
    string Value,
    string Description,
    DateTimeOffset UpdatedAtUtc,
    Guid UpdatedByUserId);

public sealed record UpdateSystemSettingRequest(
    string Value,
    string? Description = null);
