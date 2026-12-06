using System.Security.Claims;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.MerchantManagement.Application.Features.Commercial;
using Hamoola.BuildingBlocks.Contracts.Drafts;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.MerchantManagement.APIs.Endpoints;

public static class CommercialMerchantDraftEndpoints
{
    public static IEndpointRouteBuilder MapCommercialMerchantDraftEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/user-management/merchants/me/draft/commercial")
            .RequireAuthorization()
            .WithTags("User Management — Commercial Merchant Drafts");

        group.MapGet("", async (
            ClaimsPrincipal user,
            ICommercialMerchantDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.GetMyCommercialDraftAsync(userId, cancellationToken);
            return ToActionResult(result, "Commercial merchant draft retrieved.");
        });

        group.MapPut("/individual", async (
            ClaimsPrincipal user,
            [FromBody] UpdateIndividualMerchantDraftRequest request,
            ICommercialMerchantDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.SaveIndividualMerchantDraftAsync(userId, request, cancellationToken);
            return ToActionResult(result, "Individual merchant draft saved.");
        });

        group.MapPut("/company", async (
            ClaimsPrincipal user,
            [FromBody] UpdateCompanyMerchantDraftRequest request,
            ICommercialMerchantDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.SaveCompanyMerchantDraftAsync(userId, request, cancellationToken);
            return ToActionResult(result, "Company merchant draft saved.");
        });

        group.MapPost("/documents", async (
            ClaimsPrincipal user,
            [FromForm] string documentType,
            [FromForm] int? expectedEditVersion,
            IFormFile file,
            ICommercialMerchantDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.UploadCommercialDocumentAsync(
                userId, documentType, expectedEditVersion, file, cancellationToken);
            return ToActionResult(result, "Commercial document uploaded.");
        }).DisableAntiforgery();

        group.MapDelete("/documents/{documentId:guid}", async (
            Guid documentId,
            [FromQuery] int? expectedEditVersion,
            ClaimsPrincipal user,
            ICommercialMerchantDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            if (!expectedEditVersion.HasValue || expectedEditVersion.Value <= 0)
            {
                return Results.BadRequest(ApiResponse<object>.Fail(
                    "expectedEditVersion is required and must be greater than zero.",
                    ["EXPECTED_EDIT_VERSION_REQUIRED"]));
            }
            var result = await service.DeleteCommercialDocumentAsync(
                userId, documentId, expectedEditVersion.Value, cancellationToken);
            return ToActionResult(result, "Commercial document deleted.");
        });

        group.MapGet("/readiness", async (
            ClaimsPrincipal user,
            ICommercialMerchantDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.GetCommercialReadinessAsync(userId, cancellationToken);
            return ToActionResult(result, "Commercial draft readiness evaluated.");
        });

        group.MapPost("/submit", async (
            ClaimsPrincipal user,
            [FromBody] SubmitDraftRequest request,
            ICommercialMerchantDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.SubmitCommercialDraftAsync(userId, request, cancellationToken);
            return ToActionResult(result, "Commercial verification draft submitted.");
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
