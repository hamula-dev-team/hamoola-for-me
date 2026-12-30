using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.Modules.Marketplace.APIs;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Awarding;
using Hamoola.Modules.Marketplace.Application.Features.Bidding;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Publishing;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Application.Features.Operations;
using Hamoola.Modules.Marketplace.Application.Features.Outbox;
using Hamoola.Modules.Marketplace.Infrastructure.Identity;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence.Queries;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Hamoola.Modules.Marketplace;

/// <summary>Public Composition Root entrypoints for the Marketplace module.</summary>
public static class MarketplaceModuleExtensions
{
    public static IServiceCollection AddMarketplaceModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = DatabaseConnectionResolver.Resolve(configuration)
            ?? throw new InvalidOperationException("Database:ConnectionString (or ConnectionStrings:DefaultConnection) must be configured.");

        services.AddDbContext<MarketplaceDbContext>(options =>
        {
            options.UseNpgsql(connectionString, npgsql =>
            {
                npgsql.MigrationsHistoryTable("__EFMigrationsHistory", MarketplaceDbContext.SchemaName);
                npgsql.UseNetTopologySuite();
            });
            options.UseSnakeCaseNamingConvention();
        });

        services.AddScoped<IMarketplaceDbContext>(sp =>
            sp.GetRequiredService<MarketplaceDbContext>());
        services.TryAddScoped<IAccountDisplayReader, FallbackAccountDisplayReader>();
        services.TryAddScoped<INetworkMembershipReader, FailClosedNetworkMembershipReader>();
        services.TryAddScoped<IProviderEligibilityGate, PermissiveProviderEligibilityGate>();
        services.AddScoped<ILoadPublishingCoordinator, MarketplacePublishingCoordinator>();
        services.AddScoped<IMarketplaceCycleManagementGateway, MarketplaceCycleManagementGateway>();
        services.AddScoped<IActiveAwardAccessReader, ActiveAwardAccessReader>();
        services.AddScoped<IMarketplaceExecutionGateway, MarketplaceExecutionGateway>();
        services.AddOptions<MarketplaceSearchOptions>()
            .Bind(configuration.GetSection(MarketplaceSearchOptions.SectionName))
            .Validate(
                o => MarketplaceSearchOptions.IsValidIanaTimeZoneId(o.DefaultPickupTimeZoneId),
                "Marketplace:DefaultPickupTimeZoneId must be a valid IANA time zone ID.")
            .ValidateOnStart();

        services.AddScoped<IMarketplaceSearchQuery, PostGisMarketplaceSearchQuery>();
        services.AddScoped<MarketplaceSearchService>();
        services.AddScoped<BiddingService>();
        services.AddScoped<AwardingService>();
        services.AddScoped<ReversalsAndDisputesService>();
        services.AddScoped<AdminMarketplaceOperationsService>();
        services.AddScoped<MarketplaceDashboardSummaryService>();
        services.AddHostedService<MarketplaceOutboxDispatcher>();

        return services;
    }

    public static IEndpointRouteBuilder MapMarketplaceModuleEndpoints(
        this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapMarketplaceEndpoints();
        endpoints.MapMarketplaceAwardingEndpoints();
        endpoints.MapAdminMarketplaceOperationsEndpoints();
        return endpoints;
    }
}
