using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Application.Abstractions;

namespace Hamoola.Modules.Staff.Application.Features.AuditLogs;

public sealed record AdminAuditLogDto(
    Guid Id,
    Guid ActorStaffId,
    string ActorEmployeeCode,
    string ActorFullNameAr,
    string ActorFullNameEn,
    string? PermissionUsed,
    string ActionCode,
    string TargetSchema,
    string TargetTable,
    Guid? TargetId,
    string? Reason,
    string MetadataJson,
    DateTimeOffset CreatedAt);

public sealed record AdminAuditLogActionOptionDto(
    string ActionCode,
    string TargetSchema);

public sealed record AdminAuditLogKpisDto(
    int Total,
    int Approvals,
    int Alerts,
    int Governance);

public sealed record PagedAdminAuditLogsDto(
    IReadOnlyList<AdminAuditLogDto> Items,
    PaginationMeta Pagination,
    IReadOnlyList<string> AvailableActionCodes,
    IReadOnlyList<AdminAuditLogActionOptionDto> AvailableActions,
    AdminAuditLogKpisDto Kpis);

public sealed class GetAuditLogsHandler(IAdminAuditLogReadRepository repository)
{
    public async Task<Result<PagedAdminAuditLogsDto>> HandleAsync(
        string? actionCode,
        string? targetSchema,
        string? category,
        string? search,
        Guid? actorStaffId,
        Guid? targetId,
        DateTimeOffset? fromUtc,
        DateTimeOffset? toUtc,
        int? page,
        int? pageSize,
        int? limit,
        CancellationToken cancellationToken)
    {
        var safePage = Math.Max(page.GetValueOrDefault(1), 1);
        var safePageSize = Math.Clamp(pageSize ?? limit ?? 50, 1, PaginationMeta.MaxPageSize);
        var normalizedAction = string.IsNullOrWhiteSpace(actionCode)
            ? null
            : actionCode.Trim().ToUpperInvariant();
        var normalizedSchema = string.IsNullOrWhiteSpace(targetSchema)
            ? null
            : targetSchema.Trim().ToLowerInvariant();
        var normalizedCategory = string.IsNullOrWhiteSpace(category)
            ? null
            : category.Trim().ToUpperInvariant();
        if (normalizedCategory is "ALL" || normalizedCategory is not ("VERIFICATION" or "SECURITY" or "GOVERNANCE"))
        {
            normalizedCategory = null;
        }
        var normalizedSearch = string.IsNullOrWhiteSpace(search)
            ? null
            : search.Trim();
        var safeActorStaffId = actorStaffId == Guid.Empty ? null : actorStaffId;
        var safeTargetId = targetId == Guid.Empty ? null : targetId;

        var result = await repository.GetAuditLogsAsync(
            normalizedAction,
            normalizedSchema,
            normalizedCategory,
            normalizedSearch,
            safeActorStaffId,
            safeTargetId,
            fromUtc,
            toUtc,
            safePage,
            safePageSize,
            cancellationToken);

        var hasNextPage = safePage * safePageSize < result.TotalCount;
        return Result.Success(new PagedAdminAuditLogsDto(
            result.Items,
            new PaginationMeta(safePage, safePageSize, result.TotalCount, hasNextPage),
            result.AvailableActionCodes,
            result.AvailableActions,
            result.Kpis));
    }
}
