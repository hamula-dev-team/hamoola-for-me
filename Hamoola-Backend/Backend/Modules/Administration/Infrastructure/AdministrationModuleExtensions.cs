using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Application.Services;
using Hamoola.Administration.Infrastructure.Services;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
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
        var connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? "Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=postgres_dev_password;";

        services.AddDbContext<AdministrationDbContext>(options =>
        {
            options.UseNpgsql(connectionString, b => b.MigrationsHistoryTable("__EFMigrationsHistory", "administration"));
        });

        // Stores
        services.AddSingleton<IAdminAuditStore, InMemoryAdminAuditStore>();
        services.AddSingleton<ISystemSettingsStore, InMemorySystemSettingsStore>();

        // Application Services
        services.AddSingleton<IAdminAuditService, AdminAuditService>();
        services.AddSingleton<IAdministrationStatusService, AdministrationStatusService>();

        // Verification & Review Services (Phase 1-4)
        services.AddScoped<IVerificationCaseIngestionService, VerificationCaseIngestionService>();
        services.AddScoped<IVerificationQueueService, VerificationQueueService>();
        services.AddScoped<IVerificationClaimService, VerificationClaimService>();
        services.AddScoped<IVerificationReviewService, VerificationReviewService>();
        services.AddScoped<IVerificationDecisionService, VerificationDecisionService>();
        services.AddScoped<IAdminOverrideService, AdminOverrideService>();
        services.AddHostedService<Workers.VerificationRetryWorker>();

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
