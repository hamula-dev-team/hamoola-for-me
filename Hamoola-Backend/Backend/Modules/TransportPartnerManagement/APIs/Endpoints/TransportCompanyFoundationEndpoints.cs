using System.Security.Claims;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.BuildingBlocks.Contracts.Drafts;
using Hamoola.TransportPartnerManagement.Application.Features.TransportCompanies;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.TransportPartnerManagement.APIs.Endpoints;

public static class TransportCompanyFoundationEndpoints
{
    public static IEndpointRouteBuilder MapTransportCompanyFoundationEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/user-management/transport-companies/me/draft/foundation")
            .RequireAuthorization()
            .WithTags("User Management — TransportCompany Foundation Drafts");

        group.MapGet("", async (
            ClaimsPrincipal user,
            ITransportCompanyFoundationDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.GetMyFoundationDraftAsync(userId, cancellationToken);
            return ToActionResult(result, "Transport company foundation draft retrieved.");
        });

        group.MapPut("", async (
            ClaimsPrincipal user,
            [FromBody] UpdateTransportCompanyFoundationRequest request,
            ITransportCompanyFoundationDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.SaveFoundationDraftAsync(userId, request, cancellationToken);
            return ToActionResult(result, "Transport company foundation draft saved.");
        });

        group.MapPost("/submit", async (
            ClaimsPrincipal user,
            ITransportCompanyFoundationDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.SubmitFoundationDraftAsync(userId, cancellationToken);
            return ToActionResult(result, "Transport company foundation draft submitted.");
        });

        group.MapPost("/new-cycle", async (
            ClaimsPrincipal user,
            ITransportCompanyFoundationDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.StartNewFoundationCycleAsync(userId, cancellationToken);
            return ToActionResult(result, "New transport company foundation cycle started.");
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

