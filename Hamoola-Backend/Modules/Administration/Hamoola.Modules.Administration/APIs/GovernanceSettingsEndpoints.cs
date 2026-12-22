using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Administration.Application.Features.Governance;
using Hamoola.Modules.Administration.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.APIs;

internal static class GovernanceSettingsEndpoints
{
    public static RouteGroupBuilder MapGovernanceSettingsEndpoints(this RouteGroupBuilder adminGroup)
    {
        var group = adminGroup.MapGroup("/governance/settings")
            .WithTags("Administration - System Settings");

        group.MapGet("/current", async (
            SystemSettingsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetCurrentAsync(ct), http, loc, shared))
            .WithName("GetCurrentSystemSettings")
            .WithSummary("Gets the active versioned SystemSettings snapshot (SuperAdmin Only).")
            .Produces<ApiResponse<SystemSettingsSnapshotDto>>(StatusCodes.Status200OK);

        group.MapGet("/audit-log", async (
            SystemSettingsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAuditLogAsync(ct), http, loc, shared))
            .WithName("ListSystemSettingsAuditLog")
            .WithSummary("Lists immutable SystemSettings version change audit log entries (SuperAdmin Only).")
            .Produces<ApiResponse<IReadOnlyList<SystemSettingsAuditLogDto>>>(StatusCodes.Status200OK);

        group.MapPost("/versions", async (
            PublishSystemSettingsRequest request,
            SystemSettingsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.PublishNewVersionAsync(request, ct),
                _ => "/api/v1/admin/governance/settings/current",
                http,
                loc,
                shared))
            .WithName("PublishSystemSettingsVersion")
            .WithSummary("Atomically publishes a new SystemSettings snapshot version and records append-only audit diff (SuperAdmin Only).")
            .Produces<ApiResponse<SystemSettingsSnapshotDto>>(StatusCodes.Status201Created);

        return adminGroup;
    }
}
