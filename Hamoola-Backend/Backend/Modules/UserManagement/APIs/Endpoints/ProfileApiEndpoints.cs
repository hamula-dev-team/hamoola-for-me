using System.Security.Claims;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.UserManagement.APIs.Endpoints;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.UserManagement.APIs;

public static class ProfileApiEndpoints
{
    private const long MaximumUploadRequestLength = 16 * 1024 * 1024;

    public static IEndpointRouteBuilder MapProfileApiEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapDocumentStorageApiEndpoints();

        var profiles = endpoints.MapGroup("/api/user-management/profiles/me")
            .RequireAuthorization()
            .WithTags("User Management — Profiles");

        profiles.MapGet("", async (
                ClaimsPrincipal principal,
                UserProfileApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Unauthorized(localizer);
                var result = await service.GetMyProfileAsync(userId, cancellationToken);
                return result.Succeeded
                    ? Results.Ok(ApiResponse<UserProfileView>.Ok(result.Value!, localizer["Profile_Retrieved"].Value))
                    : ToFailure(result, localizer);
            })
            .WithName("GetMyProfile")
            .WithSummary("Get the authenticated user's base and specialized profile data");

        profiles.MapPut("", async (
                UpdateMyProfileRequest request,
                ClaimsPrincipal principal,
                UserProfileApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Unauthorized(localizer);
                var result = await service.UpdateMyProfileAsync(userId, request, cancellationToken);
                return result.Succeeded
                    ? Results.Ok(ApiResponse<UserProfileView>.Ok(result.Value!, localizer["Profile_Updated"].Value))
                    : ToFailure(result, localizer);
            })
            .WithName("UpdateMyProfile")
            .WithSummary("Replace the editable profile draft owned by the authenticated user");

        profiles.MapPost("/documents/{documentType}", async (
                ProfileDocumentType documentType,
                IFormFile file,
                ClaimsPrincipal principal,
                UserProfileApplicationService service,
                IPhysicalDocumentStorageService physicalStorage,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Unauthorized(localizer);
                if (file is null || file.Length == 0)
                {
                    return Failure(StatusCodes.Status400BadRequest, "Profile_InvalidRequest", localizer);
                }

                if (file.Length > 15 * 1024 * 1024)
                {
                    return Failure(StatusCodes.Status413PayloadTooLarge, "Profile_FileTooLarge", localizer);
                }

                await using var stream = file.OpenReadStream();
                using var buffer = new MemoryStream((int)file.Length);
                await stream.CopyToAsync(buffer, cancellationToken);
                if (buffer.Length > 15 * 1024 * 1024)
                {
                    return Failure(StatusCodes.Status413PayloadTooLarge, "Profile_FileTooLarge", localizer);
                }

                // Persist physical file via PhysicalDocumentStorageService
                buffer.Position = 0;
                var physicalResult = await physicalStorage.UploadDocumentAsync(
                    userId,
                    documentType.ToString(),
                    file.FileName,
                    file.ContentType,
                    buffer,
                    cancellationToken);
                if (!physicalResult.Succeeded && string.Equals(physicalResult.ErrorCode, "DRAFT_APPROVED", StringComparison.Ordinal))
                {
                    return Results.Json(
                        new ProfileApiError("DRAFT_APPROVED", physicalResult.ErrorMessage ?? "Approved profile or draft cannot be modified.", ["DRAFT_APPROVED"]),
                        statusCode: StatusCodes.Status409Conflict);
                }

                buffer.Position = 0;
                var result = await service.UploadDocumentAsync(
                    userId, documentType, file.FileName, buffer.ToArray(), cancellationToken);
                return result.Succeeded
                    ? Results.Ok(ApiResponse<ProfileDocumentUploadResponse>.Ok(
                        result.Value!, localizer["Profile_DocumentUploaded"].Value))
                    : ToFailure(result, localizer);
            })
            .DisableAntiforgery()
            .WithMetadata(new RequestSizeLimitAttribute(MaximumUploadRequestLength))
            .WithName("UploadMyProfileDocument")
            .WithSummary("Upload a private JPEG/PNG image (10 MiB max) or a commercial registry PDF (15 MiB max)");

