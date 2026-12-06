using Hamoola.MerchantManagement.APIs.Endpoints;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Hamoola.MerchantManagement;

/// <summary>
/// نقطة الدخول والتسجيل المعمارية لموديول إدارة التجار (MerchantManagement Module).
/// </summary>
public static class ModuleRegistration
{
    public static IServiceCollection RegisterMerchantManagementModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        return services;
    }

    public static IEndpointRouteBuilder MapMerchantManagementModuleEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapCommercialActivityEndpoints();
        app.MapCompanyLegalFormEndpoints();
        app.MapCommercialMerchantDraftEndpoints();
        return app;
    }
}
