using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportResources.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Hamoola.TransportResources;

/// <summary>
/// نقطة الدخول والتسجيل المعمارية لموديول موارد النقل (TransportResources Module).
/// </summary>
public static class ModuleRegistration
{
    public static IServiceCollection RegisterTransportResourcesModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        // Temporary placeholder until VehicleDraft is implemented in TransportResources
        services.AddScoped<IDriverVehicleVerificationStatusReader, DriverVehicleVerificationStatusReader>();
        return services;
    }

    public static IEndpointRouteBuilder MapTransportResourcesModuleEndpoints(this IEndpointRouteBuilder app)
    {
        // TODO: تسجيل مسارات الـ Endpoints الخاصة بموارد النقل عند إنشائها
        return app;
    }
}

