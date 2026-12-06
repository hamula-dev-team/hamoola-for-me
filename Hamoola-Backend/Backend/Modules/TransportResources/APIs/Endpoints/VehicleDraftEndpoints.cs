using System.Security.Claims;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.TransportResources.Application.DTOs;
using Hamoola.TransportResources.Application.Interfaces;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.TransportResources.APIs.Endpoints;

public static class VehicleDraftEndpoints
{
    public static IEndpointRouteBuilder MapVehicleDraftEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/transport-resources/drivers/me")
            .RequireAuthorization()
            .WithTags("Driver Vehicles & Drafts");

        group.MapGet("/vehicles", async (
            ClaimsPrincipal user,
            IUserProfileIdentityReader identityReader,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var (identity, errorResult) = await ResolveDriverIdentityAsync(user, identityReader, cancellationToken);
            if (errorResult is not null) return errorResult;

            var result = await service.GetDriverVehiclesAsync(identity!.UserProfileId, cancellationToken);
            return ToActionResult(result, "Driver vehicles retrieved.");
        });

        group.MapGet("/vehicle-drafts", async (
            ClaimsPrincipal user,
            IUserProfileIdentityReader identityReader,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var (identity, errorResult) = await ResolveDriverIdentityAsync(user, identityReader, cancellationToken);
            if (errorResult is not null) return errorResult;

            var result = await service.GetDriverDraftsAsync(identity!.UserProfileId, cancellationToken);
            return ToActionResult(result, "Driver vehicle drafts retrieved.");
        });

        group.MapPost("/vehicle-drafts", async (
            ClaimsPrincipal user,
            [FromBody] CreateVehicleDraftRequest request,
            IUserProfileIdentityReader identityReader,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var (identity, errorResult) = await ResolveDriverIdentityAsync(user, identityReader, cancellationToken);
            if (errorResult is not null) return errorResult;

            var result = await service.CreateDraftAsync(identity!.UserId, identity.UserProfileId, request, cancellationToken);
            return ToActionResult(result, "Vehicle draft created.");
        });

        group.MapPut("/vehicle-drafts/{draftId:guid}", async (
            ClaimsPrincipal user,
            [FromRoute] Guid draftId,
            [FromBody] UpdateVehicleDraftRequest request,
            IUserProfileIdentityReader identityReader,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var (identity, errorResult) = await ResolveDriverIdentityAsync(user, identityReader, cancellationToken);
            if (errorResult is not null) return errorResult;

            var result = await service.SaveDraftAsync(identity!.UserProfileId, draftId, request, cancellationToken);
            return ToActionResult(result, "Vehicle draft saved.");
        });

        group.MapGet("/vehicle-drafts/{draftId:guid}/readiness", async (
            ClaimsPrincipal user,
            [FromRoute] Guid draftId,
            IUserProfileIdentityReader identityReader,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var (identity, errorResult) = await ResolveDriverIdentityAsync(user, identityReader, cancellationToken);
            if (errorResult is not null) return errorResult;

            var result = await service.GetReadinessAsync(identity!.UserProfileId, draftId, cancellationToken);
            return ToActionResult(result, "Vehicle draft readiness evaluated.");
        });

        group.MapPost("/vehicle-drafts/{draftId:guid}/documents", async (
            ClaimsPrincipal user,
            [FromRoute] Guid draftId,
            [FromForm] string? documentType,
            [FromForm] int? expectedEditVersion,
            IFormFile? file,
            IUserProfileIdentityReader identityReader,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var (identity, errorResult) = await ResolveDriverIdentityAsync(user, identityReader, cancellationToken);
            if (errorResult is not null) return errorResult;

            if (ValidateDocumentUpload(file, expectedEditVersion) is { } validationError)
            {
                return validationError;
            }

            await using var stream = file!.OpenReadStream();
            var result = await service.UploadDocumentAsync(
                identity!.UserProfileId,
                draftId,
                documentType ?? string.Empty,
                file.FileName,
                file.ContentType,
                stream,
                expectedEditVersion!.Value,
                cancellationToken);
            return ToActionResult(result, "Vehicle document uploaded.");
        })
        .DisableAntiforgery()
        .WithMetadata(new RequestSizeLimitAttribute(15 * 1024 * 1024));

        group.MapPut("/vehicle-drafts/{draftId:guid}/documents/{documentId:guid}", async (
            ClaimsPrincipal user,
            [FromRoute] Guid draftId,
            [FromRoute] Guid documentId,
            [FromForm] int? expectedEditVersion,
            IFormFile? file,
            IUserProfileIdentityReader identityReader,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var (identity, errorResult) = await ResolveDriverIdentityAsync(user, identityReader, cancellationToken);
            if (errorResult is not null) return errorResult;

            if (ValidateDocumentUpload(file, expectedEditVersion) is { } validationError)
            {
                return validationError;
            }

            await using var stream = file!.OpenReadStream();
            var result = await service.ReplaceDocumentAsync(
                identity!.UserProfileId,
                draftId,
                documentId,
                file.FileName,
                file.ContentType,
                stream,
                expectedEditVersion!.Value,
                cancellationToken);
            return ToActionResult(result, "Vehicle document replaced.");
        })
        .DisableAntiforgery()
        .WithMetadata(new RequestSizeLimitAttribute(15 * 1024 * 1024));

