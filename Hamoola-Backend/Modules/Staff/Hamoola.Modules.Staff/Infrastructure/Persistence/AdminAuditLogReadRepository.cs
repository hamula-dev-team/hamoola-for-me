using System.Data;
using Dapper;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Application.Features.AuditLogs;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

internal sealed class AdminAuditLogReadRepository(StaffDbContext dbContext) : IAdminAuditLogReadRepository
{
    private const string SecurityCategoryCondition = """
        (
            l.action_code LIKE 'STAFF\_LOGIN\_%' ESCAPE '\'
            OR l.action_code LIKE 'ADMIN\_LOGIN\_%' ESCAPE '\'
            OR l.action_code LIKE '%LOCK%'
            OR l.action_code LIKE '%PASSWORD%'
            OR l.action_code LIKE '%BAN%'
            OR l.action_code LIKE '%SESSION%'
            OR l.action_code LIKE '%OTP%'
        )
        """;

    private const string VerificationCategoryCondition =
        "l.action_code LIKE 'VERIFICATION\\_%' ESCAPE '\\'";

    private const string BaseWhereClause = """
        WHERE (CAST(@ActionCode AS text) IS NULL OR l.action_code = CAST(@ActionCode AS text))
          AND (CAST(@TargetSchema AS text) IS NULL OR l.target_schema = CAST(@TargetSchema AS text))
          AND (CAST(@ActorStaffId AS uuid) IS NULL OR (l.actor_type = 'STAFF' AND l.actor_id = CAST(@ActorStaffId AS uuid)))
          AND (CAST(@TargetId AS uuid) IS NULL OR l.target_id = CAST(@TargetId AS uuid))
          AND (CAST(@FromUtc AS timestamptz) IS NULL OR l.created_at >= CAST(@FromUtc AS timestamptz))
          AND (CAST(@ToUtc AS timestamptz) IS NULL OR l.created_at <= CAST(@ToUtc AS timestamptz))
          AND (
              CAST(@SearchPattern AS text) IS NULL
              OR COALESCE(s.full_name_ar, '') ILIKE CAST(@SearchPattern AS text) ESCAPE '\'
              OR COALESCE(s.full_name_en, '') ILIKE CAST(@SearchPattern AS text) ESCAPE '\'
              OR COALESCE(s.employee_code, l.actor_type, '') ILIKE CAST(@SearchPattern AS text) ESCAPE '\'
              OR l.action_code ILIKE CAST(@SearchPattern AS text) ESCAPE '\'
              OR l.target_schema ILIKE CAST(@SearchPattern AS text) ESCAPE '\'
              OR l.target_table ILIKE CAST(@SearchPattern AS text) ESCAPE '\'
              OR COALESCE(l.reason, '') ILIKE CAST(@SearchPattern AS text) ESCAPE '\'
              OR COALESCE(l.target_id::text, '') ILIKE CAST(@SearchPattern AS text) ESCAPE '\'
              OR COALESCE(l.actor_id::text, '') ILIKE CAST(@SearchPattern AS text) ESCAPE '\'
          )
        """;

    private static readonly string CategoryWhereClause = $"""
        AND (
            CAST(@Category AS text) IS NULL
            OR (CAST(@Category AS text) = 'VERIFICATION' AND {VerificationCategoryCondition})
            OR (CAST(@Category AS text) = 'SECURITY' AND {SecurityCategoryCondition})
            OR (CAST(@Category AS text) = 'GOVERNANCE' AND NOT ({VerificationCategoryCondition}) AND NOT {SecurityCategoryCondition})
        )
        """;

