using Hamoola.Modules.Staff.Application.Features.AuditLogs;

namespace Hamoola.Modules.Staff.Application.Abstractions;

public sealed record AdminAuditLogQueryResult(
    IReadOnlyList<AdminAuditLogDto> Items,
    int TotalCount,
    IReadOnlyList<string> AvailableActionCodes,
    IReadOnlyList<AdminAuditLogActionOptionDto> AvailableActions,
    AdminAuditLogKpisDto Kpis);

public interface IAdminAuditLogReadRepository
{
    Task<AdminAuditLogQueryResult> GetAuditLogsAsync(
        string? actionCode,
        string? targetSchema,
        string? category,
        string? search,
        Guid? actorStaffId,
        Guid? targetId,
        DateTimeOffset? fromUtc,
        DateTimeOffset? toUtc,
        int page,
        int pageSize,
        CancellationToken cancellationToken);
}
