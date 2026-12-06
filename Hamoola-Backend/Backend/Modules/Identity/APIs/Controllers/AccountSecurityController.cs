using System.Security.Claims;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.Extensions.Localization;

namespace Hamoola.Identity.APIs;

[ApiController]
[Route("api/identity")]
[Tags("Identity — Account Security")]
[Produces("application/json")]
public sealed class AccountSecurityController(
    IAccountSecurityService accountSecurityService,
    IStringLocalizer<SharedResource> localizer) : ControllerBase
{
    [HttpPost("accounts/{userId:guid}/disable")]
    [Authorize(Roles = $"{IdentityRoleNames.SuperAdmin},{IdentityRoleNames.Admin}")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DisableAccount(
        [FromRoute] Guid userId,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] DisableAccountRequest? request,
        CancellationToken cancellationToken)
    {
        var actorId = Guid.TryParse(User.FindFirstValue("sub") ?? User.FindFirstValue(ClaimTypes.NameIdentifier), out var parsedActorId) ? parsedActorId : (Guid?)null;
        var actorRole = User.FindFirstValue(ClaimTypes.Role) ?? "Administrator";
        var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "internal";
        var correlationId = HttpContext?.TraceIdentifier ?? Guid.NewGuid().ToString("N");
        var reason = !string.IsNullOrWhiteSpace(request?.Reason) ? request.Reason : "AccountDisabled";
        var succeeded = await accountSecurityService.DisableAccountAsync(
            userId,
            reason,
            actorId,
            actorRole,
            ipAddress,
            correlationId,
            cancellationToken);
        if (!succeeded)
        {
            return NotFound(ApiResponse<object>.Fail(localizer["Auth_AccountNotFound"].Value));
        }

        return Ok(ApiResponse<object>.Ok(
            new { userId, isEnabled = false },
            localizer["AccountSecurity_Disabled"].Value));
    }

    [HttpPost("accounts/{userId:guid}/reactivate")]
    [Authorize(Roles = $"{IdentityRoleNames.SuperAdmin},{IdentityRoleNames.Admin}")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ReactivateAccount(
        [FromRoute] Guid userId,
        CancellationToken cancellationToken)
    {
        var actorId = Guid.TryParse(User.FindFirstValue("sub") ?? User.FindFirstValue(ClaimTypes.NameIdentifier), out var parsedActorId) ? parsedActorId : (Guid?)null;
        var actorRole = User.FindFirstValue(ClaimTypes.Role) ?? "Administrator";
        var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "internal";
        var correlationId = HttpContext?.TraceIdentifier ?? Guid.NewGuid().ToString("N");
        var succeeded = await accountSecurityService.ReactivateAccountAsync(
            userId,
            "AccountReactivated",
            actorId,
            actorRole,
            ipAddress,
            correlationId,
            cancellationToken);
        if (!succeeded)
        {
            return NotFound(ApiResponse<object>.Fail(localizer["Auth_AccountNotFound"].Value));
        }

        return Ok(ApiResponse<object>.Ok(
            new { userId, isEnabled = true },
            localizer["AccountSecurity_Reactivated"].Value));
    }

    [HttpGet("accounts/{userId:guid}/security")]
    [Authorize(Roles = $"{IdentityRoleNames.SuperAdmin},{IdentityRoleNames.Admin}")]
    [ProducesResponseType(typeof(ApiResponse<AccountSecurityDetails>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetAccountSecurity(
        [FromRoute] Guid userId,
        CancellationToken cancellationToken)
    {
        var security = await accountSecurityService.GetAccountSecurityAsync(userId, cancellationToken);
        return security is null
            ? NotFound(ApiResponse<object>.Fail(localizer["Auth_AccountNotFound"].Value))
            : Ok(ApiResponse<AccountSecurityDetails>.Ok(
                security,
                localizer["AccountSecurity_Retrieved"].Value));
    }

    [HttpGet("account/security")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<AccountSecuritySummary>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetMyAccountSecurity(CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var currentUserId))
        {
            return Unauthorized(ApiResponse<object>.Fail(localizer["Auth_SessionInvalid"].Value));
        }

        var security = await accountSecurityService.GetMyAccountSecurityAsync(currentUserId, cancellationToken);
        return security is null
            ? NotFound(ApiResponse<object>.Fail(localizer["Auth_AccountNotFound"].Value))
            : Ok(ApiResponse<AccountSecuritySummary>.Ok(
                security,
                localizer["AccountSecurity_Retrieved"].Value));
    }
}
