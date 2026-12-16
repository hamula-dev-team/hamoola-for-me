using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Options;
using Hamoola.Modules.Administration.APIs.Endpoints;
using Hamoola.Modules.Administration.APIs.Security;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Contracts;
using Hamoola.Modules.Administration.Application.Features.Auth;
using Hamoola.Modules.Administration.Application.Features.Staff;
using Hamoola.Modules.Administration.Application.Features.SystemSettings;
using Hamoola.Modules.Administration.Infrastructure.Health;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Administration.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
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
        services.AddScoped<IAdminAuthRepository, AdminAuthRepository>();
        services.AddScoped<IAdminStaffReadRepository, AdminStaffReadRepository>();
        services.AddScoped<IAdminStaffWriteRepository, AdminStaffWriteRepository>();
        services.AddScoped<IAdminAuthPolicyProvider, SystemSettingsAdminAuthPolicyProvider>();
        services.AddSingleton<IAdminPasswordHasher, BCryptAdminPasswordHasher>();
        services.AddSingleton<IAdminAccessTokenIssuer, JwtAdminAccessTokenIssuer>();

        services.AddScoped<GetSystemSettingsHandler>();
        services.AddScoped<UpdateSystemSettingHandler>();
        services.AddScoped<AdminLoginHandler>();
        services.AddScoped<GetCurrentAdminStaffHandler>();
        services.AddScoped<GetDepartmentsHandler>();
        services.AddScoped<GetRolesCatalogHandler>();
        services.AddScoped<GetPermissionsCatalogHandler>();
        services.AddScoped<GetStaffDirectoryHandler>();
        services.AddScoped<GetStaffDetailHandler>();
        services.AddScoped<CreateAdminStaffHandler>();
        services.AddScoped<UpdateAdminStaffAccessHandler>();
        services.AddScoped<ChangeAdminStaffStatusHandler>();
        services.AddScoped<ResetAdminStaffPasswordHandler>();
        services.AddScoped<UnlockAdminStaffHandler>();

        services.AddAuthorization();
        services.AddSingleton<IAuthorizationHandler, AdminAuthorizationHandler>();
        services.AddSingleton<IAuthorizationPolicyProvider, AdminAuthorizationPolicyProvider>();

        services.AddHealthChecks()
            .AddCheck<AdministrationDatabaseHealthCheck>("postgresql_administration");

        return services;
    }

    public static IEndpointRouteBuilder MapAdministrationModuleEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapAdministrationRoutes();
        endpoints.MapAdministrationAuthRoutes();
        endpoints.MapAdministrationStaffRoutes();
        return endpoints;
    }
}
