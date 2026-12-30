using Hamoola.BuildingBlocks.Options;
using Hamoola.Modules.Profiles.APIs.Endpoints;
using Hamoola.Modules.Profiles.Application.Abstractions;
using Hamoola.Modules.Profiles.Application.Contracts;
using Hamoola.Modules.Profiles.Application.Features.Admin;
using Hamoola.Modules.Profiles.Application.Features.Shippers;
using Hamoola.Modules.Profiles.Infrastructure.Health;
using Hamoola.Modules.Profiles.Infrastructure.Persistence;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Hamoola.Modules.Profiles.APIs;

/// <summary>
/// Composition entry point for the Profiles bounded context.
/// </summary>
public static class ProfilesModuleExtensions
{
    public static IServiceCollection AddProfilesModule(this IServiceCollection services)
    {
        services.TryAddSingleton(sp =>
        {
            var dbOptions = sp.GetRequiredService<IOptions<DatabaseOptions>>().Value;
            return new NpgsqlDataSourceBuilder(dbOptions.ConnectionString).Build();
        });

        services.AddDbContext<ProfilesDbContext>((sp, options) =>
        {
            var dataSource = sp.GetRequiredService<NpgsqlDataSource>();
            options
                .UseNpgsql(dataSource, npgsql =>
                    npgsql.MigrationsHistoryTable("__EFMigrationsHistory", ProfilesDbContext.Schema))
                .UseSnakeCaseNamingConvention();
        });

        services.AddScoped<ProfilesReadStore>();
        services.AddScoped<IProfilesReader>(sp => sp.GetRequiredService<ProfilesReadStore>());
        services.AddScoped<IProfilesQueries>(sp => sp.GetRequiredService<ProfilesReadStore>());
        services.AddScoped<IProfilesCommandStore, ProfilesCommandStore>();

        services.AddScoped<GetMyShipperProfileHandler>();
        services.AddScoped<GetApprovedDocumentContentForAdminHandler>();
        services.AddScoped<GetAdminProfilesSummaryHandler>();
        services.AddScoped<ListUnifiedDirectoryForAdminHandler>();
        services.AddScoped<ListShippersForAdminHandler>();
        services.AddScoped<GetShipperDetailForAdminHandler>();
        services.AddScoped<ListDriversForAdminHandler>();
        services.AddScoped<GetDriverDetailForAdminHandler>();
        services.AddScoped<ListPartnersForAdminHandler>();
        services.AddScoped<GetPartnerDetailForAdminHandler>();
        services.AddScoped<UpdateProfileOperationalStatusHandler>();

        services.AddHealthChecks()
            .AddCheck<ProfilesDatabaseHealthCheck>("postgresql_profiles");

        return services;
    }

    public static IEndpointRouteBuilder MapProfilesModuleEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapProfilesRoutes();
        return endpoints;
    }
}
