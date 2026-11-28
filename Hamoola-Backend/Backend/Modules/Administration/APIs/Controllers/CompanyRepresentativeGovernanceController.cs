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

public sealed record SuspendCompanyRepresentativeRequest(string ReasonCode, string ReasonNotes);
public sealed record ReactivateCompanyRepresentativeRequest(string ReasonNotes);
public sealed record RepresentativeGovernanceActionDto(Guid UserProfileId, Guid RepresentativeId, string NewStatus);

[ApiController]
[Route("api/administration/company-merchants")]
[Tags("Administration — CompanyMerchant Representative Governance")]
[Produces("application/json")]
[Authorize(Policy = AdministrationPolicies.AdminOnly)]
public sealed class CompanyRepresentativeGovernanceController(
    ICompanyRepresentativeGovernanceCoordinator governanceCoordinator,
    AdministrationDbContext dbContext) : ControllerBase
{
    [HttpPost("{userProfileId:guid}/representative/suspend")]
    [ProducesResponseType(typeof(ApiResponse<RepresentativeGovernanceActionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> SuspendRepresentative(
        [FromRoute] Guid userProfileId,
        [FromBody] SuspendCompanyRepresentativeRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request is null || string.IsNullOrWhiteSpace(request.ReasonCode) || string.IsNullOrWhiteSpace(request.ReasonNotes))
        {
            return BadRequest(ApiResponse<object>.Fail("Both ReasonCode and ReasonNotes are required.", ["REASON_REQUIRED"]));
        }

        var adminId = GetUserId(User);
        var now = DateTimeOffset.UtcNow;

        var result = await governanceCoordinator.SuspendRepresentativeAsync(
            new CompanyRepresentativeSuspendRequest(userProfileId, adminId, request.ReasonCode, request.ReasonNotes, now),
            cancellationToken);

        if (!result.Succeeded)
        {
            return StatusCode(result.StatusCode, ApiResponse<object>.Fail(
                result.ErrorMessage ?? "Failed to suspend representative.",
                result.ErrorCode is null ? null : [result.ErrorCode]));
        }

        dbContext.AdminAuditLogs.Add(new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = adminId,
            PerformedByRole = GetPrimaryAdminRole(User),
            Action = "CompanyRepresentativeSuspended",
            TargetType = "AuthorizedRepresentative",
            TargetId = result.RepresentativeId?.ToString() ?? userProfileId.ToString(),
            Details = $"CompanyMerchant {userProfileId} representative suspended. Code={request.ReasonCode.Trim()}. Notes={request.ReasonNotes.Trim()}",
            IpAddress = HttpContext?.Connection.RemoteIpAddress?.ToString() ?? "internal",
            Severity = AdminAuditSeverity.Warning,
            TimestampUtc = now
        });
        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(ApiResponse<RepresentativeGovernanceActionDto>.Ok(
            new RepresentativeGovernanceActionDto(userProfileId, result.RepresentativeId!.Value, result.NewStatus!),
            "Company representative suspended successfully."));
    }

    [HttpPost("{userProfileId:guid}/representative/reactivate")]
    [ProducesResponseType(typeof(ApiResponse<RepresentativeGovernanceActionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ReactivateRepresentative(
        [FromRoute] Guid userProfileId,
        [FromBody] ReactivateCompanyRepresentativeRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request is null || string.IsNullOrWhiteSpace(request.ReasonNotes))
        {
            return BadRequest(ApiResponse<object>.Fail("ReasonNotes is required.", ["REASON_REQUIRED"]));
        }

        var adminId = GetUserId(User);
        var now = DateTimeOffset.UtcNow;

        var result = await governanceCoordinator.ReactivateRepresentativeAsync(
            new CompanyRepresentativeReactivateRequest(userProfileId, adminId, request.ReasonNotes, now),
            cancellationToken);

        if (!result.Succeeded)
        {
            return StatusCode(result.StatusCode, ApiResponse<object>.Fail(
                result.ErrorMessage ?? "Failed to reactivate representative.",
                result.ErrorCode is null ? null : [result.ErrorCode]));
        }

        dbContext.AdminAuditLogs.Add(new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = adminId,
            PerformedByRole = GetPrimaryAdminRole(User),
            Action = "CompanyRepresentativeReactivated",
            TargetType = "AuthorizedRepresentative",
            TargetId = result.RepresentativeId?.ToString() ?? userProfileId.ToString(),
            Details = $"CompanyMerchant {userProfileId} representative reactivated. Notes={request.ReasonNotes.Trim()}",
            IpAddress = HttpContext?.Connection.RemoteIpAddress?.ToString() ?? "internal",
            Severity = AdminAuditSeverity.Info,
            TimestampUtc = now
        });
        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(ApiResponse<RepresentativeGovernanceActionDto>.Ok(
            new RepresentativeGovernanceActionDto(userProfileId, result.RepresentativeId!.Value, result.NewStatus!),
            "Company representative reactivated successfully."));
    }

    private static Guid GetUserId(ClaimsPrincipal user)
    {
        var raw = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        return Guid.TryParse(raw, out var id) ? id : Guid.Empty;
    }

    private static string GetPrimaryAdminRole(ClaimsPrincipal user) =>
        user.IsInRole(AdministrationRoleNames.SuperAdmin) || user.HasClaim("role", AdministrationRoleNames.SuperAdmin)
            ? AdministrationRoleNames.SuperAdmin
            : AdministrationRoleNames.Admin;
}

