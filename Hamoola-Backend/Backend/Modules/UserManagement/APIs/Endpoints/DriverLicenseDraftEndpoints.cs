using System.Security.Claims;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Application.Features.DriverLicense.DTOs;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.UserManagement.APIs.Endpoints;

public static class DriverLicenseDraftEndpoints
{
    public static IEndpointRouteBuilder MapDriverLicenseDraftEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/user-management/drivers/me/draft/license")
            .RequireAuthorization()
            .WithTags("Driver License Drafts");

        group.MapGet("", async (
            ClaimsPrincipal user,
            IDriverLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            var userId = GetUserId(user);
            var result = await service.GetMyLicenseDraftAsync(userId, cancellationToken);
            return ToActionResult(result, "Driver license draft retrieved.");
        });

        group.MapPut("", async (
            ClaimsPrincipal user,
            [FromBody] UpdateDriverLicenseDraftRequest request,
            IDriverLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            var userId = GetUserId(user);
            var result = await service.SaveLicenseDraftAsync(userId, request, cancellationToken);
            return ToActionResult(result, "Driver license draft saved.");
        });

        group.MapGet("/readiness", async (
            ClaimsPrincipal user,
            IDriverLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            var userId = GetUserId(user);
            var result = await service.GetLicenseReadinessAsync(userId, cancellationToken);
            return ToActionResult(result, "Driver license draft readiness evaluated.");
        });

        group.MapPost("/documents", async (
            ClaimsPrincipal user,
            [FromForm] string documentType,
            [FromForm] int? expectedEditVersion,
            IFormFile file,
            IDriverLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (file is null || file.Length == 0)
            {
                return Results.BadRequest(ApiResponse<object>.Fail("A non-empty file is required."));
            }

            var userId = GetUserId(user);
            await using var stream = file.OpenReadStream();
            var result = await service.UploadLicenseDocumentAsync(
                userId,
                documentType,
                file.FileName,
                file.ContentType,
                stream,
                expectedEditVersion,
                cancellationToken);

            return ToActionResult(result, "Driver license document uploaded.");
        }).DisableAntiforgery();

        group.MapPost("/submit", async (
            ClaimsPrincipal user,
            [FromBody] SubmitDriverLicenseDraftRequest request,
            IDriverLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            var userId = GetUserId(user);
            var result = await service.SubmitLicenseDraftAsync(userId, request, cancellationToken);
            return ToActionResult(result, "Driver license draft submitted for review.");
        });

        app.MapGet("/api/user-management/drivers/me/operational-eligibility", async (
            ClaimsPrincipal user,
            UserManagementDbContext dbContext,
            Hamoola.BuildingBlocks.Contracts.Verification.IDriverOperationalEligibilityService eligibilityService,
            CancellationToken cancellationToken) =>
        {
            var userId = GetUserId(user);
            var profileId = await Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.FirstOrDefaultAsync(
                dbContext.UserProfiles.Where(p => p.UserId == userId).Select(p => (Guid?)p.Id), cancellationToken);
            if (!profileId.HasValue)
            {
                return Results.NotFound(ApiResponse<object>.Fail("Driver profile not found."));
            }

            var result = await eligibilityService.EvaluateEligibilityAsync(profileId.Value, cancellationToken);
            return Results.Ok(ApiResponse<Hamoola.BuildingBlocks.Contracts.Verification.DriverOperationalEligibilityResult>.Ok(
                result, "Driver operational eligibility evaluated."));
        })
        .RequireAuthorization()
        .WithTags("Driver Operational Eligibility");

        return app;
    }

    private static Guid GetUserId(ClaimsPrincipal user)
    {
        var raw = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        return Guid.TryParse(raw, out var id) ? id : Guid.Empty;
    }

    private static IResult ToActionResult<T>(DraftOperationResult<T> result, string successMessage)
    {
        if (result.Succeeded)
        {
            return Results.Json(ApiResponse<T>.Ok(result.Value!, successMessage), statusCode: result.StatusCode);
        }

        return Results.Json(
            ApiResponse<object>.Fail(result.ErrorMessage ?? "Operation failed."),
            statusCode: result.StatusCode);
    }
}
