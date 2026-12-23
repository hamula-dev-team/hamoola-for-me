using Hamoola.Modules.Staff.Application.Features.AuditLogs;

namespace Hamoola.Modules.Staff.Application.Abstractions;

public interface IAdminAuditLogReadRepository
{
    Task<IReadOnlyList<AdminAuditLogDto>> GetRecentAuditLogsAsync(
        string? actionCode,
        string? targetSchema,
        int limit,
        CancellationToken cancellationToken);
}
