using Hamoola.BuildingBlocks.Notifications;
using Hamoola.BuildingBlocks.Options;
using Hamoola.Modules.Notifications.APIs;
using Hamoola.Modules.Notifications.Application.Abstractions;
using Hamoola.Modules.Notifications.Application.Features.Notifications;
using Hamoola.Modules.Notifications.Infrastructure.Persistence;
using Hamoola.Modules.Notifications.Infrastructure.Services;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Hamoola.Modules.Notifications;

/// <summary>Public Composition Root entrypoints for the platform-wide Notifications module.</summary>
public static class NotificationsModuleExtensions
{
    public static IServiceCollection AddNotificationsModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = DatabaseConnectionResolver.Resolve(configuration)
            ?? throw new InvalidOperationException("Database:ConnectionString (or ConnectionStrings:DefaultConnection) must be configured.");

        services.AddDbContext<NotificationsDbContext>(options =>
        {
            options.UseNpgsql(connectionString, npgsql =>
            {
                npgsql.MigrationsHistoryTable("__EFMigrationsHistory", NotificationsDbContext.SchemaName);
            });
            options.UseSnakeCaseNamingConvention();
        });

        services.AddScoped<INotificationsDbContext>(sp => sp.GetRequiredService<NotificationsDbContext>());
        services.AddScoped<NotificationInboxService>();
        services.Replace(ServiceDescriptor.Scoped<INotificationPublisher, DatabaseNotificationPublisher>());

        return services;
    }

    public static IEndpointRouteBuilder MapNotificationsModuleEndpoints(
        this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapNotificationsEndpoints();
        return endpoints;
    }
}
