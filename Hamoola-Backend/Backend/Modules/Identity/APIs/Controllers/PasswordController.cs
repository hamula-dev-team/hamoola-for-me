using System.Security.Claims;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Localization;

namespace Hamoola.Identity.APIs;

[ApiController]
[Route("api/identity/password")]
[Tags("Identity — Password")]
[Produces("application/json")]
public sealed class PasswordController(
    IPasswordManagementService passwordService,
    IStringLocalizer<SharedResource> localizer) : ControllerBase
{
    [Authorize]
    [HttpPost("change")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Change(
        [FromBody] ChangePasswordRequest request,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var userId))
        {
            return Unauthorized(ApiResponse<object>.Fail(localizer["Auth_SessionInvalid"].Value));
        }

        var result = await passwordService.ChangePasswordAsync(userId, request, cancellationToken);
        if (!result.Succeeded)
        {
            return BadRequest(ApiResponse<object>.Fail(GetPasswordErrorMessage(result.Failure)));
        }

        return NoContent();
    }

    [HttpPost("recovery/start")]
    [EnableRateLimiting("registration-start-ip")]
    [ProducesResponseType(typeof(ApiResponse<PasswordRecoveryStartResponse>), StatusCodes.Status202Accepted)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> StartRecovery(
        [FromBody] StartPasswordRecoveryRequest request,
        CancellationToken cancellationToken)
    {
        var result = await passwordService.StartRecoveryAsync(request, cancellationToken);
        if (!result.Succeeded && result.Failure == PasswordRecoveryFailure.DependencyUnavailable)
        {
            return StatusCode(
                StatusCodes.Status503ServiceUnavailable,
                ApiResponse<object>.Fail(
                    localizer["Password_RecoveryDeliveryUnavailable"].Value,
                    ["OTP_DELIVERY_UNAVAILABLE"]));
        }

        return Accepted(ApiResponse<PasswordRecoveryStartResponse>.Ok(
            result.Start!,
            localizer["Password_RecoveryAccepted"].Value));
    }

    [HttpPost("recovery/verify")]
    [EnableRateLimiting("registration-verify-ip")]
    [ProducesResponseType(typeof(ApiResponse<PasswordRecoveryVerificationResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> VerifyRecoveryOtp(
        [FromBody] VerifyPasswordRecoveryRequest request,
        CancellationToken cancellationToken)
    {
        var result = await passwordService.VerifyRecoveryOtpAsync(request, cancellationToken);
        if (!result.Succeeded || result.Verification is null)
        {
            return BadRequest(ApiResponse<object>.Fail(localizer["Password_RecoveryOtpInvalid"].Value));
        }

        return Ok(ApiResponse<PasswordRecoveryVerificationResponse>.Ok(
            result.Verification,
            localizer["Password_RecoveryOtpVerified"].Value));
    }

    [HttpPost("recovery/complete")]
    [EnableRateLimiting("registration-verify-ip")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> CompleteRecovery(
        [FromBody] CompletePasswordRecoveryRequest request,
        CancellationToken cancellationToken)
    {
        var result = await passwordService.CompleteRecoveryAsync(request, cancellationToken);
        if (!result.Succeeded)
        {
            return BadRequest(ApiResponse<object>.Fail(GetPasswordErrorMessage(result.Failure)));
        }

        return NoContent();
    }

    private string GetPasswordErrorMessage(PasswordRecoveryFailure failure) => failure switch
    {
        PasswordRecoveryFailure.PasswordsDoNotMatch => localizer["Password_ConfirmationMismatch"].Value,
        PasswordRecoveryFailure.CurrentPasswordIncorrect => localizer["Password_CurrentIncorrect"].Value,
        PasswordRecoveryFailure.PasswordRejected => localizer["Identity_PasswordRequirementsNotMet"].Value,
        PasswordRecoveryFailure.InvalidToken or PasswordRecoveryFailure.InvalidOtp or
            PasswordRecoveryFailure.Expired or PasswordRecoveryFailure.Locked =>
            localizer["Password_RecoveryOtpInvalid"].Value,
        _ => localizer["Identity_OperationFailed"].Value
    };
}
