using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Options;
using Hamoola.Modules.Identity.APIs.Endpoints;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Identity.Application.Features.Auth;
using Hamoola.Modules.Identity.Application.Features.Portals;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Infrastructure.Health;
using Hamoola.Modules.Identity.Infrastructure.Options;
using Hamoola.Modules.Identity.Infrastructure.Persistence;
using Hamoola.Modules.Identity.Infrastructure.Services;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Hamoola.Modules.Identity.APIs;

/// <summary>
/// Composition entry point for the Identity bounded context.
/// </summary>
public static class IdentityModuleExtensions
{
    public static IServiceCollection AddIdentityModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddLocalizationResourceAssembly(typeof(IdentityModuleExtensions).Assembly);
        services.AddHttpClient(CompositeOtpDeliverySender.HttpClientName);

        services.AddOptions<JwtOptions>()
            .Bind(configuration.GetSection(JwtOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<OtpSecurityOptions>()
            .Bind(configuration.GetSection(OtpSecurityOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<SmsGatewayOptions>()
            .Bind(configuration.GetSection(SmsGatewayOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.TryAddSingleton(sp =>
        {
            var dbOptions = sp.GetRequiredService<IOptions<DatabaseOptions>>().Value;
            return new NpgsqlDataSourceBuilder(dbOptions.ConnectionString).Build();
        });

        services.AddDbContext<IdentityDbContext>((sp, options) =>
        {
            var dataSource = sp.GetRequiredService<NpgsqlDataSource>();
            options
                .UseNpgsql(dataSource, npgsql =>
                    npgsql.MigrationsHistoryTable("__EFMigrationsHistory", IdentityDbContext.Schema))
                .UseSnakeCaseNamingConvention();
        });

        services.AddScoped<IdentityReadStore>();
        services.AddScoped<IIdentityQueries>(sp => sp.GetRequiredService<IdentityReadStore>());
        services.AddScoped<IIdentityReader>(sp => sp.GetRequiredService<IdentityReadStore>());
        services.AddScoped<IUserIdentityCoordinator>(sp => sp.GetRequiredService<IdentityReadStore>());

        services.AddScoped<IRegistrationRepository, RegistrationRepository>();
        services.AddScoped<IOtpPolicyProvider, SystemSettingsOtpPolicyProvider>();
        services.AddSingleton<IPhoneNumberValidator, PhoneNumberValidator>();
        services.AddSingleton<IOtpCodeGenerator, HmacOtpCodeService>();
        services.AddScoped<IOtpDeliverySender, CompositeOtpDeliverySender>();
        services.AddSingleton<ISetupTokenIssuer, JwtSetupTokenIssuer>();

        services.AddScoped<GetPortalsHandler>();
        services.AddScoped<GetActiveTermsHandler>();
        services.AddScoped<OtpChallengeDispatcher>();
        services.AddScoped<StartRegistrationHandler>();
        services.AddScoped<ResendOtpHandler>();
        services.AddScoped<VerifyOtpHandler>();

        services.AddHealthChecks()
            .AddCheck<IdentityDatabaseHealthCheck>("postgresql_identity");

        return services;
    }

    public static IEndpointRouteBuilder MapIdentityModuleEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapIdentityRoutes();
        endpoints.MapIdentityAuthRoutes();
        return endpoints;
    }
}
