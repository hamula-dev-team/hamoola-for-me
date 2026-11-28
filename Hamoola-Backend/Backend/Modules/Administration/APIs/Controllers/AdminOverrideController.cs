using System.Security.Claims;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Administration.APIs;

[ApiController]
[Route("api/administration")]
[Tags("Administration — Governance & Override")]
[Produces("application/json")]
[Authorize(Policy = AdministrationPolicies.SuperAdminOnly)]
public sealed class AdminOverrideController(
    IAdminOverrideService overrideService) : ControllerBase
{
    [HttpPost("verification-cases/{id:guid}/reopen")]
    [ProducesResponseType(typeof(ApiResponse<AdminOverrideOperationDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ReopenCase(
        [FromRoute] Guid id,
        [FromBody] CaseReopenRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request is null || string.IsNullOrWhiteSpace(request.Justification))
        {
            return BadRequest(ApiResponse<object>.Fail("A non-empty justification is required to reopen a case."));
        }

        var superAdminId = GetUserId(User);
        var superAdminName = GetUserName(User);

        try
        {
            var result = await overrideService.ReopenCaseAsync(id, superAdminId, superAdminName, request, cancellationToken);
            return Ok(ApiResponse<AdminOverrideOperationDto>.Ok(result, "Case reopened successfully under administrative override."));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ApiResponse<object>.Fail(ex.Message));
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(ApiResponse<object>.Fail("Concurrency conflict: verification case or claim was modified concurrently."));
        }
    }

    [HttpPost("verification-cases/{id:guid}/force-release-claim")]
    [ProducesResponseType(typeof(ApiResponse<AdminOverrideOperationDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ForceReleaseClaim(
        [FromRoute] Guid id,
        [FromBody] ForceReleaseClaimRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request is null || string.IsNullOrWhiteSpace(request.Justification))
        {
            return BadRequest(ApiResponse<object>.Fail("A non-empty justification is required to force release a claim."));
        }

        var superAdminId = GetUserId(User);
        var superAdminName = GetUserName(User);

        try
        {
            var result = await overrideService.ForceReleaseClaimAsync(id, superAdminId, superAdminName, request, cancellationToken);
            return Ok(ApiResponse<AdminOverrideOperationDto>.Ok(result, "Claim force released successfully."));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ApiResponse<object>.Fail(ex.Message));
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(ApiResponse<object>.Fail("Concurrency conflict: verification case or claim was modified concurrently."));
        }
    }

    [HttpPost("verification-decisions/{id:guid}/retry")]
    [ProducesResponseType(typeof(ApiResponse<AdminOverrideOperationDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RecoverStuckDecision(
        [FromRoute] Guid id,
        [FromBody] StuckRecoveryRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request is null || string.IsNullOrWhiteSpace(request.Justification))
        {
            return BadRequest(ApiResponse<object>.Fail("A non-empty justification is required to trigger recovery."));
        }

        var superAdminId = GetUserId(User);
        var superAdminName = GetUserName(User);

        try
        {
            var result = await overrideService.RecoverStuckDecisionAsync(id, superAdminId, superAdminName, request, cancellationToken);
            return Ok(ApiResponse<AdminOverrideOperationDto>.Ok(result, "Stuck decision recovery executed successfully."));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpGet("verification-cases/{id:guid}/overrides")]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyList<AdminOverrideOperationDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetCaseOverrides(
        [FromRoute] Guid id,
        CancellationToken cancellationToken = default)
    {
        var result = await overrideService.GetCaseOverridesAsync(id, cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<AdminOverrideOperationDto>>.Ok(result, "Case override history retrieved successfully."));
    }

    private static Guid GetUserId(ClaimsPrincipal principal)
    {
        var claim = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? principal.FindFirst("sub")?.Value;
        return Guid.TryParse(claim, out var id) ? id : Guid.Empty;
    }

    private static string GetUserName(ClaimsPrincipal principal)
    {
        return principal.FindFirst(ClaimTypes.Name)?.Value
            ?? principal.FindFirst("name")?.Value
            ?? "SuperAdminUser";
    }
}

