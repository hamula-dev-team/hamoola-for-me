using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Application.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Hamoola.Administration.Infrastructure;

public static class AdministrationModuleExtensions
{
    public static IServiceCollection AddAdministrationModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        return services.AddAdministrationModule(configuration, (IHostEnvironment)environment);
    }

    public static IServiceCollection AddAdministrationModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        // Stores
        services.AddSingleton<IAdminAuditStore, InMemoryAdminAuditStore>();
        services.AddSingleton<ISystemSettingsStore, InMemorySystemSettingsStore>();

        // Application Services
        services.AddSingleton<IAdminAuditService, AdminAuditService>();
        services.AddSingleton<IAdministrationStatusService, AdministrationStatusService>();

        // Authorization Policies
        services.AddAuthorization(options =>
        {
            options.AddPolicy(AdministrationPolicies.SuperAdminOnly, policy =>
                policy.RequireRole(AdministrationRoleNames.SuperAdmin));

            options.AddPolicy(AdministrationPolicies.AdminOnly, policy =>
                policy.RequireRole(AdministrationRoleNames.SuperAdmin, AdministrationRoleNames.Admin));

            options.AddPolicy(AdministrationPolicies.OperationsReviewer, policy =>
                policy.RequireRole(
                    AdministrationRoleNames.SuperAdmin,
                    AdministrationRoleNames.Admin,
                    AdministrationRoleNames.VerificationReviewer));
        });

        return services;
    }
}
