using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Options;
using Hamoola.Modules.Administration.APIs.Endpoints;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Contracts;
using Hamoola.Modules.Administration.Application.Features.SystemSettings;
using Hamoola.Modules.Administration.Infrastructure.Health;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Hamoola.Modules.Administration.APIs;

/// <summary>
/// Composition entry point for the Administration bounded context.
/// </summary>
public static class AdministrationModuleExtensions
{
    public static IServiceCollection AddAdministrationModule(this IServiceCollection services)
    {
        services.AddLocalizationResourceAssembly(typeof(AdministrationModuleExtensions).Assembly);
        services.AddMemoryCache();

        services.TryAddSingleton(sp =>
        {
            var dbOptions = sp.GetRequiredService<IOptions<DatabaseOptions>>().Value;
            return new NpgsqlDataSourceBuilder(dbOptions.ConnectionString).Build();
        });

        services.AddDbContext<AdministrationDbContext>((sp, options) =>
        {
            var dataSource = sp.GetRequiredService<NpgsqlDataSource>();
            options
                .UseNpgsql(dataSource, npgsql =>
                    npgsql.MigrationsHistoryTable("__EFMigrationsHistory", AdministrationDbContext.Schema))
                .UseSnakeCaseNamingConvention();
        });

        services.AddScoped<SystemSettingsStore>();
        services.AddScoped<ISystemSettingsRepository>(sp => sp.GetRequiredService<SystemSettingsStore>());
        services.AddScoped<ISystemSettingsReader>(sp => sp.GetRequiredService<SystemSettingsStore>());

        services.AddScoped<GetSystemSettingsHandler>();
        services.AddScoped<UpdateSystemSettingHandler>();

        services.AddHealthChecks()
            .AddCheck<AdministrationDatabaseHealthCheck>("postgresql_administration");

        return services;
    }

    public static IEndpointRouteBuilder MapAdministrationModuleEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapAdministrationRoutes();
        return endpoints;
    }
}
