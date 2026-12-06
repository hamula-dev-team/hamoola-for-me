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

public sealed record RegisterTransportCompanyApiRequest(string CompanyNameAr, string? CompanyNameEn);

public static class TransportCompanyRegistrationEndpoints
{
    public static IEndpointRouteBuilder MapTransportCompanyRegistrationEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/user-management/transport-companies")
            .RequireAuthorization()
            .WithTags("User Management — TransportCompany Registration");

        group.MapPost("/register", async (
            ClaimsPrincipal user,
            [FromBody] RegisterTransportCompanyApiRequest request,
            ITransportCompanyRegistrationService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.RegisterTransportCompanyAsync(userId, request.CompanyNameAr, request.CompanyNameEn, cancellationToken);
            return ToActionResult(result, "Transport company registered successfully.");
        });

        group.MapPost("/activities", async (
            ClaimsPrincipal user,
            [FromBody] SelectTransportCompanyActivitiesRequest request,
            ITransportCompanyRegistrationService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.SelectActivitiesAsync(userId, request.ActivityKinds, cancellationToken);
            return ToActionResult(result, "Transport company activities updated successfully.");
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

