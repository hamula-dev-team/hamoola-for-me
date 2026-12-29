using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Options;
using Hamoola.Modules.Verification.APIs.Endpoints;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Application.Features.AdminQueue;
using Hamoola.Modules.Verification.Application.Features.Company;
using Hamoola.Modules.Verification.Application.Features.Driver;
using Hamoola.Modules.Verification.Application.Features.Partner;
using Hamoola.Modules.Verification.Application.Features.PersonalId;
using Hamoola.Modules.Verification.Infrastructure.Health;
using Hamoola.Modules.Verification.Infrastructure.Persistence;
using Hamoola.Modules.Verification.Infrastructure.Services;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Hamoola.Modules.Verification.APIs;

/// <summary>
/// Composition entry point for the Verification bounded context.
/// </summary>
public static class VerificationModuleExtensions
{
    public static IServiceCollection AddVerificationModule(this IServiceCollection services)
    {

        services.TryAddSingleton(sp =>
        {
            var dbOptions = sp.GetRequiredService<IOptions<DatabaseOptions>>().Value;
            return new NpgsqlDataSourceBuilder(dbOptions.ConnectionString).Build();
        });

        services.AddDbContext<VerificationDbContext>((sp, options) =>
        {
            var dataSource = sp.GetRequiredService<NpgsqlDataSource>();
            options
                .UseNpgsql(dataSource, npgsql =>
                    npgsql.MigrationsHistoryTable("__EFMigrationsHistory", VerificationDbContext.Schema))
                .UseSnakeCaseNamingConvention();
        });

        services.AddSingleton<VerificationQueueRealtimeBroker>();
        services.AddSingleton<IVerificationQueueRealtimeNotifier>(sp => sp.GetRequiredService<VerificationQueueRealtimeBroker>());
        services.AddSingleton<IVerificationQueueRealtimeStream>(sp => sp.GetRequiredService<VerificationQueueRealtimeBroker>());
        services.AddSingleton<IVerificationSubmitRateLimiter, VerificationSubmitRateLimiter>();
        services.AddHostedService<VerificationLeaseExpiryWatcher>();

        services.Replace(ServiceDescriptor.Scoped<IVerificationOperationalEligibilityReader, VerificationOperationalEligibilityReader>());
        services.Replace(ServiceDescriptor.Scoped<IVerificationUserNotifier, LoggingVerificationUserNotifier>());

        services.AddScoped<IVerificationApplicantRepository, VerificationApplicantRepository>();
        services.AddScoped<IVerificationQueueRepository, VerificationQueueRepository>();
        services.AddScoped<IVerificationDecisionRepository, VerificationDecisionRepository>();
        services.AddScoped<IVerificationAssignmentCoordinator, VerificationAssignmentCoordinator>();
        services.AddScoped<GetMyPersonalIdVerificationHandler>();
        services.AddScoped<SubmitPersonalIdVerificationHandler>();
        services.AddScoped<GetMyCompanyVerificationHandler>();
        services.AddScoped<SubmitCompanyVerificationHandler>();
        services.AddScoped<GetMyDriverVerificationHandler>();
        services.AddScoped<SubmitDriverVerificationHandler>();
        services.AddScoped<GetMyPartnerVerificationHandler>();
        services.AddScoped<SubmitPartnerVerificationHandler>();
        services.AddScoped<GetAdminVerificationQueueSummaryHandler>();
        services.AddScoped<ListAdminVerificationRequestsHandler>();
        services.AddScoped<GetAdminVerificationRequestDetailHandler>();
        services.AddScoped<PickVerificationRequestHandler>();
        services.AddScoped<ReturnVerificationRequestHandler>();
        services.AddScoped<TakeoverVerificationRequestHandler>();
        services.AddScoped<CloseVerificationRequestHandler>();
        services.AddScoped<AcknowledgeStaffQueueNoticeHandler>();
        services.AddScoped<DecideDossierHandler>();
        services.AddScoped<GetVerificationDocumentContentHandler>();
        services.AddScoped<RejectionReasonsHandler>();
        services.AddScoped<VerificationAuditEventsHandler>();

        services.AddHealthChecks()
            .AddCheck<VerificationDatabaseHealthCheck>("postgresql_verification");

        return services;
    }

    public static IEndpointRouteBuilder MapVerificationModuleEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapVerificationApplicantRoutes();
        endpoints.MapVerificationAdminQueueQueryRoutes();
        endpoints.MapVerificationAdminQueueActionRoutes();
        return endpoints;
    }
}
