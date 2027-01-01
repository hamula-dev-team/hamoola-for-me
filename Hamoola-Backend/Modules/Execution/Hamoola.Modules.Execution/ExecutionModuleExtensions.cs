using Hamoola.BuildingBlocks.Execution;
using Hamoola.BuildingBlocks.Options;
using Hamoola.Modules.Execution.APIs;
using Hamoola.Modules.Execution.Application.Abstractions;
using Hamoola.Modules.Execution.Application.Features.Claims;
using Hamoola.Modules.Execution.Application.Features.Execution;
using Hamoola.Modules.Execution.Application.Features.Outbox;
using Hamoola.Modules.Execution.Application.Features.Ratings;
using Hamoola.Modules.Execution.Application.Features.Reliability;
using Hamoola.Modules.Execution.Infrastructure.Persistence;
using Hamoola.Modules.Execution.Infrastructure.Security;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Hamoola.Modules.Execution;

/// <summary>Public Composition Root entrypoints for the Execution (PH06-PH09) module.</summary>
public static class ExecutionModuleExtensions
{
    public static IServiceCollection AddExecutionModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = DatabaseConnectionResolver.Resolve(configuration)
            ?? throw new InvalidOperationException("Database:ConnectionString (or ConnectionStrings:DefaultConnection) must be configured.");

        services.AddDataProtection();
        services.AddDbContext<ExecutionDbContext>(options =>
        {
            options.UseNpgsql(connectionString, npgsql =>
            {
                npgsql.MigrationsHistoryTable("__EFMigrationsHistory", ExecutionDbContext.SchemaName);
            });
            options.UseSnakeCaseNamingConvention();
        });

        services.AddScoped<IExecutionDbContext>(sp => sp.GetRequiredService<ExecutionDbContext>());
        services.AddSingleton<IOtpSecretProtector, DataProtectionOtpSecretProtector>();
        services.TryAddScoped<IFleetResourceReader, DefaultFleetResourceReader>();
        services.AddScoped<TripExecutionService>();
        services.AddScoped<PostClosureClaimsService>();
        services.AddScoped<TripRatingsService>();
        services.AddScoped<ICarrierReliabilityReader, CarrierReliabilityReader>();
        services.AddScoped<ICapacityCommitmentGuard, CapacityCommitmentGuard>();

        if (configuration.GetValue("Execution:BackgroundWorker:Enabled", true))
        {
            services.AddHostedService<ExecutionOutboxDispatcher>();
        }

        return services;
    }

    public static IEndpointRouteBuilder MapExecutionModuleEndpoints(
        this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapExecutionEndpoints();
        return endpoints;
    }
}
