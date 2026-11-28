using System.Security.Claims;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Hamoola.Administration.APIs;

public sealed record TransportCompanyGovernanceReasonRequest(string Reason);

[ApiController]
[Route("api/administration/transport-companies")]
[Tags("Administration — TransportCompany Governance")]
[Produces("application/json")]
[Authorize(Policy = AdministrationPolicies.AdminOnly)]
public sealed class TransportCompanyGovernanceController(
    ITransportCompanyGovernanceCoordinator governanceCoordinator,
    AdministrationDbContext dbContext) : ControllerBase
{
    [HttpPost("{userProfileId:guid}/activities/{activityKind}/suspend")]
    [ProducesResponseType(typeof(ApiResponse<TransportCompanyGovernanceResult>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> SuspendActivity(
        [FromRoute] Guid userProfileId,
        [FromRoute] string activityKind,
        [FromBody] TransportCompanyGovernanceReasonRequest request,
        CancellationToken cancellationToken = default)
    {
        var adminId = GetUserId(User);
        if (adminId == Guid.Empty)
        {
            return Unauthorized(ApiResponse<object>.Fail("Authenticated administrator identity is required.", ["UNAUTHORIZED"]));
        }

        var now = DateTimeOffset.UtcNow;
        var result = await governanceCoordinator.SuspendActivityLicenseAsync(
            new TransportCompanyActivityGovernanceRequest(userProfileId, activityKind, adminId, request?.Reason ?? string.Empty, now),
            cancellationToken);

        return await AuditAndRespondAsync(userProfileId, activityKind, "TransportCompanyActivitySuspended", request?.Reason, result, AdminAuditSeverity.Warning, now, cancellationToken);
    }

    [HttpPost("{userProfileId:guid}/activities/{activityKind}/unsuspend")]
    [ProducesResponseType(typeof(ApiResponse<TransportCompanyGovernanceResult>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UnsuspendActivity(
        [FromRoute] Guid userProfileId,
        [FromRoute] string activityKind,
        [FromBody] TransportCompanyGovernanceReasonRequest request,
        CancellationToken cancellationToken = default)
    {
        var adminId = GetUserId(User);
        if (adminId == Guid.Empty)
        {
            return Unauthorized(ApiResponse<object>.Fail("Authenticated administrator identity is required.", ["UNAUTHORIZED"]));
        }

        var now = DateTimeOffset.UtcNow;
        var result = await governanceCoordinator.UnsuspendActivityLicenseAsync(
            new TransportCompanyActivityGovernanceRequest(userProfileId, activityKind, adminId, request?.Reason ?? string.Empty, now),
            cancellationToken);

        return await AuditAndRespondAsync(userProfileId, activityKind, "TransportCompanyActivityUnsuspended", request?.Reason, result, AdminAuditSeverity.Info, now, cancellationToken);
    }

    [HttpPost("{userProfileId:guid}/activities/{activityKind}/revoke")]
    [ProducesResponseType(typeof(ApiResponse<TransportCompanyGovernanceResult>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> RevokeActivity(
        [FromRoute] Guid userProfileId,
        [FromRoute] string activityKind,
        [FromBody] TransportCompanyGovernanceReasonRequest request,
        CancellationToken cancellationToken = default)
    {
        var adminId = GetUserId(User);
        if (adminId == Guid.Empty)
        {
            return Unauthorized(ApiResponse<object>.Fail("Authenticated administrator identity is required.", ["UNAUTHORIZED"]));
        }

        var now = DateTimeOffset.UtcNow;
        var result = await governanceCoordinator.RevokeActivityLicenseAsync(
            new TransportCompanyActivityGovernanceRequest(userProfileId, activityKind, adminId, request?.Reason ?? string.Empty, now),
            cancellationToken);

        return await AuditAndRespondAsync(userProfileId, activityKind, "TransportCompanyActivityRevoked", request?.Reason, result, AdminAuditSeverity.Critical, now, cancellationToken);
    }

    private async Task<IActionResult> AuditAndRespondAsync(
        Guid userProfileId,
        string activityKind,
        string action,
        string? reason,
        TransportCompanyGovernanceResult result,
        AdminAuditSeverity severity,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        if (!result.Succeeded)
        {
            return StatusCode(result.StatusCode, ApiResponse<object>.Fail(result.ErrorMessage ?? "Action failed", [result.ErrorCode ?? "ERROR"]));
        }

        var adminId = GetUserId(User);
        var role = User.FindFirstValue(ClaimTypes.Role) ?? User.FindFirstValue("role") ?? "Administrator";
        dbContext.AdminAuditLogs.Add(new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = adminId,
            PerformedByRole = role,
            Action = action,
            TargetType = "TransportCompanyActivityLicense",
            TargetId = userProfileId.ToString(),
            Details = $"TransportCompany {userProfileId} activity {activityKind} governance update: {action}. Reason: {reason}",
            IpAddress = HttpContext?.Connection.RemoteIpAddress?.ToString() ?? "internal",
            Severity = severity,
            TimestampUtc = now
        });

        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(ApiResponse<TransportCompanyGovernanceResult>.Ok(result, $"{action} successfully completed."));
    }

    private static Guid GetUserId(ClaimsPrincipal principal)
    {
        var sub = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(sub, out var id) ? id : Guid.Empty;
    }
}
