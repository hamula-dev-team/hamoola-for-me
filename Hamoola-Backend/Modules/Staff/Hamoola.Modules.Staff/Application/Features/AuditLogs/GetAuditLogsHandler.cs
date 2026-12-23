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

public sealed class GetAuditLogsHandler(IAdminAuditLogReadRepository repository)
{
    public async Task<Result<IReadOnlyList<AdminAuditLogDto>>> HandleAsync(
        string? actionCode,
        string? targetSchema,
        int? limit,
        CancellationToken cancellationToken)
    {
        var safeLimit = Math.Clamp(limit ?? 150, 1, 300);
        var normalizedAction = string.IsNullOrWhiteSpace(actionCode)
            ? null
            : actionCode.Trim().ToUpperInvariant();
        var normalizedSchema = string.IsNullOrWhiteSpace(targetSchema)
            ? null
            : targetSchema.Trim().ToLowerInvariant();

        var items = await repository.GetRecentAuditLogsAsync(
            normalizedAction,
            normalizedSchema,
            safeLimit,
            cancellationToken);

        return Result.Success(items);
    }
}
