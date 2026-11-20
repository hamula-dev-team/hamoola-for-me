using System.Security.Claims;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Localization;

namespace Hamoola.Administration.APIs;

[ApiController]
[Route("api/administration/status")]
[Tags("Administration — Status")]
[Produces("application/json")]
public sealed class AdministrationStatusController(
    IAdministrationStatusService statusService,
    IStringLocalizer<SharedResource> localizer) : ControllerBase
{
    [HttpGet("summary")]
    [Authorize(Policy = AdministrationPolicies.AdminOnly)]
    [ProducesResponseType(typeof(ApiResponse<SystemStatusSummaryDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetStatusSummary(CancellationToken cancellationToken = default)
    {
        var summary = await statusService.GetStatusSummaryAsync(cancellationToken);
        return Ok(ApiResponse<SystemStatusSummaryDto>.Ok(
            summary,
            localizer["Admin_StatusRetrieved"].Value));
    }

    [HttpGet("health")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public IActionResult HealthCheck()
    {
        return Ok(ApiResponse<object>.Ok(
            new { status = "Healthy", timestampUtc = DateTimeOffset.UtcNow },
            localizer["Admin_StatusRetrieved"].Value));
    }

    [HttpGet("settings")]
    [Authorize(Policy = AdministrationPolicies.AdminOnly)]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyList<SystemSettingDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAllSettings(CancellationToken cancellationToken = default)
    {
        var settings = await statusService.GetAllSettingsAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<SystemSettingDto>>.Ok(
            settings,
            localizer["Admin_SettingsRetrieved"].Value));
    }

    [HttpGet("settings/{key}")]
    [Authorize(Policy = AdministrationPolicies.AdminOnly)]
    [ProducesResponseType(typeof(ApiResponse<SystemSettingDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetSettingByKey(
        [FromRoute] string key,
        CancellationToken cancellationToken = default)
    {
        var setting = await statusService.GetSettingByKeyAsync(key, cancellationToken);
        if (setting is null)
        {
            return NotFound(ApiResponse<object>.Fail(localizer["Admin_SettingNotFound"].Value));
        }

        return Ok(ApiResponse<SystemSettingDto>.Ok(
            setting,
            localizer["Admin_SettingsRetrieved"].Value));
    }

    [HttpPut("settings/{key}")]
    [Authorize(Policy = AdministrationPolicies.SuperAdminOnly)]
    [ProducesResponseType(typeof(ApiResponse<SystemSettingDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> UpdateSetting(
        [FromRoute] string key,
        [FromBody] UpdateSystemSettingRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(key) || request is null)
        {
            return BadRequest(ApiResponse<object>.Fail(localizer["Admin_InvalidRequest"].Value));
        }

        var userId = GetUserId(User);
        var updated = await statusService.UpsertSettingAsync(
            key,
            request.Value,
            request.Description,
            userId,
            cancellationToken);

        return Ok(ApiResponse<SystemSettingDto>.Ok(
            updated,
            localizer["Admin_SettingUpdated"].Value));
    }

    private static Guid GetUserId(ClaimsPrincipal principal)
    {
        var claim = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? principal.FindFirst("sub")?.Value;
        return Guid.TryParse(claim, out var id) ? id : Guid.Empty;
    }
}
