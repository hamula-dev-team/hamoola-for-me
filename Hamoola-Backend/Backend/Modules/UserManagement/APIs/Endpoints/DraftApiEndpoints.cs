using System.Security.Claims;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Application.Interfaces;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.UserManagement.APIs.Endpoints;

public static class DraftApiEndpoints
{
    private const long MaximumUploadLength = 16 * 1024 * 1024; // 16 MiB

    public static IEndpointRouteBuilder MapDraftApiEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var draftGroup = endpoints.MapGroup("/api/user-management/profiles/me/draft")
            .RequireAuthorization()
            .WithTags("User Management — Draft Lifecycle");

        // 1. GET /api/user-management/profiles/me/draft (SC-02)
        draftGroup.MapGet("", async (
                ClaimsPrincipal principal,
                IUserProfileDraftService draftService,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Results.Unauthorized();
                var result = await draftService.GetMyDraftAsync(userId, cancellationToken);
                return ToHttpResult(result);
            })
            .WithName("GetMyDraft")
            .WithSummary("Retrieve the persistent profile draft for the authenticated user");

        // 2. PUT /api/user-management/profiles/me/draft/identity (SC-03)
        draftGroup.MapPut("/identity", async (
                [FromBody] UpdatePersonalIdentityRequest request,
                ClaimsPrincipal principal,
                IUserProfileDraftService draftService,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Results.Unauthorized();
                var result = await draftService.UpdatePersonalIdentityAsync(userId, request, cancellationToken);
                return ToHttpResult(result);
            })
            .WithName("UpdatePersonalIdentity")
            .WithSummary("Update structured 12-field personal identity draft payload with optimistic concurrency control");

        // 3. PUT /api/user-management/profiles/me/draft/specialized (SC-04)
        draftGroup.MapPut("/specialized", async (
                [FromBody] UpdateSpecializedDataRequest request,
                ClaimsPrincipal principal,
                IUserProfileDraftService draftService,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Results.Unauthorized();
                var result = await draftService.UpdateSpecializedDataAsync(userId, request, cancellationToken);
                return ToHttpResult(result);
            })
            .WithName("UpdateSpecializedData")
            .WithSummary("Update specialized draft data with AccountType validation");

        // 4. POST /api/user-management/profiles/me/draft/resume (SC-06)
        draftGroup.MapPost("/resume", async (
                [FromBody] ResumeDraftRequest? request,
                ClaimsPrincipal principal,
                IUserProfileDraftService draftService,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Results.Unauthorized();
                var result = await draftService.ResumeDraftAsync(userId, request ?? new ResumeDraftRequest(), cancellationToken);
                return ToHttpResult(result);
            })
            .WithName("ResumeDraft")
            .WithSummary("Resume a frozen draft to active Draft status");

        // 5. GET /api/user-management/profiles/me/draft/readiness (SC-08)
        draftGroup.MapGet("/readiness", async (
                ClaimsPrincipal principal,
                IUserProfileDraftService draftService,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Results.Unauthorized();
                var result = await draftService.ValidateReadinessAsync(userId, cancellationToken);
                return ToHttpResult(result);
            })
            .WithName("ValidateDraftReadiness")
            .WithSummary("Perform pre-flight verification readiness validation without state modification");

        // 6. POST /api/user-management/profiles/me/draft/submit (SC-09)
        draftGroup.MapPost("/submit", async (
                [FromBody] SubmitDraftRequest request,
                ClaimsPrincipal principal,
                IUserProfileDraftService draftService,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Results.Unauthorized();
                var result = await draftService.SubmitDraftAsync(userId, request, cancellationToken);
                return ToHttpResult(result);
            })
            .WithName("SubmitDraft")
            .WithSummary("Submit draft for verification review and capture immutable snapshot");

        // 7. POST /api/user-management/profiles/me/draft/documents (SC-05)
        draftGroup.MapPost("/documents", async (
                [FromForm] DraftDocumentUploadFormRequest form,
                ClaimsPrincipal principal,
                IUserProfileDraftService draftService,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Results.Unauthorized();
                if (ValidateFormFile(form?.File) is { } validationError) return validationError;

                var file = form!.File!;
                await using var stream = file.OpenReadStream();
                var result = await draftService.UploadDraftDocumentAsync(
                    userId,
                    form.DocumentType ?? string.Empty,
                    file.FileName,
                    file.ContentType,
                    stream,
                    form.ExpectedEditVersion,
                    cancellationToken);

                return ToHttpResult(result);
            })
            .DisableAntiforgery()
            .WithMetadata(new RequestSizeLimitAttribute(MaximumUploadLength))
            .WithName("UploadDraftDocument")
            .WithSummary("Upload a new active document into the user draft");

        // 8. PUT /api/user-management/profiles/me/draft/documents/{documentId:guid} (SC-05, SC-10, OD-SC10-01)
        draftGroup.MapPut("/documents/{documentId:guid}", async (
                Guid documentId,
                [FromForm] DraftDocumentReplaceFormRequest form,
                ClaimsPrincipal principal,
                IUserProfileDraftService draftService,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Results.Unauthorized();
                if (ValidateFormFile(form?.File) is { } validationError) return validationError;

                var file = form!.File!;
                await using var stream = file.OpenReadStream();
                var result = await draftService.ReplaceDraftDocumentAsync(
                    userId,
                    documentId,
                    file.FileName,
                    file.ContentType,
                    stream,
                    form.ExpectedEditVersion,
                    cancellationToken);

                return ToHttpResult(result);
            })
            .DisableAntiforgery()
            .WithMetadata(new RequestSizeLimitAttribute(MaximumUploadLength))
            .WithName("ReplaceDraftDocument")
            .WithSummary("Replace an active draft document with a new record while preserving historical snapshot references");