        profiles.MapGet("/documents/{documentId:guid}/content", async (
                Guid documentId,
                ClaimsPrincipal principal,
                HttpContext context,
                UserProfileApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Unauthorized(localizer);
                var result = await service.GetOwnedDocumentAsync(userId, documentId, cancellationToken);
                if (!result.Succeeded) return ToFailure(result, localizer);
                context.Response.Headers.CacheControl = "private, no-store";
                return Results.File(result.Value!.Content, result.Value.ContentType);
            })
            .WithName("GetMyProfileDocument")
            .WithSummary("Read a private document owned by the authenticated user");

        profiles.MapDelete("/documents/{documentId:guid}", async (
                Guid documentId,
                ClaimsPrincipal principal,
                UserProfileApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Unauthorized(localizer);
                var result = await service.DeleteDocumentAsync(userId, documentId, cancellationToken);
                return result.Succeeded
                    ? Results.NoContent()
                    : ToFailure(result, localizer);
            })
            .WithName("DeleteMyProfileDocument")
            .WithSummary("Delete an owned draft document before it is submitted");

        var verifications = endpoints.MapGroup("/api/user-management/verifications")
            .RequireAuthorization()
            .WithTags("User Management — Verification");

        verifications.MapGet("/requirements", async (
                ClaimsPrincipal principal,
                ProfileVerificationApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Unauthorized(localizer);
                var result = await service.GetRequirementsAsync(userId, cancellationToken);
                return result.Succeeded
                    ? Results.Ok(ApiResponse<ProfileRequirementsResponse>.Ok(
                        result.Value!, localizer["Verification_RequirementsRetrieved"].Value))
                    : ToFailure(result, localizer);
            })
            .WithName("GetMyVerificationRequirements")
            .WithSummary("Get profile-type-specific fields and private document requirements");

        verifications.MapPost("", async (
                ClaimsPrincipal principal,
                ProfileVerificationApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Unauthorized(localizer);
                var result = await service.SubmitAsync(userId, cancellationToken);
                return result.Succeeded
                    ? Results.Accepted(
                        $"/api/user-management/verifications/{result.Value!.VerificationId}",
                        ApiResponse<SubmitVerificationResponse>.Ok(
                            result.Value, localizer["Verification_Submitted"].Value))
                    : ToFailure(result, localizer);
            })
            .WithName("SubmitMyVerification")
            .WithSummary("Submit a complete profile and immutable document snapshot for Hamoola review");

        verifications.MapGet("/me", async (
                ClaimsPrincipal principal,
                ProfileVerificationApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Unauthorized(localizer);
                var result = await service.GetMyStatusAsync(userId, cancellationToken);
                return result.Succeeded
                    ? Results.Ok(ApiResponse<ProfileVerificationStatusView>.Ok(
                        result.Value!, localizer["Verification_StatusRetrieved"].Value))
                    : ToFailure(result, localizer);
            })
            .WithName("GetMyVerificationStatus")
            .WithSummary("Get the authenticated user's verification state without internal reviewer notes");

        verifications.MapGet("/{verificationId:guid}", async (
                Guid verificationId,
                ClaimsPrincipal principal,
                ProfileVerificationApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Unauthorized(localizer);
                var result = await service.GetMyVerificationAsync(userId, verificationId, cancellationToken);
                return result.Succeeded
                    ? Results.Ok(ApiResponse<ProfileVerificationStatusView>.Ok(
                        result.Value!, localizer["Verification_StatusRetrieved"].Value))
                    : ToFailure(result, localizer);
            })
            .WithName("GetMyVerificationById")
            .WithSummary("Get a verification status only when it belongs to the authenticated user");

