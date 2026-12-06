using System.Security.Claims;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.BuildingBlocks.Contracts.Drafts;
using Hamoola.TransportPartnerManagement.Application.Features.TransportCompanies;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportPartnerManagement.Domain.Enums;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.TransportPartnerManagement.APIs.Endpoints;

public static class TransportCompanyLicenseEndpoints
{
    public static IEndpointRouteBuilder MapTransportCompanyLicenseEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/user-management/transport-companies/me/draft/licenses/{activityKind}")
            .RequireAuthorization()
            .WithTags("User Management — TransportCompany License Drafts");

        group.MapGet("", async (
            ClaimsPrincipal user,
            TransportCompanyActivityKind activityKind,
            ITransportCompanyLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.GetLicenseDraftAsync(userId, activityKind, cancellationToken);
            return ToActionResult(result, "Transport company license draft retrieved.");
        });

        group.MapPut("", async (
            ClaimsPrincipal user,
            TransportCompanyActivityKind activityKind,
            [FromBody] UpdateTransportCompanyLicenseRequest request,
            ITransportCompanyLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.SaveLicenseDraftAsync(userId, activityKind, request, cancellationToken);
            return ToActionResult(result, "Transport company license draft saved.");
        });

        group.MapPost("/submit", async (
            ClaimsPrincipal user,
            TransportCompanyActivityKind activityKind,
            ITransportCompanyLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.SubmitLicenseDraftAsync(userId, activityKind, cancellationToken);
            return ToActionResult(result, "Transport company license draft submitted.");
        });

        group.MapPost("/new-cycle", async (
            ClaimsPrincipal user,
            TransportCompanyActivityKind activityKind,
            ITransportCompanyLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.StartNewLicenseCycleAsync(userId, activityKind, cancellationToken);
            return ToActionResult(result, "New transport company license cycle started.");
        });

        group.MapPost("/renew", async (
            ClaimsPrincipal user,
            TransportCompanyActivityKind activityKind,
            ITransportCompanyLicenseDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.StartEarlyRenewalAsync(userId, activityKind, cancellationToken);
            return ToActionResult(result, "Early renewal for transport company license started.");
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

