using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Realtime;
using Hamoola.Modules.Staff.APIs.Endpoints;
using Hamoola.Modules.Staff.APIs.Security;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Staff.Application.Features.AuditLogs;
using Hamoola.Modules.Staff.Application.Features.Auth;
using Hamoola.Modules.Staff.Application.Features.Staff;
using Hamoola.Modules.Staff.Application.Features.SystemSettings;
using Hamoola.Modules.Staff.Infrastructure.Health;
using Hamoola.Modules.Staff.Infrastructure.Persistence;
using Hamoola.Modules.Staff.Infrastructure.Services;
using Hamoola.Modules.Staff.Infrastructure.Workers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Hamoola.Modules.Staff.APIs;

/// <summary>
/// Composition entry point for the Staff bounded context.
/// </summary>
public static class StaffModuleExtensions
{
    public static IServiceCollection AddStaffModule(this IServiceCollection services)
    {
        services.AddMemoryCache();
        services.AddDataProtection();

        services.TryAddSingleton(sp =>
        {
            var dbOptions = sp.GetRequiredService<IOptions<DatabaseOptions>>().Value;
            return new NpgsqlDataSourceBuilder(dbOptions.ConnectionString).Build();
        });

        services.AddDbContext<StaffDbContext>((sp, options) =>
        {
            var dataSource = sp.GetRequiredService<NpgsqlDataSource>();
            options
                .UseNpgsql(dataSource, npgsql =>
                    npgsql.MigrationsHistoryTable("__EFMigrationsHistory", StaffDbContext.Schema))
                .UseSnakeCaseNamingConvention();
        });

        services.AddScoped<SystemSettingsStore>();
        services.AddScoped<ISystemSettingsRepository>(sp => sp.GetRequiredService<SystemSettingsStore>());
        services.AddScoped<ISystemSettingsReader>(sp => sp.GetRequiredService<SystemSettingsStore>());
        services.AddScoped<IAdminAuthRepository, AdminAuthRepository>();
        services.AddScoped<IStaffRefreshTokenRepository, StaffRefreshTokenRepository>();
        services.AddScoped<IStaffTokenSecurityReader, StaffTokenSecurityReader>();
        services.AddScoped<IOutboxModuleProcessor, StaffOutboxModuleProcessor>();
        services.AddScoped<AdminStaffReadRepository>();
        services.AddScoped<IAdminStaffReadRepository>(sp => sp.GetRequiredService<AdminStaffReadRepository>());
        services.AddScoped<IStaffSummaryReader>(sp => sp.GetRequiredService<AdminStaffReadRepository>());
        services.AddScoped<IStaffAuthorizationReader, StaffAuthorizationReader>();
        services.AddScoped<IStaffAuditWriter, StaffAuditWriter>();
        services.AddScoped<IAdminStaffWriteRepository, AdminStaffWriteRepository>();
        services.AddScoped<IRbacManagementRepository, RbacManagementRepository>();
        services.AddScoped<IAdminAuditLogReadRepository, AdminAuditLogReadRepository>();
        services.AddScoped<IAdminAuthPolicyProvider, SystemSettingsAdminAuthPolicyProvider>();
        services.AddSingleton<IAdminPasswordHasher, BCryptAdminPasswordHasher>();
        services.AddSingleton<IAdminAccessTokenIssuer, JwtAdminAccessTokenIssuer>();

        services.AddScoped<GetSystemSettingsHandler>();
        services.AddScoped<UpdateSystemSettingHandler>();
        services.AddScoped<GetAuditLogsHandler>();
        services.AddScoped<AdminLoginHandler>();
        services.AddScoped<AdminRefreshTokenHandler>();
        services.AddScoped<AdminLogoutHandler>();
        services.AddScoped<GetCurrentAdminStaffHandler>();
        services.AddScoped<GetDepartmentsHandler>();
        services.AddScoped<GetRolesCatalogHandler>();
        services.AddScoped<GetPermissionsCatalogHandler>();
        services.AddScoped<GetStaffDirectoryHandler>();
        services.AddScoped<GetStaffDetailHandler>();
        services.AddScoped<CreateAdminStaffHandler>();
        services.AddScoped<UpdateAdminStaffAccessHandler>();
        services.AddScoped<CreateDepartmentHandler>();
        services.AddScoped<UpdateDepartmentHandler>();
        services.AddScoped<CreateRoleHandler>();
        services.AddScoped<UpdateRoleHandler>();
        services.AddScoped<UpdatePermissionHandler>();
        services.AddScoped<ChangeAdminStaffStatusHandler>();
        services.AddScoped<ResetAdminStaffPasswordHandler>();
        services.AddScoped<UnlockAdminStaffHandler>();

        services.AddAuthorization();
        services.AddSingleton<IAuthorizationHandler, AdminAuthorizationHandler>();
        services.AddSingleton<IAuthorizationPolicyProvider, AdminAuthorizationPolicyProvider>();

        services.AddHealthChecks()
            .AddCheck<StaffDatabaseHealthCheck>("postgresql_staff");

        return services;
    }

    public static IEndpointRouteBuilder MapStaffModuleEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapStaffSystemSettingsRoutes();
        endpoints.MapStaffAuthRoutes();
        endpoints.MapStaffCatalogAndDirectoryRoutes();
        endpoints.MapRbacManagementRoutes();
        endpoints.MapStaffLifecycleRoutes();
        endpoints.MapStaffAuditLogRoutes();
        return endpoints;
    }
}
