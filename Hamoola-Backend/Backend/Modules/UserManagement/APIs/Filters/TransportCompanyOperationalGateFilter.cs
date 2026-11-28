using System.Security.Claims;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Microsoft.AspNetCore.Http;

namespace Hamoola.UserManagement.APIs.Filters;

/// <summary>
/// Strict Gate 3 endpoint filter enforcing TransportCompany operational eligibility
/// (active account, verified identity, approved foundation, and at least one approved
/// temporally valid activity license in Asia/Aden today) before allowing transport operations.
/// Returns 403 Forbidden with code OPERATIONAL_ELIGIBILITY_INACTIVE when ineligible.
/// </summary>
public sealed class TransportCompanyOperationalGateFilter(
    ITransportCompanyOperationalGate operationalGate,
    string? requiredActivityKind = null) : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var principal = context.HttpContext.User;
        var rawUserId = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        if (!Guid.TryParse(rawUserId, out var userId) || userId == Guid.Empty)
        {
            return Results.Unauthorized();
        }

        var gateResult = await operationalGate.EvaluateOperationalGateAsync(
            userId,
            requiredActivityKind,
            context.HttpContext.RequestAborted);

        if (!gateResult.IsEligible)
        {
            var code = gateResult.ErrorCode ?? "OPERATIONAL_ELIGIBILITY_INACTIVE";
            return Results.Json(
                ApiResponse<object>.Fail(
                    gateResult.ErrorMessage ?? "Transport company is not operationally eligible for transport operations.",
                    [code]),
                statusCode: gateResult.StatusCode == 0 ? StatusCodes.Status403Forbidden : gateResult.StatusCode);
        }

        return await next(context);
    }
}

