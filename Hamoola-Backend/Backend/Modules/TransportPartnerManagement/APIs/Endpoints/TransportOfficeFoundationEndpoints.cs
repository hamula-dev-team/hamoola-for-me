using System.Security.Claims;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.BuildingBlocks.Contracts.Drafts;
using Hamoola.TransportPartnerManagement.Application.Features.TransportOffices;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.TransportPartnerManagement.APIs.Endpoints;

public static class TransportOfficeFoundationEndpoints
{
    public static IEndpointRouteBuilder MapTransportOfficeFoundationEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/user-management/transport-offices/me/draft/foundation")
            .RequireAuthorization()
            .WithTags("User Management — TransportOffice Foundation Drafts");

        group.MapGet("", async (
            ClaimsPrincipal user,
            ITransportOfficeFoundationDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.GetMyFoundationDraftAsync(userId, cancellationToken);
            return ToActionResult(result, "Transport office foundation draft retrieved.");
        });

        group.MapPut("", async (
            ClaimsPrincipal user,
            [FromBody] UpdateTransportOfficeFoundationRequest request,
            ITransportOfficeFoundationDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.SaveFoundationDraftAsync(userId, request, cancellationToken);
            return ToActionResult(result, "Transport office foundation draft saved.");
        });

        group.MapPost("/documents", async (
            ClaimsPrincipal user,
            [FromForm] string documentType,
            [FromForm] int? expectedEditVersion,
            IFormFile file,
            ITransportOfficeFoundationDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.UploadFoundationDocumentAsync(userId, documentType, expectedEditVersion, file, cancellationToken);
            return ToActionResult(result, "Foundation document uploaded.");
        }).DisableAntiforgery();

        group.MapPut("/documents/{documentId:guid}", async (
            ClaimsPrincipal user,
            [FromRoute] Guid documentId,
            [FromForm] int? expectedEditVersion,
            IFormFile file,
            ITransportOfficeFoundationDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.ReplaceFoundationDocumentAsync(userId, documentId, expectedEditVersion, file, cancellationToken);
            return ToActionResult(result, "Foundation document replaced.");
        }).DisableAntiforgery();

        group.MapDelete("/documents/{documentId:guid}", async (
            ClaimsPrincipal user,
            [FromRoute] Guid documentId,
            [FromQuery] int expectedEditVersion,
            ITransportOfficeFoundationDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.DeleteFoundationDocumentAsync(userId, documentId, expectedEditVersion, cancellationToken);
            return ToActionResult(result, "Foundation document deleted.");
        });

        group.MapGet("/readiness", async (
            ClaimsPrincipal user,
            ITransportOfficeFoundationDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.GetFoundationReadinessAsync(userId, cancellationToken);
            return ToActionResult(result, "Transport office foundation readiness evaluated.");
        });

        group.MapPost("/submit", async (
            ClaimsPrincipal user,
            [FromBody] SubmitDraftRequest request,
            ITransportOfficeFoundationDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.SubmitFoundationDraftAsync(userId, request, cancellationToken);
            return ToActionResult(result, "Transport office foundation draft submitted.");
        });

        group.MapPost("/new-cycle", async (
            ClaimsPrincipal user,
            ITransportOfficeFoundationDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.StartNewFoundationCycleAsync(userId, cancellationToken);
            return ToActionResult(result, "New transport office foundation cycle started.");
        });

        return app;
    }

    private static bool TryGetUserId(ClaimsPrincipal principal, out Guid userId)
    {
        var raw = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(raw, out userId);
    }

    private static IResult ToActionResult<T>(DraftOperationResult<T> result, string successMessage)
    {
        if (result.Succeeded)
        {
            return Results.Json(ApiResponse<T>.Ok(result.Value!, successMessage), statusCode: result.StatusCode);
        }

        return Results.Json(
            ApiResponse<object>.Fail(result.ErrorMessage ?? "Operation failed.",
                result.ErrorCode is null ? null : [result.ErrorCode]),
            statusCode: result.StatusCode);
    }
}

