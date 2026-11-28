using System.Security.Claims;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Governance;
using Hamoola.BuildingBlocks.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Hamoola.Administration.APIs;

public sealed record UserAccountGovernanceReasonRequest(string Reason);

[ApiController]
[Route("api/administration/users")]
[Tags("Administration — Centralized User Account Governance")]
[Produces("application/json")]
[Authorize(Policy = AdministrationPolicies.AdminOnly)]
public sealed class UserAccountGovernanceController(
    IUserAccountGovernanceCoordinator governanceCoordinator) : ControllerBase
{
    [HttpPost("{userId:guid}/suspend")]
    public async Task<IActionResult> SuspendUser(
        [FromRoute] Guid userId,
        [FromBody] UserAccountGovernanceReasonRequest? request,
        CancellationToken cancellationToken = default)
    {
        var adminId = GetUserId(User);
        if (adminId == Guid.Empty)
        {
            return Unauthorized(ApiResponse<object>.Fail("Authenticated administrator identity is required.", ["UNAUTHORIZED"]));
        }

        var now = DateTimeOffset.UtcNow;
        var result = await governanceCoordinator.SuspendAccountAsync(
            new UserAccountSuspendRequest(
                userId,
                adminId,
                request?.Reason ?? string.Empty,
                now,
                GetPrimaryAdminRole(User),
                GetRemoteIpAddress(),
                GetCorrelationId()),
            cancellationToken);

        return ToActionResult("UserAccountSuspended", result);
    }

    [HttpPost("{userId:guid}/disable")]
    public async Task<IActionResult> DisableUser(
        [FromRoute] Guid userId,
        [FromBody] UserAccountGovernanceReasonRequest? request,
        CancellationToken cancellationToken = default)
    {
        var adminId = GetUserId(User);
        if (adminId == Guid.Empty)
        {
            return Unauthorized(ApiResponse<object>.Fail("Authenticated administrator identity is required.", ["UNAUTHORIZED"]));
        }

        var now = DateTimeOffset.UtcNow;
        var result = await governanceCoordinator.DisableAccountAsync(
            new UserAccountDisableRequest(
                userId,
                adminId,
                request?.Reason ?? string.Empty,
                now,
                GetPrimaryAdminRole(User),
                GetRemoteIpAddress(),
                GetCorrelationId()),
            cancellationToken);

        return ToActionResult("UserAccountDisabled", result);
    }

    [HttpPost("{userId:guid}/reactivate")]
    public async Task<IActionResult> ReactivateUser(
        [FromRoute] Guid userId,
        [FromBody] UserAccountGovernanceReasonRequest? request,
        CancellationToken cancellationToken = default)
    {
        var adminId = GetUserId(User);
        if (adminId == Guid.Empty)
        {
            return Unauthorized(ApiResponse<object>.Fail("Authenticated administrator identity is required.", ["UNAUTHORIZED"]));
        }

        var now = DateTimeOffset.UtcNow;
        var result = await governanceCoordinator.ReactivateAccountAsync(
            new UserAccountReactivateRequest(
                userId,
                adminId,
                string.IsNullOrWhiteSpace(request?.Reason) ? "AccountReactivated" : request.Reason,
                now,
                GetPrimaryAdminRole(User),
                GetRemoteIpAddress(),
                GetCorrelationId()),
            cancellationToken);

        return ToActionResult("UserAccountReactivated", result);
    }

    private IActionResult ToActionResult(string action, UserAccountGovernanceResult result)
    {
        if (!result.Succeeded)
        {
            return StatusCode(
                result.StatusCode,
                ApiResponse<object>.Fail(
                    result.ErrorMessage ?? "Action failed",
                    result.ErrorCode is null ? null : [result.ErrorCode]));
        }

        return Ok(ApiResponse<UserAccountGovernanceResult>.Ok(result, $"{action} successfully completed."));
    }

    private string GetRemoteIpAddress() =>
        HttpContext?.Connection.RemoteIpAddress?.ToString() ?? "internal";

    private string GetCorrelationId() =>
        HttpContext?.TraceIdentifier ?? Guid.NewGuid().ToString("N");

    private static string GetPrimaryAdminRole(ClaimsPrincipal principal) =>
        principal.FindAll(ClaimTypes.Role)
            .Select(c => c.Value)
            .FirstOrDefault(r => r == AdministrationRoleNames.SuperAdmin || r == AdministrationRoleNames.Admin)
        ?? "Administrator";

    private static Guid GetUserId(ClaimsPrincipal principal)
    {
        var sub = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(sub, out var id) ? id : Guid.Empty;
    }
}
