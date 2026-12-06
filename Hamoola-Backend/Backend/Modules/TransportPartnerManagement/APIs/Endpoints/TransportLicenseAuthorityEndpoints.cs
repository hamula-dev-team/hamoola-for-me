using System.Security.Claims;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.TransportPartnerManagement.Application.Features.TransportOffices;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportPartnerManagement.Domain.Enums;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.TransportPartnerManagement.APIs.Endpoints;

public static class TransportLicenseAuthorityEndpoints
{
    public static IEndpointRouteBuilder MapTransportLicenseAuthorityEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/user-management/transport-license-authorities", async (
            [FromQuery] string? governorate,
            [FromQuery] TransportOfficeActivityKind? activityKind,
            ITransportLicenseAuthorityService service,
            CancellationToken cancellationToken) =>
        {
            var list = await service.GetActiveAuthoritiesAsync(governorate, activityKind, cancellationToken);
            return Results.Ok(ApiResponse<IReadOnlyList<TransportLicenseAuthorityDto>>.Ok(
                list, "Active transport license issuing authorities retrieved."));
        })
        .AllowAnonymous()
        .WithTags("User Management — Transport License Authorities");

        var adminGroup = app.MapGroup("/api/user-management/admin/transport-license-authorities")
            .RequireAuthorization(policy => policy.RequireRole("Admin", "SuperAdmin"))
            .WithTags("User Management — Admin Transport License Authorities");

        adminGroup.MapGet("", async (
            ITransportLicenseAuthorityService service,
            CancellationToken cancellationToken) =>
        {
            var list = await service.GetAllAuthoritiesForAdminAsync(cancellationToken);
            return Results.Ok(ApiResponse<IReadOnlyList<TransportLicenseAuthorityDto>>.Ok(
                list, "All transport license issuing authorities retrieved."));
        });

        adminGroup.MapPost("", async (
            ClaimsPrincipal user,
            [FromBody] CreateTransportLicenseAuthorityRequest request,
            ITransportLicenseAuthorityService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var adminUserId)) return Results.Unauthorized();
            var result = await service.CreateAuthorityAsync(adminUserId, request, cancellationToken);
            return ToResult(result, "Transport license issuing authority created.");
        });

        adminGroup.MapPut("/{id:guid}", async (
            [FromRoute] Guid id,
            ClaimsPrincipal user,
            [FromBody] UpdateTransportLicenseAuthorityRequest request,
            ITransportLicenseAuthorityService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var adminUserId)) return Results.Unauthorized();
            var result = await service.UpdateAuthorityAsync(id, adminUserId, request, cancellationToken);
            return ToResult(result, "Transport license issuing authority updated.");
        });

        return app;
    }

    private static bool TryGetUserId(ClaimsPrincipal principal, out Guid userId)
    {
        var raw = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(raw, out userId);
    }

    private static IResult ToResult<T>(TransportLicenseAuthorityResult<T> result, string successMessage)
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