        var reviewer = endpoints.MapGroup("/api/user-management/verifications")
            .RequireAuthorization("VerificationReviewer")
            .WithTags("User Management — Verification Review (Deprecated)")
            .WithDescription("[DEPRECATED per AD-014: Review endpoints belong to Hamoola.Administration under /api/administration/verification-cases]");

        reviewer.MapGet("/review-queue", async (
                int? page,
                int? pageSize,
                ProfileVerificationApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                var result = await service.GetReviewQueueAsync(page ?? 1, pageSize ?? 20, cancellationToken);
                return result.Succeeded
                    ? Results.Ok(ApiResponse<VerificationReviewQueueResponse>.Ok(
                        result.Value!, localizer["Verification_ReviewQueueRetrieved"].Value))
                    : ToFailure(result, localizer);
            })
            .WithName("GetVerificationReviewQueue")
            .WithSummary("List only submitted verification cases for assigned reviewers");

        reviewer.MapGet("/{verificationId:guid}/review", async (
                Guid verificationId,
                ProfileVerificationApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                var result = await service.GetReviewDetailsAsync(verificationId, cancellationToken);
                return result.Succeeded
                    ? Results.Ok(ApiResponse<VerificationReviewDetails>.Ok(
                        result.Value!, localizer["Verification_ReviewDetailsRetrieved"].Value))
                    : ToFailure(result, localizer);
            })
            .WithName("GetVerificationReviewDetails")
            .WithSummary("Read submitted documents and the audit history for an eligible review case");

        reviewer.MapGet("/review/documents/{documentId:guid}/content", async (
                Guid documentId,
                HttpContext context,
                ProfileVerificationApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                var result = await service.GetReviewDocumentAsync(documentId, cancellationToken);
                if (!result.Succeeded) return ToFailure(result, localizer);
                context.Response.Headers.CacheControl = "private, no-store";
                return Results.File(result.Value!.Content, result.Value.ContentType);
            })
            .WithName("GetVerificationReviewDocument")
            .WithSummary("Read a document only when it belongs to an eligible review case");

