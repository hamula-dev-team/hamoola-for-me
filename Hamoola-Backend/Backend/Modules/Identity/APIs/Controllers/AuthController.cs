using System.Security.Claims;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Contracts.Governance;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Localization;

namespace Hamoola.Identity.APIs;

[ApiController]
[Route("api/identity")]
[Tags("Identity")]
[Produces("application/json")]
public sealed class AuthController(
    IAuthService authService,
    IStringLocalizer<SharedResource> localizer) : ControllerBase
{
    [HttpPost("auth/login")]
    [EnableRateLimiting("identity-login-ip")]
    [ProducesResponseType(typeof(ApiResponse<TokenPairResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Login(
        [FromBody] LoginRequest request,
        CancellationToken cancellationToken)
    {
        var result = await authService.LoginAsync(request, cancellationToken);
        if (!result.Succeeded || result.Tokens is null)
        {
            var message = localizer["Auth_InvalidCredentials"].Value;
            return Unauthorized(ApiResponse<object>.Fail(message, [message]));
        }

        return Ok(ApiResponse<TokenPairResponse>.Ok(
            result.Tokens,
            localizer["Auth_Login_Success"].Value));
    }

    [HttpPost("auth/admin/login")]
    [EnableRateLimiting("identity-login-ip")]
    [ProducesResponseType(typeof(ApiResponse<TokenPairResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> AdminLogin(
        [FromBody] LoginRequest request,
        CancellationToken cancellationToken)
    {
        var result = await authService.AdminLoginAsync(request, cancellationToken);
        if (!result.Succeeded || result.Tokens is null)
        {
            var message = localizer["Auth_InvalidCredentials"].Value;
            return Unauthorized(ApiResponse<object>.Fail(message, [message]));
        }

        return Ok(ApiResponse<TokenPairResponse>.Ok(
            result.Tokens,
            localizer["Auth_Login_Success"].Value));
    }

    [HttpPost("auth/refresh")]
    [ProducesResponseType(typeof(ApiResponse<TokenPairResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Refresh(
        [FromBody] RefreshTokenRequest request,
        CancellationToken cancellationToken)
    {
        var result = await authService.RefreshAsync(request.RefreshToken, cancellationToken);
        if (!result.Succeeded || result.Tokens is null)
        {
            var message = localizer["Auth_RefreshTokenInvalid"].Value;
            return Unauthorized(ApiResponse<object>.Fail(message, [message]));
        }

        return Ok(ApiResponse<TokenPairResponse>.Ok(
            result.Tokens,
            localizer["Auth_TokenRefreshed"].Value));
    }

    [Authorize]
    [AllowDuringAccountSuspension]
    [HttpPost("auth/logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Logout(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentIdentity(out var userId, out var sessionId))
        {
            return Unauthorized(ApiResponse<object>.Fail(localizer["Auth_SessionInvalid"].Value));
        }

        await authService.RevokeSessionAsync(userId, sessionId, "Logout", cancellationToken);
        return NoContent();
    }

    [Authorize]
    [AllowDuringAccountSuspension]
    [HttpGet("auth/me")]
    [ProducesResponseType(typeof(ApiResponse<IdentityCurrentUserView>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Me(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentIdentity(out var userId, out _))
        {
            return Unauthorized(ApiResponse<object>.Fail(localizer["Auth_SessionInvalid"].Value));
        }

        var currentUser = await authService.GetCurrentUserAsync(userId, cancellationToken);
        return currentUser is null
            ? NotFound(ApiResponse<object>.Fail(localizer["Auth_AccountNotFound"].Value))
            : Ok(ApiResponse<IdentityCurrentUserView>.Ok(
                currentUser,
                localizer["Auth_CurrentUser_Retrieved"].Value));
    }

    [Authorize]
    [AllowDuringAccountSuspension]
    [HttpGet("auth/suspension")]
    [ProducesResponseType(typeof(ApiResponse<SuspendedAccountStatusView>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetSuspensionStatus(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentIdentity(out var userId, out _))
        {
            return Unauthorized(ApiResponse<object>.Fail(localizer["Auth_SessionInvalid"].Value));
        }

        var status = await authService.GetSuspendedAccountStatusAsync(userId, cancellationToken);
        return status is null
            ? NotFound(ApiResponse<object>.Fail("Account is not currently suspended.", ["ACCOUNT_NOT_SUSPENDED"]))
            : Ok(ApiResponse<SuspendedAccountStatusView>.Ok(status, "Suspension status retrieved successfully."));
    }

    [Authorize]
    [AllowDuringAccountSuspension]
    [HttpPost("auth/suspension/appeal")]
    [ProducesResponseType(typeof(ApiResponse<SuspensionAppealSubmissionView>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> SubmitSuspensionAppeal(
        [FromBody] SubmitSuspensionAppealRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetCurrentIdentity(out var userId, out _))
        {
            return Unauthorized(ApiResponse<object>.Fail(localizer["Auth_SessionInvalid"].Value));
        }

        var ipAddress = HttpContext?.Connection.RemoteIpAddress?.ToString() ?? "internal";
        var correlationId = HttpContext?.TraceIdentifier ?? Guid.NewGuid().ToString("N");
        var result = await authService.SubmitSuspensionAppealAsync(userId, request, ipAddress, correlationId, cancellationToken);
        if (!result.Succeeded || result.Appeal is null)
        {
            return StatusCode(
                result.StatusCode,
                ApiResponse<object>.Fail(
                    result.ErrorMessage ?? "Appeal submission failed.",
                    result.ErrorCode is null ? null : [result.ErrorCode]));
        }

        return Ok(ApiResponse<SuspensionAppealSubmissionView>.Ok(
            result.Appeal,
            "Suspension appeal submitted for support review."));
    }

    [Authorize]
    [HttpGet("sessions/current")]
    [ProducesResponseType(typeof(ApiResponse<IdentitySessionView>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> CurrentSession(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentIdentity(out var userId, out var sessionId))
        {
            return Unauthorized(ApiResponse<object>.Fail(localizer["Auth_SessionInvalid"].Value));
        }

        var session = await authService.GetCurrentSessionAsync(userId, sessionId, cancellationToken);
        return session is null
            ? NotFound(ApiResponse<object>.Fail(localizer["Auth_SessionNotFound"].Value))
            : Ok(ApiResponse<IdentitySessionView>.Ok(
                session,
                localizer["Auth_Session_Retrieved"].Value));
    }

    [Authorize]
    [HttpPost("sessions/current/revoke")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> RevokeCurrentSession(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentIdentity(out var userId, out var sessionId))
        {
            return Unauthorized(ApiResponse<object>.Fail(localizer["Auth_SessionInvalid"].Value));
        }

        await authService.RevokeSessionAsync(userId, sessionId, "UserRevokedCurrentSession", cancellationToken);
        return NoContent();
    }

    [Authorize]
    [HttpPost("sessions/revoke-all")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> RevokeAllSessions(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentIdentity(out var userId, out _))
        {
            return Unauthorized(ApiResponse<object>.Fail(localizer["Auth_SessionInvalid"].Value));
        }

        var revokedCount = await authService.RevokeAllSessionsAsync(
            userId,
            "UserRevokedAllSessions",
            cancellationToken);
        return Ok(ApiResponse<object>.Ok(
            new { revokedCount },
            localizer["Auth_SessionsRevoked"].Value));
    }

    private bool TryGetCurrentIdentity(out Guid userId, out Guid sessionId)
    {
        userId = Guid.Empty;
        sessionId = Guid.Empty;
        return Guid.TryParse(User.FindFirstValue("sub"), out userId)
            && Guid.TryParse(User.FindFirstValue("sid"), out sessionId);
    }
}
