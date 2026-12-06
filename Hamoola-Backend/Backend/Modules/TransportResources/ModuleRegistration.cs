using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.TransportResources.APIs.Endpoints;
using Hamoola.TransportResources.Application.Interfaces;
using Hamoola.TransportResources.Application.Options;
using Hamoola.TransportResources.Infrastructure;
using Hamoola.TransportResources.Infrastructure.Coordinators;
using Hamoola.TransportResources.Infrastructure.Services;
using Hamoola.TransportResources.Infrastructure.Storage;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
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
        services.Configure<VehicleValidationOptions>(configuration.GetSection(VehicleValidationOptions.SectionName));

        var connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? "Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=postgres_dev_password;";

        services.AddDbContext<TransportResourcesDbContext>(options =>
        {
            options.UseNpgsql(connectionString, b => b.MigrationsHistoryTable("__EFMigrationsHistory", "transport_resources"));
        });

        services.AddScoped<IVehicleDraftService, VehicleDraftService>();
        services.AddScoped<IVehicleReferenceGuard, VehicleReferenceGuard>();
        services.AddScoped<IVehicleSnapshotReader, VehicleSnapshotReader>();
        services.AddScoped<IProtectedStoragePathProvider, TransportResourcesProtectedStoragePathProvider>();
        services.AddScoped<IDriverVehicleVerificationStatusReader, DriverVehicleVerificationStatusReader>();
        services.AddScoped<IVehiclePromotionCoordinator, VehiclePromotionCoordinator>();
        services.AddScoped<IVehicleActionRequiredCoordinator, VehicleActionRequiredCoordinator>();
        services.AddScoped<IVehicleCombinationCompatibilityCoordinator, VehicleCombinationCompatibilityCoordinator>();
        return services;
    }

    public static IEndpointRouteBuilder MapTransportResourcesModuleEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapVehicleDraftEndpoints();
        return app;
    }
}
