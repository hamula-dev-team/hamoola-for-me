using System.Security.Claims;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Localization;

namespace Hamoola.Administration.APIs;

[ApiController]
[Route("api/administration/verification-queue")]
[Tags("Administration — Verification Queue")]
[Produces("application/json")]
[Authorize(Policy = AdministrationPolicies.OperationsReviewer)]
public sealed class VerificationQueueController(
    IVerificationQueueService queueService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<PagedResult<VerificationQueueItemDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetQueue(
        [FromQuery] string? accountType,
        [FromQuery] VerificationCaseStatus? status,
        [FromQuery] bool? isResubmission,
        [FromQuery] string? searchTerm,
        [FromQuery] DateTimeOffset? fromDateUtc,
        [FromQuery] DateTimeOffset? toDateUtc,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] DraftSubjectType? draftSubjectType = null,
        CancellationToken cancellationToken = default)
    {
        if (draftSubjectType.HasValue && !Enum.IsDefined(draftSubjectType.Value))
        {
            return BadRequest(ApiResponse<object>.Fail($"Invalid draftSubjectType '{draftSubjectType.Value}'."));
        }

        var filter = new VerificationQueueFilter(
            accountType,
            status,
            isResubmission,
            searchTerm,
            fromDateUtc,
            toDateUtc,
            page,
            pageSize,
            draftSubjectType);

        var result = await queueService.GetQueueAsync(filter, cancellationToken);
        return Ok(ApiResponse<PagedResult<VerificationQueueItemDto>>.Ok(result, "Verification queue retrieved successfully."));
    }
}
