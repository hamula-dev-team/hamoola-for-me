using System.Security.Claims;
using Hamoola.BuildingBlocks.Contracts.Drafts;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.DriverManagement.Application.DTOs;
using Hamoola.DriverManagement.Application.Interfaces;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.DriverManagement.APIs.Endpoints;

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
            [FromForm] string? documentType,
            [FromForm] int? expectedEditVersion,
            IFormFile? file,
            IDriverLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (ValidateDocumentUpload(file, expectedEditVersion) is { } validationError)
            {
                return validationError;
            }

            var userId = GetUserId(user);
            await using var stream = file!.OpenReadStream();
            var result = await service.UploadLicenseDocumentAsync(
                userId,
                documentType ?? string.Empty,
                file.FileName,
                file.ContentType,
                stream,
                expectedEditVersion!.Value,
                cancellationToken);

            return ToActionResult(result, "Driver license document uploaded.");
        })
        .DisableAntiforgery()
        .WithMetadata(new RequestSizeLimitAttribute(15 * 1024 * 1024));

        group.MapPut("/documents/{documentId:guid}", async (
            Guid documentId,
            ClaimsPrincipal user,
            [FromForm] int? expectedEditVersion,
            IFormFile? file,
            IDriverLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (ValidateDocumentUpload(file, expectedEditVersion) is { } validationError)
            {
                return validationError;
            }

            var userId = GetUserId(user);
            await using var stream = file!.OpenReadStream();
            var result = await service.ReplaceLicenseDocumentAsync(
                userId,
                documentId,
                file.FileName,
                file.ContentType,
                stream,
                expectedEditVersion!.Value,
                cancellationToken);

            return ToActionResult(result, "Driver license document replaced.");
        })
        .DisableAntiforgery()
        .WithMetadata(new RequestSizeLimitAttribute(15 * 1024 * 1024));

        group.MapDelete("/documents/{documentId:guid}", async (
            Guid documentId,
            [FromQuery] int? expectedEditVersion,
            ClaimsPrincipal user,
            IDriverLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!expectedEditVersion.HasValue || expectedEditVersion.Value <= 0)
            {
                return Results.BadRequest(ApiResponse<object>.Fail(
                    "expectedEditVersion is required and must be greater than zero.",
                    new[] { "EXPECTED_EDIT_VERSION_REQUIRED" }));
            }

            var userId = GetUserId(user);
            var result = await service.DeleteLicenseDocumentAsync(
                userId,
                documentId,
                expectedEditVersion.Value,
                cancellationToken);

            return ToActionResult(result, "Driver license document deleted.");
        });

        group.MapGet("/documents/{documentId:guid}/stream", async (
            Guid documentId,
            [FromQuery] bool? download,
            ClaimsPrincipal user,
            HttpContext httpContext,
            IDriverLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            var userId = GetUserId(user);
            if (userId == Guid.Empty)
            {
                return Results.Unauthorized();
            }

            var result = await service.GetLicenseDocumentStreamAsync(userId, documentId, user, cancellationToken);
            if (!result.Succeeded)
            {
                return result.ErrorCode switch
                {
                    "FORBIDDEN" => Results.StatusCode(StatusCodes.Status403Forbidden),
                    "NOT_FOUND" => Results.NotFound(ApiResponse<object>.Fail(result.ErrorMessage ?? "Document not found.")),
                    "FILE_MISSING" => Results.NotFound(ApiResponse<object>.Fail(result.ErrorMessage ?? "Physical file missing.")),
                    _ => Results.BadRequest(ApiResponse<object>.Fail(result.ErrorMessage ?? "Error streaming document."))
                };
            }

            httpContext.Response.Headers.CacheControl = "private, no-store";
            string? fileDownloadName = download == true ? result.FileName : null;
            return Results.Stream(
                result.ContentStream!,
                result.MimeType ?? "application/octet-stream",
                fileDownloadName,
                enableRangeProcessing: true);
        });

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
            IUserProfileIdentityReader profileIdentityReader,
            IDriverOperationalEligibilityService eligibilityService,
            CancellationToken cancellationToken) =>
        {
            var userId = GetUserId(user);
            var identityResult = await profileIdentityReader.GetByUserIdAsync(userId, cancellationToken);
            if (!identityResult.IsFound)
            {
                return Results.NotFound(ApiResponse<object>.Fail("Driver profile not found."));
            }

            var result = await eligibilityService.EvaluateEligibilityAsync(identityResult.UserProfileId, cancellationToken);
            return Results.Ok(ApiResponse<DriverOperationalEligibilityResult>.Ok(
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

    private static IResult? ValidateDocumentUpload(IFormFile? file, int? expectedEditVersion)
    {
        if (file is null || file.Length == 0)
        {
            return Results.BadRequest(ApiResponse<object>.Fail("A non-empty file is required."));
        }

        if (file.Length > 15 * 1024 * 1024)
        {
            return Results.StatusCode(StatusCodes.Status413PayloadTooLarge);
        }

        if (!expectedEditVersion.HasValue || expectedEditVersion.Value <= 0)
        {
            return Results.BadRequest(ApiResponse<object>.Fail(
                "expectedEditVersion is required and must be greater than zero.",
                new[] { "EXPECTED_EDIT_VERSION_REQUIRED" }));
        }

        return null;
    }

    private static IResult ToActionResult<T>(DraftOperationResult<T> result, string successMessage)
    {
        if (result.Succeeded)
        {
            return Results.Json(ApiResponse<T>.Ok(result.Value!, successMessage), statusCode: result.StatusCode);
        }

        var errors = result.ErrorCode is not null ? new[] { result.ErrorCode } : null;
        return Results.Json(
            ApiResponse<object>.Fail(result.ErrorMessage ?? "Operation failed.", errors),
            statusCode: result.StatusCode);
    }
}
