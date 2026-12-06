using Hamoola.BuildingBlocks.Contracts.Communication;
using Hamoola.Communication.APIs.Endpoints;
using Hamoola.Communication.Application.Interfaces;
using Hamoola.Communication.Infrastructure;
using Hamoola.Communication.Infrastructure.Services;
using Hamoola.Communication.Infrastructure.Stores;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Hamoola.Communication;

/// <summary>
/// نقطة الدخول والتسجيل المعمارية لموديول الإشعارات والتواصل (Notifications & Communication Management Module).
/// </summary>
public static class ModuleRegistration
{
    public static IServiceCollection RegisterCommunicationModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        if (!string.IsNullOrWhiteSpace(connectionString))
        {
            services.AddDbContext<CommunicationDbContext>(options =>
                options.UseNpgsql(connectionString, b => b.MigrationsHistoryTable("__EFMigrationsHistory", "communication")));
            services.AddScoped<INotificationStore, PostgreSqlNotificationStore>();
        }
        else
        {
            services.AddSingleton<INotificationStore, InMemoryNotificationStore>();
        }

        services.AddScoped<NotificationCenterService>();
        services.AddScoped<INotificationCenterService>(sp => sp.GetRequiredService<NotificationCenterService>());
        services.AddScoped<INotificationDispatchCoordinator>(sp => sp.GetRequiredService<NotificationCenterService>());

        return services;
    }

    public static IEndpointRouteBuilder MapCommunicationModuleEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapNotificationEndpoints();
        return app;
    }
}
