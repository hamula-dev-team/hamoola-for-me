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

public sealed record TransportOfficeGovernanceReasonRequest(string Reason);
public sealed record ResolveFoundationReviewApiRequest(string ResolutionAction, string Reason);

[ApiController]
[Route("api/administration/transport-offices")]
[Tags("Administration — TransportOffice Governance")]
[Produces("application/json")]
[Authorize(Policy = AdministrationPolicies.AdminOnly)]
public sealed class TransportOfficeGovernanceController(
    ITransportOfficeGovernanceCoordinator governanceCoordinator,
    AdministrationDbContext dbContext) : ControllerBase
{
    [HttpPost("{userProfileId:guid}/activities/{activityKind}/suspend")]
    public async Task<IActionResult> SuspendActivity(
        [FromRoute] Guid userProfileId,
        [FromRoute] string activityKind,
        [FromBody] TransportOfficeGovernanceReasonRequest request,
        CancellationToken cancellationToken = default)
    {
        var adminId = GetUserId(User);
        var now = DateTimeOffset.UtcNow;
        var result = await governanceCoordinator.SuspendActivityAsync(
            new TransportOfficeActivityGovernanceRequest(userProfileId, activityKind, adminId, request?.Reason ?? string.Empty, now),
            cancellationToken);

        return await AuditAndRespondAsync(userProfileId, activityKind, "TransportOfficeActivitySuspended", request?.Reason, result, AdminAuditSeverity.Warning, now, cancellationToken);
    }

    [HttpPost("{userProfileId:guid}/activities/{activityKind}/revoke")]
    public async Task<IActionResult> RevokeActivity(
        [FromRoute] Guid userProfileId,
        [FromRoute] string activityKind,
        [FromBody] TransportOfficeGovernanceReasonRequest request,
        CancellationToken cancellationToken = default)
    {
        var adminId = GetUserId(User);
        var now = DateTimeOffset.UtcNow;
        var result = await governanceCoordinator.RevokeActivityAsync(
            new TransportOfficeActivityGovernanceRequest(userProfileId, activityKind, adminId, request?.Reason ?? string.Empty, now),
            cancellationToken);

        return await AuditAndRespondAsync(userProfileId, activityKind, "TransportOfficeActivityRevoked", request?.Reason, result, AdminAuditSeverity.Critical, now, cancellationToken);
    }

    [HttpPost("{userProfileId:guid}/activities/{activityKind}/reactivate")]
    public async Task<IActionResult> ReactivateActivity(
        [FromRoute] Guid userProfileId,
        [FromRoute] string activityKind,
        [FromBody] TransportOfficeGovernanceReasonRequest request,
        CancellationToken cancellationToken = default)
    {
        var adminId = GetUserId(User);
        var now = DateTimeOffset.UtcNow;
        var result = await governanceCoordinator.ReactivateActivityAsync(
            new TransportOfficeActivityGovernanceRequest(userProfileId, activityKind, adminId, request?.Reason ?? string.Empty, now),
            cancellationToken);

        return await AuditAndRespondAsync(userProfileId, activityKind, "TransportOfficeActivityReactivated", request?.Reason, result, AdminAuditSeverity.Info, now, cancellationToken);
    }

    [HttpPost("{userProfileId:guid}/activities/{activityKind}/foundation-change-review/resolve")]
    public async Task<IActionResult> ResolveFoundationChangeReview(
        [FromRoute] Guid userProfileId,
        [FromRoute] string activityKind,
        [FromBody] ResolveFoundationReviewApiRequest request,
        CancellationToken cancellationToken = default)
    {
        var adminId = GetUserId(User);
        var now = DateTimeOffset.UtcNow;
        var result = await governanceCoordinator.ResolveFoundationChangeReviewAsync(
            new ResolveFoundationChangeReviewRequest(userProfileId, activityKind, adminId, request?.ResolutionAction ?? string.Empty, request?.Reason ?? string.Empty, now),
            cancellationToken);

        return await AuditAndRespondAsync(userProfileId, activityKind, $"FoundationChangeReview_{request?.ResolutionAction}", request?.Reason, result, AdminAuditSeverity.Info, now, cancellationToken);
    }

    private async Task<IActionResult> AuditAndRespondAsync(
        Guid userProfileId,
        string activityKind,
        string actionName,
        string? reason,
        TransportOfficeGovernanceResult result,
        AdminAuditSeverity severity,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        if (!result.Succeeded)
        {
            return StatusCode(result.StatusCode, ApiResponse<object>.Fail(
                result.ErrorMessage ?? "Governance operation failed.",
                result.ErrorCode is null ? null : [result.ErrorCode]));
        }

        dbContext.AdminAuditLogs.Add(new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = GetUserId(User),
            PerformedByRole = User.FindFirstValue(ClaimTypes.Role) ?? "Admin",
            Action = actionName,
            TargetType = "TransportOfficeActivityAuthorization",
            TargetId = result.ActivityAuthorizationId?.ToString() ?? userProfileId.ToString(),
            Details = $"TransportOffice {userProfileId} activity {activityKind}: {actionName}. NewStatus={result.NewAuthorizationStatus}. LastReviewedVer={result.LastReviewedFoundationVersion}. Reason={reason?.Trim()}",
            IpAddress = HttpContext?.Connection.RemoteIpAddress?.ToString() ?? "internal",
            Severity = severity,
            TimestampUtc = now
        });
        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(ApiResponse<TransportOfficeGovernanceResult>.Ok(result, $"{actionName} completed."));
    }

    private static Guid GetUserId(ClaimsPrincipal principal)
    {
        var raw = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(raw, out var id) ? id : Guid.Empty;
    }
}