        reviewer.MapPost("/{verificationId:guid}/approve", async (
                Guid verificationId,
                ClaimsPrincipal principal,
                ProfileVerificationApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var reviewerUserId)) return Unauthorized(localizer);
                var result = await service.ApproveAsync(reviewerUserId, verificationId, cancellationToken);
                return result.Succeeded
                    ? Results.Ok(ApiResponse<VerificationReviewActionResponse>.Ok(
                        result.Value!, localizer["Verification_Approved"].Value))
                    : ToFailure(result, localizer);
            })
            .WithName("ApproveVerification")
            .WithSummary("Approve a submitted case and record the reviewer and UTC time");

        reviewer.MapPost("/{verificationId:guid}/reject", async (
                Guid verificationId,
                ReviewDecisionRequest request,
                ClaimsPrincipal principal,
                ProfileVerificationApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var reviewerUserId)) return Unauthorized(localizer);
                var result = await service.RejectAsync(
                    reviewerUserId, verificationId, request.InternalReason, cancellationToken);
                return result.Succeeded
                    ? Results.Ok(ApiResponse<VerificationReviewActionResponse>.Ok(
                        result.Value!, localizer["Verification_Rejected"].Value))
                    : ToFailure(result, localizer);
            })
            .WithName("RejectVerification")
            .WithSummary("Reject a submitted case and retain any reviewer-only reason in audit history");

        reviewer.MapPost("/{verificationId:guid}/reopen", async (
                Guid verificationId,
                ReopenVerificationRequest request,
                ClaimsPrincipal principal,
                ProfileVerificationApplicationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var reviewerUserId)) return Unauthorized(localizer);
                var result = await service.ReopenAsync(
                    reviewerUserId, verificationId, request.InternalReason, cancellationToken);
                return result.Succeeded
                    ? Results.Ok(ApiResponse<VerificationReviewActionResponse>.Ok(
                        result.Value!, localizer["Verification_Reopened"].Value))
                    : ToFailure(result, localizer);
            })
            .WithName("ReopenVerification")
            .WithSummary("Reopen a rejected case with a mandatory internal reason and preserve prior decisions");

        return endpoints;
    }

    private static IResult ToFailure<T>(ProfileOperationResult<T> result, IStringLocalizer<SharedResource> localizer)
    {
        var (statusCode, key) = result.Failure switch
        {
            ProfileOperationFailure.ProfileNotFound => (StatusCodes.Status404NotFound, "Profile_NotFound"),
            ProfileOperationFailure.ProfileInconsistent => (StatusCodes.Status503ServiceUnavailable, "Profile_OperationFailed"),
            ProfileOperationFailure.InvalidRequest => (StatusCodes.Status400BadRequest, "Profile_InvalidRequest"),
            ProfileOperationFailure.UnsupportedCapability => (StatusCodes.Status422UnprocessableEntity, "Profile_UnsupportedCapability"),
            ProfileOperationFailure.VerificationLocked => (StatusCodes.Status409Conflict, "Verification_ProfileLocked"),
            ProfileOperationFailure.DocumentNotFound => (StatusCodes.Status404NotFound, "Profile_DocumentNotFound"),
            ProfileOperationFailure.InvalidDocumentType => (StatusCodes.Status400BadRequest, "Profile_InvalidDocumentType"),
            ProfileOperationFailure.InvalidImage => (StatusCodes.Status415UnsupportedMediaType, "Profile_InvalidImage"),
            ProfileOperationFailure.FileTooLarge => (StatusCodes.Status413PayloadTooLarge, "Profile_FileTooLarge"),
            ProfileOperationFailure.RequirementsNotSupported => (StatusCodes.Status422UnprocessableEntity, "Verification_NotSupported"),
            ProfileOperationFailure.ProfileIncomplete => (StatusCodes.Status422UnprocessableEntity, "Verification_ProfileIncomplete"),
            ProfileOperationFailure.VerificationNotFound => (StatusCodes.Status404NotFound, "Verification_NotFound"),
            ProfileOperationFailure.VerificationNotSubmitted => (StatusCodes.Status409Conflict, "Verification_NotSubmitted"),
            ProfileOperationFailure.VerificationAlreadyClosed => (StatusCodes.Status409Conflict, "Verification_AlreadyClosed"),
            ProfileOperationFailure.DraftApproved => (StatusCodes.Status409Conflict, "Verification_AlreadyClosed"),
            ProfileOperationFailure.ReopenReasonRequired => (StatusCodes.Status400BadRequest, "Verification_ReopenReasonRequired"),
            _ => (StatusCodes.Status503ServiceUnavailable, "Profile_OperationFailed")
        };

        if (result.Failure == ProfileOperationFailure.DraftApproved)
        {
            return Results.Json(
                new ProfileApiError("DRAFT_APPROVED", localizer[key].Value, ["DRAFT_APPROVED"]),
                statusCode: statusCode);
        }

        return Results.Json(
            new ProfileApiError(result.Failure.ToString(), localizer[key].Value, result.MissingFields),
            statusCode: statusCode);
    }

    private static IResult Failure(int statusCode, string key, IStringLocalizer<SharedResource> localizer) =>
        Results.Json(new ProfileApiError(key, localizer[key].Value), statusCode: statusCode);

    private static IResult Unauthorized(IStringLocalizer<SharedResource> localizer) =>
        Failure(StatusCodes.Status401Unauthorized, "Auth_SessionInvalid", localizer);

    private static bool TryGetUserId(ClaimsPrincipal principal, out Guid userId) =>
        Guid.TryParse(principal.FindFirstValue("sub"), out userId);
}

public sealed record ProfileApiError(string Code, string Message, IReadOnlyList<string>? Errors = null);
