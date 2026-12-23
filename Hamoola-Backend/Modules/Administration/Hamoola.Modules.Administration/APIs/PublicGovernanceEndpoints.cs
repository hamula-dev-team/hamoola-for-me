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

internal static class PublicGovernanceEndpoints
{
    public static IEndpointRouteBuilder MapPublicGovernanceEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/public/catalogs/governance")
            .WithTags("Public Catalogs - Governance");

        group.MapGet("/sync", async (
            PublicGovernanceSyncService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetSyncAsync(ct), http, loc, shared))
            .WithName("GetPublicGovernanceSync")
            .WithSummary("Returns active publishing policies and public operational limits for ShipperWeb and PartnerWeb.")
            .Produces<ApiResponse<PublicGovernanceSyncDto>>(StatusCodes.Status200OK);

        return endpoints;
    }
}
