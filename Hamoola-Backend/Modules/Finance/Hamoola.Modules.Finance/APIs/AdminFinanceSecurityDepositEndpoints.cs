using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Finance.Application.Features.SecurityDeposits;
using Hamoola.Modules.Finance.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Finance.APIs;

/// <summary>Admin endpoints for security deposit policies, per-user overrides, and dispute collateral adjudication.</summary>
internal static class AdminFinanceSecurityDepositEndpoints
{
    public static IEndpointRouteBuilder MapAdminFinanceSecurityDepositEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/admin/finance/security-deposits")
            .WithTags("Admin Finance - Security Deposits");

        group.MapGet("/readiness", async (
            string? currencyCode,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetReadinessStatusAsync(currencyCode ?? "YER", ct), http, loc, shared))
            .WithName("AdminGetSecurityDepositReadiness")
            .Produces<ApiResponse<SecurityDepositReadinessStatusDto>>(StatusCodes.Status200OK);

        group.MapGet("/policies", async (
            bool? includeInactive,
            string? currencyCode,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListPoliciesAsync(includeInactive ?? false, currencyCode, ct), http, loc, shared))
            .WithName("AdminListSecurityDepositPolicies")
            .Produces<ApiResponse<IReadOnlyList<SecurityDepositPolicyDto>>>(StatusCodes.Status200OK);

        group.MapPost("/policies", async (
            PublishSecurityDepositPolicyRequest request,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.PublishPolicyAsync(request, ct),
                p => $"/api/v1/admin/finance/security-deposits/policies/{p.PolicyId}",
                http,
                loc,
                shared))
            .WithName("AdminPublishSecurityDepositPolicy")
            .Produces<ApiResponse<SecurityDepositPolicyDto>>(StatusCodes.Status201Created);

        group.MapGet("/overrides", async (
            bool? includeInactive,
            Guid? ownerAccountId,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListOverridesAsync(includeInactive ?? false, ownerAccountId, ct), http, loc, shared))
            .WithName("AdminListSecurityDepositOverrides")
            .Produces<ApiResponse<IReadOnlyList<SecurityDepositUserOverrideDto>>>(StatusCodes.Status200OK);

        group.MapPost("/overrides", async (
            UpsertSecurityDepositOverrideRequest request,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.UpsertOverrideAsync(request, ct),
                o => $"/api/v1/admin/finance/security-deposits/overrides/{o.OverrideId}",
                http,
                loc,
                shared))
            .WithName("AdminUpsertSecurityDepositOverride")
            .Produces<ApiResponse<SecurityDepositUserOverrideDto>>(StatusCodes.Status201Created);

        group.MapPost("/overrides/{overrideId:guid}/deactivate", async (
            Guid overrideId,
            DeactivateSecurityDepositOverrideRequest request,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.DeactivateOverrideAsync(overrideId, request, ct), http, loc, shared))
            .WithName("AdminDeactivateSecurityDepositOverride")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        group.MapGet("/resolved/{ownerAccountId:guid}", async (
            Guid ownerAccountId,
            string currencyCode,
            string? roleCode,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetResolvedPolicyForAdminAsync(ownerAccountId, currencyCode, roleCode, ct), http, loc, shared))
            .WithName("AdminGetResolvedSecurityDepositPolicy")
            .Produces<ApiResponse<ResolvedSecurityDepositPolicyDto>>(StatusCodes.Status200OK);

        group.MapGet("/cases", async (
            string? status,
            string? currencyCode,
            Guid? violatorOwnerAccountId,
            int? page,
            int? pageSize,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await svc.ListCasesAsync(
                new SecurityDepositCaseListQuery(status, currencyCode, violatorOwnerAccountId, page ?? 1, pageSize ?? 50),
                ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<SecurityDepositCaseDto>>.Ok(
                res.Value.Items,
                meta: res.Value.Meta,
                traceId: EndpointResultMapper.ResolveTraceId(http)));
        })
            .WithName("AdminListSecurityDepositCases")
            .Produces<ApiResponse<IReadOnlyList<SecurityDepositCaseDto>>>(StatusCodes.Status200OK);

        group.MapPost("/cases/lock", async (
            LockSecurityDepositCaseRequest request,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.LockCaseAsync(request, ct),
                c => $"/api/v1/admin/finance/security-deposits/cases/{c.CaseId}",
                http,
                loc,
                shared))
            .WithName("AdminLockSecurityDepositCase")
            .Produces<ApiResponse<SecurityDepositCaseDto>>(StatusCodes.Status201Created);

        group.MapPost("/cases/{caseId:guid}/adjudicate", async (
            Guid caseId,
            AdjudicateSecurityDepositCaseRequest request,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.AdjudicateCaseAsync(caseId, request, ct), http, loc, shared))
            .WithName("AdminAdjudicateSecurityDepositCase")
            .Produces<ApiResponse<SecurityDepositCaseDto>>(StatusCodes.Status200OK);

        group.MapPost("/cases/{caseId:guid}/reject-proposal", async (
            Guid caseId,
            SecurityDepositCaseActionRequest request,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.RejectProposalAsync(caseId, request, ct), http, loc, shared))
            .WithName("AdminRejectSecurityDepositProposal")
            .Produces<ApiResponse<SecurityDepositCaseDto>>(StatusCodes.Status200OK);

        group.MapPost("/cases/{caseId:guid}/cancel", async (
            Guid caseId,
            SecurityDepositCaseActionRequest request,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.CancelCaseAsync(caseId, request, ct), http, loc, shared))
            .WithName("AdminCancelSecurityDepositCase")
            .Produces<ApiResponse<SecurityDepositCaseDto>>(StatusCodes.Status200OK);

        group.MapPost("/cases/{caseId:guid}/resolve-uncovered-review", async (
            Guid caseId,
            ResolveUncoveredClaimReviewRequest request,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ResolveUncoveredClaimReviewAsync(caseId, request, ct), http, loc, shared))
            .WithName("AdminResolveUncoveredClaimReview")
            .Produces<ApiResponse<SecurityDepositCaseDto>>(StatusCodes.Status200OK);

        return endpoints;
    }
}
