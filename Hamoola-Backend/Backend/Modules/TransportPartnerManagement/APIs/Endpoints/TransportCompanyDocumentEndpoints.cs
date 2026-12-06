using System.Security.Claims;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.BuildingBlocks.Contracts.Drafts;
using Hamoola.TransportPartnerManagement.Application.Features.TransportCompanies;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.TransportPartnerManagement.APIs.Endpoints;

public static class TransportCompanyDocumentEndpoints
{
    public static IEndpointRouteBuilder MapTransportCompanyDocumentEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/user-management/transport-companies/documents")
            .RequireAuthorization()
            .WithTags("User Management — TransportCompany Documents");

        group.MapPost("/upload", async (
            ClaimsPrincipal user,
            IFormFile file,
            ITransportCompanyDocumentService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();

            if (file is null || file.Length == 0)
            {
                return Results.BadRequest(ApiResponse<object>.Fail("File is required.", ["FILE_REQUIRED"]));
            }

            await using var stream = file.OpenReadStream();
            var result = await service.UploadDocumentAsync(
                userId,
                stream,
                file.FileName,
                file.ContentType,
                file.Length,
                cancellationToken);

            if (!result.Succeeded)
            {
                return Results.Json(
                    ApiResponse<object>.Fail(result.ErrorMessage ?? "Upload failed", result.ErrorCode is null ? null : [result.ErrorCode]),
                    statusCode: result.StatusCode);
            }

            var doc = result.Value!;
            var responseData = new
            {
                doc.Id,
                doc.OriginalFileName,
                doc.ContentType,
                doc.FileSizeBytes,
                doc.Sha256Checksum,
                doc.CreatedAtUtc,
                DownloadUrl = $"/api/user-management/transport-companies/documents/{doc.Id}/download"
            };

            return Results.Json(
                ApiResponse<object>.Ok(responseData, "Document uploaded successfully."),
                statusCode: StatusCodes.Status201Created);
        }).DisableAntiforgery();

        group.MapGet("/{documentId:guid}/download", async (
            ClaimsPrincipal user,
            HttpContext httpContext,
            [FromRoute] Guid documentId,
            ITransportCompanyDocumentService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();

            var (isAdmin, roleName) = ResolveAdminAuthority(user);
            var ipAddress = httpContext.Connection.RemoteIpAddress?.ToString() ?? "internal";

            var result = await service.GeneratePresignedDownloadUrlAsync(
                documentId,
                userId,
                isAdmin,
                roleName,
                ipAddress,
                cancellationToken);

            if (!result.Succeeded)
            {
                return Results.Json(
                    ApiResponse<object>.Fail(result.ErrorMessage ?? "Document access denied.", result.ErrorCode is null ? null : [result.ErrorCode]),
                    statusCode: result.StatusCode);
            }

            return Results.Json(ApiResponse<string>.Ok(result.Value!, "Download URL generated."));
        });

        // Authenticated, user-bound, time-limited HMAC-signed presigned content download endpoint
        // Protected by group .RequireAuthorization(), OnTokenValidated, and UseIdentitySuspendedAccountEnforcement()
        group.MapGet("/{documentId:guid}/content", async (
            ClaimsPrincipal user,
            HttpContext httpContext,
            [FromRoute] Guid documentId,
            [FromQuery] long expires,
            [FromQuery] Guid uid,
            [FromQuery] string sig,
            ITransportCompanyDocumentService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var authenticatedUserId)) return Results.Unauthorized();

            var (isAdmin, roleName) = ResolveAdminAuthority(user);
            var ipAddress = httpContext.Connection.RemoteIpAddress?.ToString() ?? "internal";

            var result = await service.OpenPresignedDocumentStreamAsync(
                documentId,
                expires,
                uid,
                authenticatedUserId,
                isAdmin,
                roleName,
                ipAddress,
                sig,
                cancellationToken);

            if (!result.Succeeded)
            {
                return Results.Json(
                    ApiResponse<object>.Fail(result.ErrorMessage ?? "Presigned download failed.", result.ErrorCode is null ? null : [result.ErrorCode]),
                    statusCode: result.StatusCode);
            }

            httpContext.Response.Headers.CacheControl = "private, no-store";
            var streamResult = result.Value!;
            return Results.Stream(
                streamResult.Stream,
                streamResult.ContentType,
                streamResult.FileName,
                enableRangeProcessing: true);
        });

        return app;
    }

    private static bool TryGetUserId(ClaimsPrincipal principal, out Guid userId)
    {
        var raw = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(raw, out userId);
    }

    private static (bool IsAdmin, string? PrimaryRole) ResolveAdminAuthority(ClaimsPrincipal principal)
    {
        var roles = new[] { "SuperAdmin", "Admin", "VerificationReviewer" };
        foreach (var role in roles)
        {
            if (principal.IsInRole(role) || principal.HasClaim("role", role))
            {
                return (true, role);
            }
        }

        return (false, principal.FindFirstValue(ClaimTypes.Role) ?? principal.FindFirstValue("role"));
    }
}
