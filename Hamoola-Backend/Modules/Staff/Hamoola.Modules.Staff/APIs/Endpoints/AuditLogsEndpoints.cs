using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Staff.Application.Features.AuditLogs;
using Hamoola.Modules.Staff.Domain;
using Hamoola.Modules.Staff.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Staff.APIs.Endpoints;

internal static class AuditLogsEndpoints
{
    public static void MapStaffAuditLogRoutes(this IEndpointRouteBuilder endpoints)
    {
        var auditViewPolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}audit.view";

        endpoints.MapGet("/api/v1/staff/audit-logs", async (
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
            GetAuditLogsHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(
                actionCode,
                targetSchema,
                category,
                search,
                actorStaffId,
                targetId,
                fromUtc,
                toUtc,
                page,
                pageSize,
                limit,
                cancellationToken);
            return result.ToHttpResult(StaffErrors.AuditLogsListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithTags("Staff - Audit Logs")
        .WithSummary("Lists immutable administrative audit log records.")
        .RequireAuthorization(auditViewPolicy);
    }
}
