using System.Data;
using Dapper;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Application.Features.AuditLogs;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

internal sealed class AdminAuditLogReadRepository(StaffDbContext dbContext) : IAdminAuditLogReadRepository
{
    public async Task<IReadOnlyList<AdminAuditLogDto>> GetRecentAuditLogsAsync(
        string? actionCode,
        string? targetSchema,
        int limit,
        CancellationToken cancellationToken)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            const string sql = """
                SELECT l.id AS Id,
                       COALESCE(l.actor_id, '00000000-0000-0000-0000-000000000000'::uuid) AS ActorStaffId,
                       COALESCE(s.employee_code, l.actor_type) AS ActorEmployeeCode,
                       COALESCE(s.full_name_ar, l.actor_type) AS ActorFullNameAr,
                       COALESCE(s.full_name_en, l.actor_type) AS ActorFullNameEn,
                       l.permission_used AS PermissionUsed,
                       l.action_code AS ActionCode,
                       l.target_schema AS TargetSchema,
                       l.target_table AS TargetTable,
                       l.target_id AS TargetId,
                       l.reason AS Reason,
                       l.metadata::text AS MetadataJson,
                       l.created_at AS CreatedAt
                FROM audit.logs l
                LEFT JOIN staff.employees s ON l.actor_type = 'STAFF' AND s.id = l.actor_id
                WHERE (@ActionCode IS NULL OR l.action_code = @ActionCode)
                  AND (@TargetSchema IS NULL OR l.target_schema = @TargetSchema)
                ORDER BY l.created_at DESC
                LIMIT @Limit;
                """;

            var rows = await connection.QueryAsync<AuditLogQueryRow>(
                new CommandDefinition(
                    sql,
                    new { ActionCode = actionCode, TargetSchema = targetSchema, Limit = limit },
                    cancellationToken: cancellationToken));

            return rows
                .Select(r => new AdminAuditLogDto(
                    r.Id,
                    r.ActorStaffId,
                    r.ActorEmployeeCode,
                    r.ActorFullNameAr,
                    r.ActorFullNameEn,
                    r.PermissionUsed,
                    r.ActionCode,
                    r.TargetSchema,
                    r.TargetTable,
                    r.TargetId,
                    r.Reason,
                    r.MetadataJson,
                    new DateTimeOffset(DateTime.SpecifyKind(r.CreatedAt, DateTimeKind.Utc))))
                .ToList();
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    private sealed class AuditLogQueryRow
    {
        public Guid Id { get; init; }
        public Guid ActorStaffId { get; init; }
        public string ActorEmployeeCode { get; init; } = string.Empty;
        public string ActorFullNameAr { get; init; } = string.Empty;
        public string ActorFullNameEn { get; init; } = string.Empty;
        public string? PermissionUsed { get; init; }
        public string ActionCode { get; init; } = string.Empty;
        public string TargetSchema { get; init; } = string.Empty;
        public string TargetTable { get; init; } = string.Empty;
        public Guid? TargetId { get; init; }
        public string? Reason { get; init; }
        public string MetadataJson { get; init; } = "{}";
        public DateTime CreatedAt { get; init; }
    }
}
