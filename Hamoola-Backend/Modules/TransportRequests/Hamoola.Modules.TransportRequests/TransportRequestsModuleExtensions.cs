using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.TransportRequests.APIs;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Operations;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Publishing;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Application.Features.Outbox;
using Hamoola.Modules.TransportRequests.Application.Features.SavedLocations;
using Hamoola.Modules.TransportRequests.Infrastructure.Identity;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Hamoola.Modules.TransportRequests.Infrastructure.Storage;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Hamoola.Modules.TransportRequests;

/// <summary>Public Composition Root entrypoints for the TransportRequests module.</summary>
public static class TransportRequestsModuleExtensions
{
    public static IServiceCollection AddTransportRequestsModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = DatabaseConnectionResolver.Resolve(configuration)
            ?? throw new InvalidOperationException("Database:ConnectionString (or ConnectionStrings:DefaultConnection) must be configured.");

        services.AddDbContext<TransportRequestsDbContext>(options =>
        {
            options.UseNpgsql(connectionString, npgsql =>
            {
                npgsql.MigrationsHistoryTable("__EFMigrationsHistory", TransportRequestsDbContext.SchemaName);
                npgsql.UseNetTopologySuite();
            });
            options.UseSnakeCaseNamingConvention();
        });

        services.AddScoped<ITransportRequestsDbContext>(sp =>
            sp.GetRequiredService<TransportRequestsDbContext>());
        services.TryAddScoped<IShipperVerificationGate, PermissiveVerificationGate>();
        services.AddSingleton<ILoadAttachmentStorage, LocalLoadAttachmentStorage>();
        services.AddScoped<LoadLocationResolver>();
        services.AddScoped<LoadItemsProcessor>();
        services.AddScoped<LoadAttachmentsService>();
        services.AddScoped<LoadDraftsService>();
        services.AddScoped<BulkLoadCreationService>();
        services.AddScoped<ShipperDashboardSummaryService>();
        services.AddScoped<ShipperSavedLocationsService>();
        services.AddScoped<PublishLoadService>();
        services.AddScoped<ITransportLoadOperationsGateway, TransportLoadOperationsGateway>();
        services.AddHostedService<TransportRequestsOutboxDispatcher>();

        return services;
    }

    public static IEndpointRouteBuilder MapTransportRequestsModuleEndpoints(
        this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapSavedLocationsEndpoints();
        return endpoints.MapTransportRequestsEndpoints();
    }
}
