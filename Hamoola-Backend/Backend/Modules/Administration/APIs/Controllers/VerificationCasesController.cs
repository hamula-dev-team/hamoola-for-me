using System.Security.Claims;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;

namespace Hamoola.Administration.APIs;

[ApiController]
[Route("api/administration/verification-cases")]
[Tags("Administration — Verification Review")]
[Produces("application/json")]
[Authorize(Policy = AdministrationPolicies.OperationsReviewer)]
public sealed class VerificationCasesController(
    IVerificationClaimService claimService,
    IVerificationReviewService reviewService,
    IVerificationDecisionService decisionService) : ControllerBase
{
    [HttpPost("{id:guid}/claim")]
    [ProducesResponseType(typeof(ApiResponse<ClaimCaseResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ClaimCase(
        [FromRoute] Guid id,
        CancellationToken cancellationToken = default)
    {
        var reviewerId = GetUserId(User);
        var reviewerName = GetUserName(User);

        try
        {
            var result = await claimService.ClaimCaseAsync(id, reviewerId, reviewerName, cancellationToken);
            return Ok(ApiResponse<ClaimCaseResponseDto>.Ok(result, "Case claimed successfully."));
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
            return Conflict(ApiResponse<object>.Fail("Concurrency conflict: verification case was modified concurrently."));
        }
    }

    [HttpPost("{id:guid}/claims/{claimId:guid}/renew")]
    [ProducesResponseType(typeof(ApiResponse<RenewClaimResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> RenewClaim(
        [FromRoute] Guid id,
        [FromRoute] Guid claimId,
        CancellationToken cancellationToken = default)
    {
        var reviewerId = GetUserId(User);

        try
        {
            var result = await claimService.RenewClaimAsync(id, claimId, reviewerId, cancellationToken);
            return Ok(ApiResponse<RenewClaimResponseDto>.Ok(result, "Claim renewed successfully."));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Fail(ex.Message));
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ApiResponse<object>.Fail(ex.Message));
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(ApiResponse<object>.Fail("Concurrency conflict: verification case was modified concurrently."));
        }
    }

    [HttpPost("{id:guid}/claims/{claimId:guid}/release")]
    [ProducesResponseType(typeof(ApiResponse<ReleaseClaimResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ReleaseClaim(
        [FromRoute] Guid id,
        [FromRoute] Guid claimId,
        [FromBody] ReleaseClaimRequest? request,
        CancellationToken cancellationToken = default)
    {
        var reviewerId = GetUserId(User);

        try
        {
            var result = await claimService.ReleaseClaimAsync(id, claimId, reviewerId, request?.Reason, cancellationToken);
            return Ok(ApiResponse<ReleaseClaimResponseDto>.Ok(result, "Claim released successfully."));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Fail(ex.Message));
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(ApiResponse<object>.Fail("Concurrency conflict: verification claim was modified concurrently."));
        }
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse<VerificationCaseDetailDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> GetCaseDetails(
        [FromRoute] Guid id,
        [FromHeader(Name = "X-Claim-Id")] Guid? claimId,
        CancellationToken cancellationToken = default)
    {
        if (!claimId.HasValue || claimId.Value == Guid.Empty)
        {
            return BadRequest(ApiResponse<object>.Fail("Header 'X-Claim-Id' is required to inspect case details."));
        }

        var reviewerId = GetUserId(User);

        try
        {
            var result = await reviewService.GetCaseDetailsAsync(id, claimId.Value, reviewerId, cancellationToken);
            return Ok(ApiResponse<VerificationCaseDetailDto>.Ok(result, "Case details retrieved successfully."));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Fail(ex.Message));
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ApiResponse<object>.Fail(ex.Message));
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(ApiResponse<object>.Fail("Concurrency conflict: verification case was modified concurrently."));
        }
    }

    [HttpGet("{id:guid}/documents/{documentId:guid}/preview")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status206PartialContent)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> PreviewDocument(
        [FromRoute] Guid id,
        [FromRoute] Guid documentId,
        [FromHeader(Name = "X-Claim-Id")] Guid? claimId,
        CancellationToken cancellationToken = default)
    {
        if (!claimId.HasValue || claimId.Value == Guid.Empty)
        {
            return BadRequest(ApiResponse<object>.Fail("Header 'X-Claim-Id' is required to preview documents."));
        }

        var reviewerId = GetUserId(User);

        try
        {
            var streamResult = await reviewService.PreviewDocumentStreamAsync(id, documentId, claimId.Value, reviewerId, cancellationToken);
            Response.Headers.CacheControl = "private, no-store";
            return File(streamResult.ContentStream, streamResult.MimeType, streamResult.FileName, enableRangeProcessing: true);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Fail(ex.Message));
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ApiResponse<object>.Fail(ex.Message));
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(ApiResponse<object>.Fail("Concurrency conflict: verification case was modified concurrently."));
        }
    }

    [HttpPut("{id:guid}/documents/{documentId:guid}/review")]
    [ProducesResponseType(typeof(ApiResponse<DocumentAuditRecordDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ReviewDocument(
        [FromRoute] Guid id,
        [FromRoute] Guid documentId,
        [FromHeader(Name = "X-Claim-Id")] Guid? claimId,
        [FromBody] ReviewDocumentRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!claimId.HasValue || claimId.Value == Guid.Empty)
        {
            return BadRequest(ApiResponse<object>.Fail("Header 'X-Claim-Id' is required to review documents."));
        }

        var reviewerId = GetUserId(User);

        try
        {
            var result = await reviewService.ReviewDocumentAsync(id, documentId, claimId.Value, reviewerId, request, cancellationToken);
            return Ok(ApiResponse<DocumentAuditRecordDto>.Ok(result, "Document evaluation saved successfully."));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Fail(ex.Message));
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ApiResponse<object>.Fail(ex.Message));
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(ApiResponse<object>.Fail("Concurrency conflict: verification case was modified concurrently."));
        }
    }

    [HttpPost("{id:guid}/decisions/approve")]
    [ProducesResponseType(typeof(ApiResponse<VerificationDecisionResultDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ApproveCase(
        [FromRoute] Guid id,
        [FromHeader(Name = "X-Claim-Id")] Guid? claimId,
        [FromBody] ApproveVerificationCaseRequest? request,
        CancellationToken cancellationToken = default)
    {
        if (!claimId.HasValue || claimId.Value == Guid.Empty)
        {
            return BadRequest(ApiResponse<object>.Fail("Header 'X-Claim-Id' is required to make a decision."));
        }

        var reviewerId = GetUserId(User);
        var reviewerName = GetUserName(User);

        try
        {
            var result = await decisionService.ApproveCaseAsync(
                id,
                claimId.Value,
                reviewerId,
                reviewerName,
                request ?? new ApproveVerificationCaseRequest(null),
                cancellationToken);

            return Ok(ApiResponse<VerificationDecisionResultDto>.Ok(result, "Verification case approved successfully."));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Fail(ex.Message));
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ApiResponse<object>.Fail(ex.Message));
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(ApiResponse<object>.Fail("Concurrency conflict: verification case was modified concurrently."));
        }
    }

    [HttpPost("{id:guid}/decisions/reject")]
    [ProducesResponseType(typeof(ApiResponse<VerificationDecisionResultDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> RejectCase(
        [FromRoute] Guid id,
        [FromHeader(Name = "X-Claim-Id")] Guid? claimId,
        [FromBody] RejectVerificationCaseRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!claimId.HasValue || claimId.Value == Guid.Empty)
        {
            return BadRequest(ApiResponse<object>.Fail("Header 'X-Claim-Id' is required to make a decision."));
        }

        if (request is null || request.RejectionReasons is null || request.RejectionReasons.Count == 0)
        {
            return BadRequest(ApiResponse<object>.Fail("At least one structured rejection reason item is required to reject a case."));
        }

        var reviewerId = GetUserId(User);
        var reviewerName = GetUserName(User);

        try
        {
            var result = await decisionService.RejectCaseAsync(
                id,
                claimId.Value,
                reviewerId,
                reviewerName,
                request,
                cancellationToken);

            return Ok(ApiResponse<VerificationDecisionResultDto>.Ok(result, "Verification case rejected and draft reopened for action."));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Fail(ex.Message));
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ApiResponse<object>.Fail(ex.Message));
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(ApiResponse<object>.Fail("Concurrency conflict: verification case was modified concurrently."));
        }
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
            ?? "AdminReviewer";
    }
}
