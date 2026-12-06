using Hamoola.DriverManagement.APIs.Endpoints;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Hamoola.DriverManagement;

/// <summary>
/// نقطة الدخول والتسجيل المعمارية لموديول إدارة السائقين (DriverManagement Module).
/// </summary>
public static class ModuleRegistration
{
    public static IServiceCollection RegisterDriverManagementModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        return services;
    }

    public static IEndpointRouteBuilder MapDriverManagementModuleEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapDriverLicenseDraftEndpoints();
        return app;
    }
}
