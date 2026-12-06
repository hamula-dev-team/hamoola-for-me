using System.Security.Claims;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.BuildingBlocks.Contracts.Drafts;
using Hamoola.TransportPartnerManagement.Application.Features.TransportOffices;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportPartnerManagement.Domain.Enums;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.TransportPartnerManagement.APIs.Endpoints;

public static class TransportOfficeLicenseEndpoints
{
    public static IEndpointRouteBuilder MapTransportOfficeLicenseEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/user-management/transport-offices/me/draft/licenses/{activityKind}")
            .RequireAuthorization()
            .WithTags("User Management — TransportOffice License Drafts");

        group.MapGet("", async (
            ClaimsPrincipal user,
            TransportOfficeActivityKind activityKind,
            ITransportOfficeLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.GetLicenseDraftAsync(userId, activityKind, cancellationToken);
            return ToActionResult(result, "Transport office license draft retrieved.");
        });

        group.MapPut("", async (
            ClaimsPrincipal user,
            TransportOfficeActivityKind activityKind,
            [FromBody] UpdateTransportOfficeLicenseRequest request,
            ITransportOfficeLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.SaveLicenseDraftAsync(userId, activityKind, request, cancellationToken);
            return ToActionResult(result, "Transport office license draft saved.");
        });

        group.MapPost("/documents", async (
            ClaimsPrincipal user,
            TransportOfficeActivityKind activityKind,
            [FromForm] string documentType,
            [FromForm] int? expectedEditVersion,
            IFormFile file,
            ITransportOfficeLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.UploadLicenseDocumentAsync(userId, activityKind, documentType, expectedEditVersion, file, cancellationToken);
            return ToActionResult(result, "License document uploaded.");
        }).DisableAntiforgery();

        group.MapPut("/documents/{documentId:guid}", async (
            ClaimsPrincipal user,
            TransportOfficeActivityKind activityKind,
            [FromRoute] Guid documentId,
            [FromForm] int? expectedEditVersion,
            IFormFile file,
            ITransportOfficeLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.ReplaceLicenseDocumentAsync(userId, activityKind, documentId, expectedEditVersion, file, cancellationToken);
            return ToActionResult(result, "License document replaced.");
        }).DisableAntiforgery();

        group.MapGet("/readiness", async (
            ClaimsPrincipal user,
            TransportOfficeActivityKind activityKind,
            ITransportOfficeLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.GetLicenseReadinessAsync(userId, activityKind, cancellationToken);
            return ToActionResult(result, "Transport office license readiness evaluated.");
        });

        group.MapPost("/submit", async (
            ClaimsPrincipal user,
            TransportOfficeActivityKind activityKind,
            [FromBody] SubmitDraftRequest request,
            ITransportOfficeLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.SubmitLicenseDraftAsync(userId, activityKind, request, cancellationToken);
            return ToActionResult(result, "Transport office license draft submitted.");
        });

        group.MapPost("/new-cycle", async (
            ClaimsPrincipal user,
            TransportOfficeActivityKind activityKind,
            ITransportOfficeLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.StartNewLicenseCycleAsync(userId, activityKind, cancellationToken);
            return ToActionResult(result, "New transport office license cycle started.");
        });

        app.MapGet("/api/user-management/transport-offices/me/operational-eligibility", async (
            ClaimsPrincipal user,
            ITransportOfficeOperationalEligibilityService eligibilityService,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await eligibilityService.EvaluateMyEligibilityAsync(userId, cancellationToken);
            return ToActionResult(result, "Transport office operational eligibility evaluated.");
        })
        .RequireAuthorization()
        .WithTags("User Management — TransportOffice Operational Eligibility");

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

