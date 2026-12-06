using Hamoola.BuildingBlocks.Responses;
using Hamoola.MerchantManagement.Application.Features.Commercial;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.MerchantManagement.APIs.Endpoints;

public static class CompanyLegalFormEndpoints
{
    public static IEndpointRouteBuilder MapCompanyLegalFormEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/api/user-management/company-legal-forms", async (
                ICompanyLegalFormCatalogService service,
                CancellationToken cancellationToken) =>
            {
                var items = await service.GetActiveLegalFormsAsync(cancellationToken);
                return Results.Ok(ApiResponse<IReadOnlyList<CompanyLegalFormDto>>.Ok(
                    items,
                    "Active company legal forms retrieved."));
            })
            .WithName("GetCompanyLegalForms")
            .WithTags("User Management — Company Legal Forms")
            .WithSummary("Get active configurable company legal forms and their formation document requirements");

        return endpoints;
    }
}