        group.MapDelete("/vehicle-drafts/{draftId:guid}/documents/{documentId:guid}", async (
            ClaimsPrincipal user,
            [FromRoute] Guid draftId,
            [FromRoute] Guid documentId,
            [FromQuery] int? expectedEditVersion,
            IUserProfileIdentityReader identityReader,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var (identity, errorResult) = await ResolveDriverIdentityAsync(user, identityReader, cancellationToken);
            if (errorResult is not null) return errorResult;

            if (!expectedEditVersion.HasValue || expectedEditVersion.Value <= 0)
            {
                return Results.BadRequest(ApiResponse<object>.Fail(
                    "expectedEditVersion is required and must be greater than zero.",
                    new[] { "EXPECTED_EDIT_VERSION_REQUIRED" }));
            }

            var result = await service.DeleteDocumentAsync(
                identity!.UserProfileId,
                draftId,
                documentId,
                expectedEditVersion.Value,
                cancellationToken);
            return ToActionResult(result, "Vehicle document deleted.");
        });

        group.MapGet("/vehicle-drafts/{draftId:guid}/documents/{documentId:guid}/stream", async (
            ClaimsPrincipal user,
            HttpContext httpContext,
            [FromRoute] Guid draftId,
            [FromRoute] Guid documentId,
            [FromQuery] bool? download,
            IUserProfileIdentityReader identityReader,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (GetUserId(user) == Guid.Empty)
            {
                return Results.Unauthorized();
            }

            var isReviewerOrAdmin = user.IsInRole("Admin")
                || user.IsInRole("VerificationReviewer")
                || user.HasClaim("role", "Admin")
                || user.HasClaim("role", "VerificationReviewer");

            Guid? callerProfileId = null;
            if (!isReviewerOrAdmin)
            {
                var (identity, errorResult) = await ResolveDriverIdentityAsync(user, identityReader, cancellationToken);
                if (errorResult is not null) return errorResult;
                callerProfileId = identity!.UserProfileId;
            }

            var result = await service.GetDocumentStreamAsync(
                callerProfileId,
                draftId,
                documentId,
                user,
                cancellationToken);

            if (!result.Succeeded)
            {
                return result.ErrorCode switch
                {
                    "FORBIDDEN" => Results.StatusCode(StatusCodes.Status403Forbidden),
                    "NOT_FOUND" => Results.NotFound(ApiResponse<object>.Fail(result.ErrorMessage ?? "Vehicle document not found.")),
                    "FILE_MISSING" => Results.NotFound(ApiResponse<object>.Fail(result.ErrorMessage ?? "Physical file missing.")),
                    _ => Results.BadRequest(ApiResponse<object>.Fail(result.ErrorMessage ?? "Error streaming vehicle document."))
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

        group.MapPost("/vehicle-drafts/{draftId:guid}/submit", async (
            ClaimsPrincipal user,
            [FromRoute] Guid draftId,
            [FromBody] SubmitVehicleDraftRequest request,
            IUserProfileIdentityReader identityReader,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var (identity, errorResult) = await ResolveDriverIdentityAsync(user, identityReader, cancellationToken);
            if (errorResult is not null) return errorResult;

            var effectiveRequest = string.IsNullOrWhiteSpace(request.OwnerFullName) && !string.IsNullOrWhiteSpace(identity!.FullName)
                ? request with { OwnerFullName = identity.FullName }
                : request;

            var result = await service.SubmitDraftAsync(identity!.UserProfileId, draftId, effectiveRequest, cancellationToken);
            return ToActionResult(result, "Vehicle draft submitted for review.");
        });

        return app;
    }

    private static async Task<(UserProfileIdentityResult? Identity, IResult? ErrorResult)> ResolveDriverIdentityAsync(
        ClaimsPrincipal user,
        IUserProfileIdentityReader identityReader,
        CancellationToken cancellationToken)
    {
        var userId = GetUserId(user);
        if (userId == Guid.Empty)
        {
            return (null, Results.Unauthorized());
        }

        var identity = await identityReader.GetByUserIdAsync(userId, cancellationToken);
        if (!identity.IsFound)
        {
            return (null, Results.Json(
                ApiResponse<object>.Fail("User profile not found."),
                statusCode: StatusCodes.Status404NotFound));
        }

        if (!string.Equals(identity.AccountType, "Driver", StringComparison.Ordinal))
        {
            return (null, Results.Json(
                ApiResponse<object>.Fail("Vehicle drafts are restricted to Driver accounts."),
                statusCode: StatusCodes.Status403Forbidden));
        }

        return (identity, null);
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

    private static IResult ToActionResult<T>(VehicleOperationResult<T> result, string successMessage)
    {
        if (result.Succeeded)
        {
            return Results.Json(ApiResponse<T>.Ok(result.Value!, successMessage), statusCode: result.StatusCode);
        }

        var errors = result.ErrorCode is not null ? new[] { result.ErrorCode } : null;
        return Results.Json(ApiResponse<object>.Fail(result.ErrorMessage ?? "Operation failed.", errors), statusCode: result.StatusCode);
    }
}

