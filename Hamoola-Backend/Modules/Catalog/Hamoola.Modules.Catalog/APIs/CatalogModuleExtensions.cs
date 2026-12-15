using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Options;
using Hamoola.Modules.Catalog.APIs.Endpoints;
using Hamoola.Modules.Catalog.Application.Abstractions;
using Hamoola.Modules.Catalog.Application.Contracts;
using Hamoola.Modules.Catalog.Application.Features.LicenseCompatibilities;
using Hamoola.Modules.Catalog.Application.Features.Nationalities;
using Hamoola.Modules.Catalog.Application.Features.VehicleBodyTypes;
using Hamoola.Modules.Catalog.Application.Features.VehicleUnitTypes;
using Hamoola.Modules.Catalog.Infrastructure.Health;
using Hamoola.Modules.Catalog.Infrastructure.Persistence;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Hamoola.Modules.Catalog.APIs;

/// <summary>
/// Composition entry point for the Catalog bounded context.
/// </summary>
public static class CatalogModuleExtensions
{
    public static IServiceCollection AddCatalogModule(this IServiceCollection services)
    {
        services.AddLocalizationResourceAssembly(typeof(CatalogModuleExtensions).Assembly);

        services.TryAddSingleton(sp =>
        {
            var dbOptions = sp.GetRequiredService<IOptions<DatabaseOptions>>().Value;
            return new NpgsqlDataSourceBuilder(dbOptions.ConnectionString).Build();
        });

        services.AddDbContext<CatalogDbContext>((sp, options) =>
        {
            var dataSource = sp.GetRequiredService<NpgsqlDataSource>();
            options
                .UseNpgsql(dataSource, npgsql =>
                    npgsql.MigrationsHistoryTable("__EFMigrationsHistory", CatalogDbContext.Schema))
                .UseSnakeCaseNamingConvention();
        });

        services.AddScoped<CatalogReadStore>();
        services.AddScoped<ICatalogQueries>(sp => sp.GetRequiredService<CatalogReadStore>());
        services.AddScoped<ICatalogReader>(sp => sp.GetRequiredService<CatalogReadStore>());

        services.AddScoped<GetNationalitiesHandler>();
        services.AddScoped<GetVehicleUnitTypesHandler>();
        services.AddScoped<GetVehicleBodyTypesHandler>();
        services.AddScoped<GetLicenseCompatibilitiesHandler>();

        services.AddHealthChecks()
            .AddCheck<CatalogDatabaseHealthCheck>("postgresql_catalog");

        return services;
    }

    public static IEndpointRouteBuilder MapCatalogModuleEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapCatalogRoutes();
        return endpoints;
    }
}
