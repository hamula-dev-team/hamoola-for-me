using Hamoola.Administration.Domain.Enums;

namespace Hamoola.Administration.Application.DTOs;

public sealed record AdminAuditLogDto(
    Guid Id,
    Guid PerformedByUserId,
    string PerformedByRole,
    string Action,
    string TargetType,
    string? TargetId,
    string? Details,
    string? MetadataJson,
    string IpAddress,
    AdminAuditSeverity Severity,
    DateTimeOffset TimestampUtc);

public sealed record RecordAuditLogRequest(
    string Action,
    string TargetType,
    string? TargetId = null,
    string? Details = null,
    string? MetadataJson = null,
    AdminAuditSeverity Severity = AdminAuditSeverity.Info);

public sealed record AuditLogQueryFilter(
    string? Action = null,
    string? TargetType = null,
    string? TargetId = null,
    Guid? PerformedByUserId = null,
    AdminAuditSeverity? Severity = null,
    DateTimeOffset? FromDateUtc = null,
    DateTimeOffset? ToDateUtc = null,
    int Page = 1,
    int PageSize = 20);

public sealed record PagedResult<T>(
    IReadOnlyList<T> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int TotalPages);

public sealed record AdminAuditSummaryDto(
    int TotalCount,
    IReadOnlyDictionary<string, int> BySeverity,
    IReadOnlyDictionary<string, int> ByAction);
