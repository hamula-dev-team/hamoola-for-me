using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.Modules.Marketplace.APIs;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Publishing;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence.Queries;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.Modules.Marketplace;

/// <summary>Public Composition Root entrypoints for the Marketplace module.</summary>
public static class MarketplaceModuleExtensions
{
    public static IServiceCollection AddMarketplaceModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? configuration["Database:ConnectionString"];

        services.AddDbContext<MarketplaceDbContext>(options =>
        {
            options.UseNpgsql(connectionString, npgsql =>
            {
                npgsql.MigrationsHistoryTable("__ef_migrations_history", MarketplaceDbContext.SchemaName);
                npgsql.UseNetTopologySuite();
            });
            options.UseSnakeCaseNamingConvention();
        });

        services.AddScoped<IMarketplaceDbContext>(sp =>
            sp.GetRequiredService<MarketplaceDbContext>());
        services.AddScoped<ILoadPublishingCoordinator, MarketplacePublishingCoordinator>();
        services.AddScoped<IMarketplaceSearchQuery, PostGisMarketplaceSearchQuery>();
        services.AddScoped<MarketplaceSearchService>();

        return services;
    }

    public static IEndpointRouteBuilder MapMarketplaceModuleEndpoints(
        this IEndpointRouteBuilder endpoints)
    {
        return endpoints.MapMarketplaceEndpoints();
    }
}