    public async Task<AdminAuditLogQueryResult> GetAuditLogsAsync(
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
            var offset = (page - 1) * pageSize;
            var searchPattern = string.IsNullOrWhiteSpace(search)
                ? null
                : $"%{EscapeLikePattern(search)}%";

            var parameters = new
            {
                ActionCode = actionCode,
                TargetSchema = targetSchema,
                Category = category,
                SearchPattern = searchPattern,
                ActorStaffId = actorStaffId,
                TargetId = targetId,
                FromUtc = fromUtc?.UtcDateTime,
                ToUtc = toUtc?.UtcDateTime,
                PageSize = pageSize,
                Offset = offset
            };

            const string availableActionsSql = """
                SELECT DISTINCT action_code AS ActionCode,
                                target_schema AS TargetSchema
                FROM audit.logs
                ORDER BY target_schema, action_code;
                """;

            var availableActions = (await connection.QueryAsync<AdminAuditLogActionOptionDto>(
                new CommandDefinition(availableActionsSql, cancellationToken: cancellationToken)))
                .ToList();

            var availableActionCodes = availableActions
                .Select(a => a.ActionCode)
                .Distinct(StringComparer.Ordinal)
                .OrderBy(c => c, StringComparer.Ordinal)
                .ToList();

            var kpisSql = $"""
                SELECT COUNT(*)::int AS Total,
                       COUNT(*) FILTER (
                           WHERE l.action_code = 'VERIFICATION_APPROVED'
                              OR l.action_code LIKE '%\_APPROVED' ESCAPE '\'
                       )::int AS Approvals,
                       COUNT(*) FILTER (
                           WHERE l.action_code LIKE '%\_REJECTED' ESCAPE '\'
                              OR l.action_code LIKE '%\_FAILED' ESCAPE '\'
                              OR l.action_code LIKE '%\_LOCKED' ESCAPE '\'
                              OR l.action_code LIKE '%\_BANNED' ESCAPE '\'
                              OR l.action_code LIKE '%\_REVOKED%' ESCAPE '\'
                       )::int AS Alerts,
                       COUNT(*) FILTER (
                           WHERE NOT ({VerificationCategoryCondition})
                             AND NOT {SecurityCategoryCondition}
                       )::int AS Governance
                FROM audit.logs l
                LEFT JOIN staff.employees s ON l.actor_type = 'STAFF' AND s.id = l.actor_id
                {BaseWhereClause};
                """;

            var kpiRow = await connection.QuerySingleAsync<AuditLogKpiRow>(
                new CommandDefinition(kpisSql, parameters, cancellationToken: cancellationToken));
            var kpis = new AdminAuditLogKpisDto(
                kpiRow.Total,
                kpiRow.Approvals,
                kpiRow.Alerts,
                kpiRow.Governance);

            var countSql = $"""
                SELECT COUNT(*)::int
                FROM audit.logs l
                LEFT JOIN staff.employees s ON l.actor_type = 'STAFF' AND s.id = l.actor_id
                {BaseWhereClause}
                {CategoryWhereClause};
                """;

            var totalCount = await connection.ExecuteScalarAsync<int>(
                new CommandDefinition(countSql, parameters, cancellationToken: cancellationToken));

            if (totalCount == 0)
            {
                return new AdminAuditLogQueryResult([], 0, availableActionCodes, availableActions, kpis);
            }

            var sql = $"""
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
                {BaseWhereClause}
                {CategoryWhereClause}
                ORDER BY l.created_at DESC
                LIMIT @PageSize OFFSET @Offset;
                """;

            var rows = await connection.QueryAsync<AuditLogQueryRow>(
                new CommandDefinition(
                    sql,
                    parameters,
                    cancellationToken: cancellationToken));

            var items = rows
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

            return new AdminAuditLogQueryResult(items, totalCount, availableActionCodes, availableActions, kpis);
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    private static string EscapeLikePattern(string value)
        => value
            .Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("%", "\\%", StringComparison.Ordinal)
            .Replace("_", "\\_", StringComparison.Ordinal);

    private sealed class AuditLogKpiRow
    {
        public int Total { get; init; }
        public int Approvals { get; init; }
        public int Alerts { get; init; }
        public int Governance { get; init; }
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
