
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Application.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Localization;

namespace Hamoola.Identity.APIs;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly IStringLocalizer<SharedResource> _localizer;

    public AuthController(
        IAuthService authService,
        IStringLocalizer<SharedResource> localizer)
    {
        _authService = authService;
        _localizer = localizer;
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register(
        [FromBody] RegisterRequest request)
    {
        var result = await _authService.RegisterAsync(
            request.AccountType,
            request.FullName,
            request.PhoneNumber,
            request.Password,
            request.ConfirmPassword);

        if (!result.Succeeded)
        {
            return BadRequest(
                ApiResponse<object>.Fail(
                    _localizer["Auth_Register_Failed"].Value,
                    result.Errors.Select(LocalizeError).ToArray()));
        }

        return StatusCode(
            StatusCodes.Status201Created,
            ApiResponse<object>.Ok(
                new { },
                _localizer["Auth_Register_Success"].Value));
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login(
        [FromBody] LoginRequest request)
    {
        var result = await _authService.LoginAsync(
            request.PhoneNumber,
            request.Password);

        if (!result.Succeeded)
        {
            return Unauthorized(
                ApiResponse<object>.Fail(
                    _localizer["Auth_InvalidCredentials"].Value,
                    result.Errors.Select(LocalizeError).ToArray()));
        }

        return Ok(
            ApiResponse<AuthResult>.Ok(
                result,
                _localizer["Auth_Login_Success"].Value));
    }

    private string LocalizeError(string errorCode)
    {
        var resourceKey = errorCode switch
        {
            "Auth_PasswordsDoNotMatch" => "Auth_PasswordsDoNotMatch",
            "Auth_InvalidCredentials" => "Auth_InvalidCredentials",
            "DuplicateUserName" => "Auth_PhoneNumberAlreadyRegistered",
            "DuplicateEmail" => "Identity_EmailAlreadyRegistered",
            "InvalidEmail" => "Identity_InvalidEmail",
            "PasswordTooShort" => "Identity_PasswordRequirementsNotMet",
            "PasswordRequiresDigit" => "Identity_PasswordRequirementsNotMet",
            "PasswordRequiresLower" => "Identity_PasswordRequirementsNotMet",
            "PasswordRequiresUpper" => "Identity_PasswordRequirementsNotMet",
            "PasswordRequiresNonAlphanumeric" => "Identity_PasswordRequirementsNotMet",
            "PasswordRequiresUniqueChars" => "Identity_PasswordRequirementsNotMet",
            _ => "Identity_OperationFailed"
        };

        return _localizer[resourceKey].Value;
    }
}
