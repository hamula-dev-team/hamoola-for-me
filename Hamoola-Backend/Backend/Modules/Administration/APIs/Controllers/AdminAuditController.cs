using System.Security.Claims;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Localization;

namespace Hamoola.Administration.APIs;

[ApiController]
[Route("api/administration/audit")]
[Tags("Administration — Audit")]
[Produces("application/json")]
public sealed class AdminAuditController(
    IAdminAuditService auditService,
    IStringLocalizer<SharedResource> localizer) : ControllerBase
{
    [HttpGet("logs")]
    [Authorize(Policy = AdministrationPolicies.AdminOnly)]
    [ProducesResponseType(typeof(ApiResponse<PagedResult<AdminAuditLogDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> QueryLogs(
        [FromQuery] string? action,
        [FromQuery] string? targetType,
        [FromQuery] string? targetId,
        [FromQuery] Guid? performedByUserId,
        [FromQuery] AdminAuditSeverity? severity,
        [FromQuery] DateTimeOffset? fromDateUtc,
        [FromQuery] DateTimeOffset? toDateUtc,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var filter = new AuditLogQueryFilter(
            action,
            targetType,
            targetId,
            performedByUserId,
            severity,
            fromDateUtc,
            toDateUtc,
            page,
            pageSize);

        var result = await auditService.QueryLogsAsync(filter, cancellationToken);
        return Ok(ApiResponse<PagedResult<AdminAuditLogDto>>.Ok(
            result,
            localizer["Admin_AuditLogsRetrieved"].Value));
    }

    [HttpGet("logs/{id:guid}")]
    [Authorize(Policy = AdministrationPolicies.AdminOnly)]
    [ProducesResponseType(typeof(ApiResponse<AdminAuditLogDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetLogById(
        [FromRoute] Guid id,
        CancellationToken cancellationToken = default)
    {
        var log = await auditService.GetLogByIdAsync(id, cancellationToken);
        if (log is null)
        {
            return NotFound(ApiResponse<object>.Fail(localizer["Admin_AuditLogNotFound"].Value));
        }

        return Ok(ApiResponse<AdminAuditLogDto>.Ok(
            log,
            localizer["Admin_AuditLogRetrieved"].Value));
    }

    [HttpPost("logs")]
    [Authorize(Policy = AdministrationPolicies.OperationsReviewer)]
    [ProducesResponseType(typeof(ApiResponse<AdminAuditLogDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> RecordAuditLog(
        [FromBody] RecordAuditLogRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request is null || string.IsNullOrWhiteSpace(request.Action) || string.IsNullOrWhiteSpace(request.TargetType))
        {
            return BadRequest(ApiResponse<object>.Fail(localizer["Admin_InvalidRequest"].Value));
        }

        var userId = GetUserId(User);
        var role = GetPrimaryRole(User);
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

        var recorded = await auditService.RecordAuditLogAsync(
            userId,
            role,
            ip,
            request,
            cancellationToken);

        return CreatedAtAction(
            nameof(GetLogById),
            new { id = recorded.Id },
            ApiResponse<AdminAuditLogDto>.Ok(recorded, localizer["Admin_AuditLogCreated"].Value));
    }

    [HttpGet("summary")]
    [Authorize(Policy = AdministrationPolicies.AdminOnly)]
    [ProducesResponseType(typeof(ApiResponse<AdminAuditSummaryDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetSummary(CancellationToken cancellationToken = default)
    {
        var summary = await auditService.GetSummaryAsync(cancellationToken);
        return Ok(ApiResponse<AdminAuditSummaryDto>.Ok(
            summary,
            localizer["Admin_AuditLogsRetrieved"].Value));
    }

    private static Guid GetUserId(ClaimsPrincipal principal)
    {
        var claim = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? principal.FindFirst("sub")?.Value;
        return Guid.TryParse(claim, out var id) ? id : Guid.Empty;
    }

    private static string GetPrimaryRole(ClaimsPrincipal principal)
    {
        return principal.FindFirst(ClaimTypes.Role)?.Value
            ?? principal.FindFirst("role")?.Value
            ?? "Admin";
    }
}
