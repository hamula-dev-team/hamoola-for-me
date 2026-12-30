using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.Modules.Administration.APIs;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Sync;
using Hamoola.Modules.Administration.Application.Features.Finance.Currencies;
using Hamoola.Modules.Administration.Application.Features.Finance.Shared;
using Hamoola.Modules.Administration.Application.Features.Finance.Sync;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;
using Hamoola.Modules.Administration.Application.Features.Geography.Cities;
using Hamoola.Modules.Administration.Application.Features.Geography.Countries;
using Hamoola.Modules.Administration.Application.Features.Geography.Districts;
using Hamoola.Modules.Administration.Application.Features.Geography.Hubs;
using Hamoola.Modules.Administration.Application.Features.Geography.Regions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Spatial;
using Hamoola.Modules.Administration.Application.Features.Geography.Suggestions;
using Hamoola.Modules.Administration.Application.Features.Geography.Sync;
using Hamoola.Modules.Administration.Application.Features.Governance;
using Hamoola.Modules.Administration.Application.Features.Vehicles;
using Hamoola.Modules.Administration.Application.Features.Vehicles.Sync;
using Hamoola.Modules.Administration.Infrastructure.ExternalSources;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Administration.Infrastructure.Realtime;
using Hamoola.Modules.Administration.Infrastructure.Persistence.Spatial;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.Modules.Administration;

/// <summary>Public Composition Root entrypoints for the Administration module.</summary>
public static class AdministrationModuleExtensions
{
    public static IServiceCollection AddAdministrationModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = DatabaseConnectionResolver.Resolve(configuration)
            ?? throw new InvalidOperationException("Database:ConnectionString (or ConnectionStrings:DefaultConnection) must be configured.");

        services.AddDbContext<AdministrationDbContext>(options =>
        {
            options.UseNpgsql(connectionString, npgsql =>
            {
                npgsql.MigrationsHistoryTable("__EFMigrationsHistory", AdministrationDbContext.SchemaName);
                npgsql.UseNetTopologySuite();
            });
            options.UseSnakeCaseNamingConvention();
        });

        services.AddScoped<IAdministrationDbContext>(sp =>
            sp.GetRequiredService<AdministrationDbContext>());
        services.AddScoped<GeographyAccessGuard>();
        services.AddScoped<CatalogMutationSupport>();
        services.AddScoped<ISpatialValidationQuery, PostGisSpatialValidationQuery>();
        services.AddScoped<IBoundaryGovernanceQuery, PostGisBoundaryGovernanceQuery>();
        services.AddHttpClient("GeoSourceClient", client =>
        {
            client.Timeout = TimeSpan.FromSeconds(45);
            client.DefaultRequestHeaders.UserAgent.ParseAdd("Hamoola-Administration/1.0");
        });
        services.AddScoped<IGeoSourceAdapter, OchaHdxAdapter>();
        services.AddScoped<GeoBoundariesAdapter>();
        services.AddScoped<IGeoSourceAdapter>(sp => sp.GetRequiredService<GeoBoundariesAdapter>());
        services.AddScoped<IGeoCountryBoundarySourceAdapter>(sp => sp.GetRequiredService<GeoBoundariesAdapter>());
        services.AddScoped<IGeoSourceAdapter, OsmReadOnlyCompareAdapter>();
        services.AddScoped<GeoSourcesAdminService>();
        services.AddScoped<BoundaryIngestionService>();
        services.AddScoped<CountryBoundaryIngestionService>();
        services.AddScoped<BoundaryGovernanceService>();
        services.AddScoped<CountriesService>();
        services.AddScoped<RegionsService>();
        services.AddScoped<CitiesService>();
        services.AddScoped<DistrictsService>();
        services.AddScoped<LogisticsHubsService>();
        services.AddScoped<LogisticsHubAccessPointsService>();
        services.AddScoped<SpatialToolsService>();
        services.AddScoped<CustomLocationSuggestionsService>();
        services.AddScoped<ICustomLocationSuggestionIngestion, CustomLocationSuggestionIngestionService>();
        services.AddScoped<IGeographyReferenceReader, GeographyReferenceReader>();
        services.AddScoped<ICatalogDisplayReader, CatalogDisplayReader>();
        services.AddScoped<GeographyCatalogMutationsService>();
        services.AddScoped<PublicGeographySyncService>();
        services.AddScoped<CargoCategoriesService>();
        services.AddScoped<CargoCatalogEligibilityService>();
        services.AddScoped<CargoItemTypesService>();
        services.AddSingleton<AdminOperationsRealtimeBroker>();
        services.AddSingleton<IAdminOperationsRealtimeNotifier>(sp => sp.GetRequiredService<AdminOperationsRealtimeBroker>());
        services.AddSingleton<IAdminOperationsRealtimeStream>(sp => sp.GetRequiredService<AdminOperationsRealtimeBroker>());
        services.AddScoped<CargoItemSuggestionsService>();
        services.AddScoped<SafetyReviewService>();
        services.AddScoped<MeasurementUnitsService>();
        services.AddScoped<PackagingUnitsService>();
        services.AddScoped<DocumentTypesService>();
        services.AddScoped<DocumentRequirementRulesService>();
        services.AddScoped<PublicCargoCatalogSyncService>();
        services.AddScoped<TruckTypesService>();
        services.AddScoped<BodyTypesService>();
        services.AddScoped<TrailerTypesService>();
        services.AddScoped<HandlingRequirementsService>();
        services.AddScoped<VehiclePresetsService>();
        services.AddScoped<PublicVehicleCatalogSyncService>();
        services.AddScoped<FinanceAccessGuard>();
        services.AddScoped<CurrenciesService>();
        services.AddScoped<PublicCurrenciesSyncService>();
        services.AddScoped<GovernanceAccessGuard>();
        services.AddScoped<GovernancePoliciesService>();
        services.AddScoped<SystemSettingsService>();
        services.AddScoped<PublicGovernanceSyncService>();
        services.AddScoped<IGovernancePolicyReader, GovernancePolicyReader>();

        return services;
    }

    public static IEndpointRouteBuilder MapAdministrationModuleEndpoints(
        this IEndpointRouteBuilder endpoints)
    {
        var adminGroup = endpoints.MapGroup("/api/v1/admin")
            .WithTags("Administration");

        adminGroup.MapGet("/health", async (
            AdministrationDbContext db,
            CancellationToken cancellationToken) =>
        {
            var canConnect = await db.Database.CanConnectAsync(cancellationToken);
            return Results.Ok(new
            {
                module = "Administration",
                databaseConnected = canConnect,
            });
        })
        .WithName("GetAdministrationModuleHealth")
        .WithSummary("Verifies PostgreSQL connectivity for the Administration module.");

        adminGroup.MapGeographyEndpoints();
        adminGroup.MapCargoCatalogEndpoints();
        adminGroup.MapAdminOperationsStreamEndpoints();
        adminGroup.MapVehicleCatalogEndpoints();
        adminGroup.MapCurrencyCatalogEndpoints();
        adminGroup.MapGovernancePoliciesEndpoints();
        adminGroup.MapGovernanceSettingsEndpoints();
        endpoints.MapPublicGeographyEndpoints();
        endpoints.MapPublicCargoCatalogEndpoints();
        endpoints.MapPublicVehicleCatalogEndpoints();
        endpoints.MapPublicCurrencyCatalogEndpoints();
        endpoints.MapPublicGovernanceEndpoints();

        return endpoints;
    }
}
