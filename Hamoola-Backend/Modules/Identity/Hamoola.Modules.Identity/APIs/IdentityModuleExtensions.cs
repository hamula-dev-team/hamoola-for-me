using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Options;
using Hamoola.Modules.Identity.APIs.Endpoints;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Identity.Application.Features.Portals;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Infrastructure.Health;
using Hamoola.Modules.Identity.Infrastructure.Persistence;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Hamoola.Modules.Identity.APIs;

/// <summary>
/// Composition entry point for the Identity bounded context.
/// </summary>
public static class IdentityModuleExtensions
{
    public static IServiceCollection AddIdentityModule(this IServiceCollection services)
    {
        services.AddLocalizationResourceAssembly(typeof(IdentityModuleExtensions).Assembly);

        services.TryAddSingleton(sp =>
        {
            var dbOptions = sp.GetRequiredService<IOptions<DatabaseOptions>>().Value;
            return new NpgsqlDataSourceBuilder(dbOptions.ConnectionString).Build();
        });

        services.AddDbContext<IdentityDbContext>((sp, options) =>
        {
            var dataSource = sp.GetRequiredService<NpgsqlDataSource>();
            options
                .UseNpgsql(dataSource, npgsql =>
                    npgsql.MigrationsHistoryTable("__EFMigrationsHistory", IdentityDbContext.Schema))
                .UseSnakeCaseNamingConvention();
        });

        services.AddScoped<IdentityReadStore>();
        services.AddScoped<IIdentityQueries>(sp => sp.GetRequiredService<IdentityReadStore>());
        services.AddScoped<IIdentityReader>(sp => sp.GetRequiredService<IdentityReadStore>());
        services.AddScoped<IUserIdentityCoordinator>(sp => sp.GetRequiredService<IdentityReadStore>());

        services.AddScoped<GetPortalsHandler>();
        services.AddScoped<GetActiveTermsHandler>();

        services.AddHealthChecks()
            .AddCheck<IdentityDatabaseHealthCheck>("postgresql_identity");

        return services;
    }

    public static IEndpointRouteBuilder MapIdentityModuleEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapIdentityRoutes();
        return endpoints;
    }
}
