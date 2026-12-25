using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Administration.Application.Features.Governance;
using Hamoola.Modules.Administration.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.APIs;

internal static class GovernancePoliciesEndpoints
{
    public static RouteGroupBuilder MapGovernancePoliciesEndpoints(this RouteGroupBuilder adminGroup)
    {
        var group = adminGroup.MapGroup("/governance/policies")
            .WithTags("Administration - Governance Policies");

        group.MapGet("/version", async (
            GovernancePoliciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetVersionAsync(ct), http, loc, shared))
            .WithName("GetGovernancePoliciesVersion")
            .WithSummary("Gets combined governance policy catalog version (SuperAdmin Only).")
            .Produces<ApiResponse<PolicyVersionsDto>>(StatusCodes.Status200OK);

        group.MapGet("/actors", async (
            GovernancePoliciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListActorsAsync(ct), http, loc, shared))
            .WithName("ListActorOperationPolicies")
            .WithSummary("Lists role operation and commission policies (SuperAdmin Only).")
            .Produces<ApiResponse<IReadOnlyList<ActorOperationPolicyDto>>>(StatusCodes.Status200OK);

        group.MapPut("/actors/{roleCode}", async (
            string roleCode,
            UpdateActorPolicyRequest request,
            GovernancePoliciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateActorAsync(roleCode, request, ct), http, loc, shared))
            .WithName("UpdateActorOperationPolicy")
            .WithSummary("Updates role commission and operational capabilities with audit logging (SuperAdmin Only).")
            .Produces<ApiResponse<ActorOperationPolicyDto>>(StatusCodes.Status200OK);

        foreach (var tab in new[] { "audience", "distribution", "pricing" })
        {
            var capturedTab = tab;
            group.MapGet($"/{capturedTab}", async (
                GovernancePoliciesService svc,
                HttpContext http,
                IStringLocalizer<AdministrationResource> loc,
                IStringLocalizer<SharedResource> shared,
                CancellationToken ct) =>
                EndpointResultMapper.ToOk(await svc.ListMatrixAsync(capturedTab, ct), http, loc, shared))
                .WithName($"ListGovernance_{capturedTab}")
                .WithSummary($"Lists {capturedTab} publishing policy matrix (SuperAdmin Only).")
                .Produces<ApiResponse<IReadOnlyList<PublishingPolicyMatrixDto>>>(StatusCodes.Status200OK);

            group.MapPut($"/{capturedTab}/{{code}}", async (
                string code,
                UpdateMatrixPolicyRequest request,
                GovernancePoliciesService svc,
                HttpContext http,
                IStringLocalizer<AdministrationResource> loc,
                IStringLocalizer<SharedResource> shared,
                CancellationToken ct) =>
                EndpointResultMapper.ToOk(await svc.UpdateMatrixAsync(capturedTab, code, request, ct), http, loc, shared))
                .WithName($"UpdateGovernance_{capturedTab}")
                .WithSummary($"Updates a {capturedTab} policy option with system-lock protection (SuperAdmin Only).")
                .Produces<ApiResponse<PublishingPolicyMatrixDto>>(StatusCodes.Status200OK);

            group.MapPatch($"/{capturedTab}/reorder", async (
                ReorderPolicyMatrixRequest request,
                GovernancePoliciesService svc,
                HttpContext http,
                IStringLocalizer<AdministrationResource> loc,
                IStringLocalizer<SharedResource> shared,
                CancellationToken ct) =>
                EndpointResultMapper.ToOk(await svc.ReorderMatrixAsync(capturedTab, request, ct), http, loc, shared))
                .WithName($"ReorderGovernance_{capturedTab}")
                .WithSummary($"Reorders {capturedTab} policy options (SuperAdmin Only).")
                .Produces<ApiResponse<IReadOnlyList<PublishingPolicyMatrixDto>>>(StatusCodes.Status200OK);
        }

        group.MapPatch("/{tab}/{code}/toggle-active", async (
            string tab,
            string code,
            [FromBody] TogglePolicyActiveRequest? request,
            GovernancePoliciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.ToggleActiveAsync(tab, code, request ?? new TogglePolicyActiveRequest(), ct),
                http,
                loc,
                shared))
            .WithName("ToggleGovernancePolicyActive")
            .WithSummary("Toggles active flag on a publishing or actor policy (SuperAdmin Only).")
            .Produces<ApiResponse<object>>(StatusCodes.Status200OK);

        group.MapGet("/audit-log", async (
            string? scope,
            GovernancePoliciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAuditLogAsync(scope, ct), http, loc, shared))
            .WithName("ListGovernancePoliciesAuditLog")
            .WithSummary("Lists audit trail entries for marketplace policies and commission rate changes.")
            .Produces<ApiResponse<IReadOnlyList<PolicyAuditLogDto>>>(StatusCodes.Status200OK);

        // Finance-scoped read-only commission mirror (Single Source of Truth with ActorOperationPolicies).
        var financeCommissions = adminGroup.MapGroup("/finance/commissions")
            .WithTags("Admin Finance - Commissions");

        financeCommissions.MapGet("", async (
            GovernancePoliciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListActorsForFinanceAsync(ct), http, loc, shared))
            .WithName("AdminFinanceListCommissions")
            .WithSummary("Lists Hamoola marketplace commission rates per actor role (FinanceAdmin read-only, SuperAdmin edit).")
            .Produces<ApiResponse<IReadOnlyList<ActorOperationPolicyDto>>>(StatusCodes.Status200OK);

        financeCommissions.MapGet("/audit-log", async (
            GovernancePoliciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAuditLogAsync("commissions", ct), http, loc, shared))
            .WithName("AdminFinanceListCommissionAuditLog")
            .WithSummary("Lists audit trail entries for Hamoola marketplace commission rate changes.")
            .Produces<ApiResponse<IReadOnlyList<PolicyAuditLogDto>>>(StatusCodes.Status200OK);

        financeCommissions.MapPut("/{roleCode}", async (
            string roleCode,
            UpdateActorFinanceSettingsRequest request,
            GovernancePoliciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateActorFinanceAsync(roleCode, request, ct), http, loc, shared))
            .WithName("AdminFinanceUpdateCommission")
            .WithSummary("Updates commission rates and wallet top-up/payout permissions for an actor role (SuperAdmin Only).")
            .Produces<ApiResponse<ActorOperationPolicyDto>>(StatusCodes.Status200OK);

        return adminGroup;
    }
}
