using System.Security.Claims;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.UserManagement.Application.Interfaces;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.UserManagement.APIs.Endpoints;

public static class DocumentStorageApiEndpoints
{
    private const long MaximumUploadRequestLength = 16 * 1024 * 1024; // 16 MiB

    public static IEndpointRouteBuilder MapDocumentStorageApiEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/user-management/documents")
            .RequireAuthorization()
            .WithTags("User Management — Physical Document Storage");

        // 1. Upload Document
        group.MapPost("/upload", async (
                [FromForm] DocumentUploadRequest form,
                ClaimsPrincipal principal,
                IPhysicalDocumentStorageService storageService,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId))
                {
                    return Results.Unauthorized();
                }

                if (form.File is null || form.File.Length == 0)
                {
                    return Results.BadRequest(ApiResponse<object>.Fail("File cannot be empty."));
                }

                if (form.File.Length > 15 * 1024 * 1024)
                {
                    return Results.StatusCode(StatusCodes.Status413PayloadTooLarge);
                }

                var docType = string.IsNullOrWhiteSpace(form.DocumentType) ? "GeneralDocument" : form.DocumentType.Trim();

                await using var stream = form.File.OpenReadStream();
                var result = await storageService.UploadDocumentAsync(
                    userId,
                    docType,
                    form.File.FileName,
                    form.File.ContentType,
                    stream,
                    cancellationToken);

                if (!result.Succeeded)
                {
                    return result.ErrorCode switch
                    {
                        "DRAFT_APPROVED" => Results.Conflict(ApiResponse<object>.Fail(
                            result.ErrorMessage ?? "Approved profile or draft cannot be modified.",
                            new[] { "DRAFT_APPROVED" })),
                        "FILE_TOO_LARGE" => Results.StatusCode(StatusCodes.Status413PayloadTooLarge),
                        "FORBIDDEN" => Results.StatusCode(StatusCodes.Status403Forbidden),
                        "PROFILE_NOT_FOUND" => Results.NotFound(ApiResponse<object>.Fail(result.ErrorMessage ?? "Profile not found.")),
                        _ => Results.BadRequest(ApiResponse<object>.Fail(result.ErrorMessage ?? "Upload validation failed."))
                    };
                }

                return Results.Created(
                    $"/api/user-management/documents/{result.Document!.Id}",
                    ApiResponse<ProfileDocumentDto>.Ok(result.Document, "Document uploaded successfully."));
            })
            .DisableAntiforgery()
            .WithMetadata(new RequestSizeLimitAttribute(MaximumUploadRequestLength))
            .WithName("UploadPhysicalDocument")
            .WithSummary("Upload and validate a private identity document into physical storage");

        // 2. Download / Stream Document Content (Secure & Protected)
        group.MapGet("/{documentId:guid}", async (
                Guid documentId,
                ClaimsPrincipal principal,
                HttpContext context,
                IPhysicalDocumentStorageService storageService,
                CancellationToken cancellationToken) =>
            {
                var result = await storageService.GetDocumentStreamAsync(documentId, principal, cancellationToken);

                if (!result.Succeeded)
                {
                    return result.ErrorCode switch
                    {
                        "FORBIDDEN" => Results.StatusCode(StatusCodes.Status403Forbidden),
                        "DOCUMENT_NOT_FOUND" => Results.NotFound(ApiResponse<object>.Fail("Document not found.")),
                        "FILE_MISSING" => Results.StatusCode(StatusCodes.Status500InternalServerError),
                        _ => Results.BadRequest(ApiResponse<object>.Fail(result.ErrorMessage ?? "Failed to retrieve document."))
                    };
                }

                context.Response.Headers.CacheControl = "private, no-store";
                return Results.Stream(
                    result.ContentStream!,
                    result.MimeType ?? "application/octet-stream",
                    result.FileName,
                    enableRangeProcessing: true);
            })
            .WithName("DownloadPhysicalDocument")
            .WithSummary("Download or stream a private document with strict ownership and reviewer checks");

        // 3. Delete Document
        group.MapDelete("/{documentId:guid}", async (
                Guid documentId,
                ClaimsPrincipal principal,
                IPhysicalDocumentStorageService storageService,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var deleted = await storageService.DeleteDocumentAsync(documentId, principal, cancellationToken);
                    if (!deleted)
                    {
                        return Results.NotFound(ApiResponse<object>.Fail("Document not found or unauthorized to delete."));
                    }

                    return Results.NoContent();
                }
                catch (InvalidOperationException ex)
                {
                    return ex.Message.Contains("DRAFT_APPROVED", StringComparison.Ordinal)
                        ? Results.Conflict(ApiResponse<object>.Fail(ex.Message, new[] { "DRAFT_APPROVED" }))
                        : Results.Conflict(ApiResponse<object>.Fail(ex.Message));
                }
            })
            .WithName("DeletePhysicalDocument")
            .WithSummary("Delete an owned unsubmitted document from physical storage and database");

        // 4. List Authenticated User Documents
        group.MapGet("/me", async (
                ClaimsPrincipal principal,
                IPhysicalDocumentStorageService storageService,
                CancellationToken cancellationToken) =>
            {
                if (!TryGetUserId(principal, out var userId))
                {
                    return Results.Unauthorized();
                }

                var docs = await storageService.GetUserDocumentsAsync(userId, cancellationToken);
                return Results.Ok(ApiResponse<IReadOnlyList<ProfileDocumentDto>>.Ok(docs, "Documents retrieved."));
            })
            .WithName("GetMyUploadedDocuments")
            .WithSummary("List all documents metadata uploaded by the authenticated user");

        return endpoints;
    }

    private static bool TryGetUserId(ClaimsPrincipal principal, out Guid userId)
    {
        var claim = principal.FindFirst("sub") ?? principal.FindFirst(ClaimTypes.NameIdentifier);
        return Guid.TryParse(claim?.Value, out userId);
    }
}

public sealed class DocumentUploadRequest
{
    public IFormFile? File { get; set; }
    public string? DocumentType { get; set; }
}