        // 9. DELETE /api/user-management/profiles/me/draft/documents/{documentId:guid} (SC-05, SC-10)
        draftGroup.MapDelete("/documents/{documentId:guid}", async (
                Guid documentId,
                [FromQuery] int expectedEditVersion,
                ClaimsPrincipal principal,
                IUserProfileDraftService draftService,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Results.Unauthorized();
                var result = await draftService.DeleteDraftDocumentAsync(userId, documentId, expectedEditVersion, cancellationToken);
                return ToHttpResult(result);
            })
            .WithName("DeleteDraftDocument")
            .WithSummary("Delete or unlink a document from the draft protected by Reference Guard");

        // 10. GET /api/user-management/profiles/me/draft/documents/{documentId:guid}/stream (SC-05)
        draftGroup.MapGet("/documents/{documentId:guid}/stream", async (
                Guid documentId,
                ClaimsPrincipal principal,
                HttpContext httpContext,
                IUserProfileDraftService draftService,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId)) return Results.Unauthorized();
                var result = await draftService.GetDraftDocumentStreamAsync(userId, documentId, principal, cancellationToken);
                if (!result.Succeeded)
                {
                    return result.ErrorCode switch
                    {
                        "FORBIDDEN" => Results.StatusCode(StatusCodes.Status403Forbidden),
                        "NOT_FOUND" => Results.NotFound(ApiResponse<object>.Fail(result.ErrorMessage ?? "Document not found.")),
                        _ => Results.BadRequest(ApiResponse<object>.Fail(result.ErrorMessage ?? "Error streaming document."))
                    };
                }

                httpContext.Response.Headers.CacheControl = "private, no-store";
                return Results.Stream(result.ContentStream!, result.MimeType, result.FileName);
            })
            .WithName("StreamDraftDocument")
            .WithSummary("Stream active draft document content for authorized owner or reviewer");

        // 11. GET /api/user-management/snapshots/{snapshotId:guid}/documents/{snapshotDocumentId:guid}/stream (OD-SC10-02)
        var snapshotGroup = endpoints.MapGroup("/api/user-management/snapshots")
            .RequireAuthorization()
            .WithTags("User Management — Admin Historical Snapshots");

        snapshotGroup.MapGet("/{snapshotId:guid}/documents/{snapshotDocumentId:guid}/stream", async (
                Guid snapshotId,
                Guid snapshotDocumentId,
                [FromQuery] bool? download,
                ClaimsPrincipal principal,
                HttpContext httpContext,
                IUserProfileDraftService draftService,
                CancellationToken cancellationToken) =>
            {
                var result = await draftService.GetHistoricalSnapshotDocumentStreamAsync(
                    snapshotId, snapshotDocumentId, principal, cancellationToken);

                if (!result.Succeeded)
                {
                    return result.ErrorCode switch
                    {
                        "FORBIDDEN" => Results.StatusCode(StatusCodes.Status403Forbidden),
                        "NOT_FOUND" => Results.NotFound(ApiResponse<object>.Fail(result.ErrorMessage ?? "Snapshot document not found.")),
                        "FILE_MISSING" => Results.StatusCode(StatusCodes.Status404NotFound),
                        _ => Results.BadRequest(ApiResponse<object>.Fail(result.ErrorMessage ?? "Error reading historical document."))
                    };
                }

                httpContext.Response.Headers.CacheControl = "private, no-store";
                string? fileDownloadName = download == true ? result.FileName : null;
                return Results.Stream(result.ContentStream!, result.MimeType, fileDownloadName);
            })
            .WithName("StreamHistoricalSnapshotDocument")
            .WithSummary("Stream historical verification snapshot document for Admin and Reviewers");

        return endpoints;
    }

    private static IResult ToHttpResult<T>(DraftOperationResult<T> op)
    {
        if (op.Succeeded)
        {
            return op.StatusCode switch
            {
                201 => Results.Created(string.Empty, ApiResponse<T>.Ok(op.Value!, "Created successfully.")),
                _ => Results.Ok(ApiResponse<T>.Ok(op.Value!, "Operation succeeded."))
            };
        }

        var errors = op.ErrorCode is not null ? new[] { op.ErrorCode } : null;

        return op.StatusCode switch
        {
            400 => Results.BadRequest(ApiResponse<object>.Fail(op.ErrorMessage ?? "Bad Request", errors)),
            403 => Results.StatusCode(StatusCodes.Status403Forbidden),
            404 => Results.NotFound(ApiResponse<object>.Fail(op.ErrorMessage ?? "Resource Not Found", errors)),
            409 => Results.Conflict(ApiResponse<object>.Fail(op.ErrorMessage ?? "Concurrency or State Conflict", errors)),
            _ => Results.StatusCode(StatusCodes.Status500InternalServerError)
        };
    }

    private static IResult? ValidateFormFile(IFormFile? file)
    {
        if (file is null || file.Length == 0)
        {
            return Results.BadRequest(ApiResponse<object>.Fail("File cannot be empty."));
        }

        if (file.Length > 15 * 1024 * 1024)
        {
            return Results.StatusCode(StatusCodes.Status413PayloadTooLarge);
        }

        return null;
    }

    private static bool TryGetUserId(ClaimsPrincipal principal, out Guid userId)
    {
        var raw = principal.FindFirst("sub")?.Value
            ?? principal.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return Guid.TryParse(raw, out userId);
    }
}

public sealed class DraftDocumentUploadFormRequest
{
    public IFormFile? File { get; set; }
    public string? DocumentType { get; set; }
    public int ExpectedEditVersion { get; set; }
}

public sealed class DraftDocumentReplaceFormRequest
{
    public IFormFile? File { get; set; }
    public int ExpectedEditVersion { get; set; }
}
