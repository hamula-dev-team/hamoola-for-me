using System.Security.Claims;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Administration.APIs.Controllers;

[ApiController]
[Route("api/administration/vehicle-combinations")]
[Authorize(Roles = "VerificationReviewer,SuperAdmin")]
public sealed class VehicleCombinationsController(
    AdministrationDbContext dbContext,
    IVehicleCombinationCompatibilityCoordinator compatibilityCoordinator) : ControllerBase
{
    [HttpPost("{combinationId:guid}/compatibility")]
    public async Task<IActionResult> RecordCompatibility(
        [FromRoute] Guid combinationId,
        [FromBody] RecordCombinationCompatibilityRequest request,
        CancellationToken cancellationToken = default)
    {
        var reviewerId = GetUserId(User);
        var reviewerName = User.FindFirstValue("name") ?? User.Identity?.Name ?? "Reviewer";
        var now = DateTimeOffset.UtcNow;

        var cases = await dbContext.VerificationCases
            .AsNoTracking()
            .Where(c => c.VehicleCombinationId == combinationId)
            .ToListAsync(cancellationToken);

        var tractorCaseId = cases.FirstOrDefault(c => c.DraftSubjectType == DraftSubjectType.VehicleTractor)?.Id;
        var trailerCaseId = cases.FirstOrDefault(c => c.DraftSubjectType == DraftSubjectType.VehicleTrailer)?.Id;

        var priorAttempts = await dbContext.VehicleCombinationCompatibilityReviews
            .CountAsync(r => r.VehicleCombinationId == combinationId, cancellationToken);

        var review = new VehicleCombinationCompatibilityReview
        {
            Id = Guid.NewGuid(),
            VehicleCombinationId = combinationId,
            TractorCaseId = tractorCaseId,
            TrailerCaseId = trailerCaseId,
            IsCompatible = request.IsCompatible,
            ReviewedByAdminId = reviewerId,
            ReviewedByAdminName = reviewerName,
            ReviewedAtUtc = now,
            Notes = request.Notes,
            AttemptNumber = priorAttempts + 1
        };

        dbContext.VehicleCombinationCompatibilityReviews.Add(review);
        await dbContext.SaveChangesAsync(cancellationToken);

        var coordResult = await compatibilityCoordinator.RecordCompatibilityDecisionAsync(
            new VehicleCombinationCompatibilityRequest(
                combinationId,
                request.IsCompatible,
                reviewerId,
                request.Notes,
                now),
            cancellationToken);

        if (!coordResult.Succeeded)
        {
            return BadRequest(ApiResponse<object>.Fail(coordResult.ErrorMessage ?? "Compatibility recording failed."));
        }

        return Ok(ApiResponse<RecordCombinationCompatibilityResponse>.Ok(
            new RecordCombinationCompatibilityResponse(
                review.Id,
                combinationId,
                request.IsCompatible,
                coordResult.IsCombinationActivated,
                review.AttemptNumber),
            "Vehicle combination compatibility decision recorded."));
    }

    [HttpGet("{combinationId:guid}/compatibility/history")]
    public async Task<IActionResult> GetCompatibilityHistory(
        [FromRoute] Guid combinationId,
        CancellationToken cancellationToken = default)
    {
        var history = await dbContext.VehicleCombinationCompatibilityReviews
            .AsNoTracking()
            .Where(r => r.VehicleCombinationId == combinationId)
            .OrderBy(r => r.AttemptNumber)
            .ToListAsync(cancellationToken);

        return Ok(ApiResponse<IReadOnlyList<VehicleCombinationCompatibilityReview>>.Ok(history, "Compatibility review history retrieved."));
    }

    private static Guid GetUserId(ClaimsPrincipal user)
    {
        var raw = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        return Guid.TryParse(raw, out var id) ? id : Guid.Empty;
    }
}

public sealed record RecordCombinationCompatibilityRequest(bool IsCompatible, string? Notes = null);

public sealed record RecordCombinationCompatibilityResponse(
    Guid ReviewId,
    Guid VehicleCombinationId,
    bool IsCompatible,
    bool IsCombinationActivated,
    int AttemptNumber);

