using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.BuildingBlocks.Options;
using Hamoola.Modules.Identity.APIs.Endpoints;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Identity.Application.Features.Auth;
using Hamoola.Modules.Identity.Application.Features.Portals;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Infrastructure.Health;
using Hamoola.Modules.Identity.Infrastructure.Options;
using Hamoola.Modules.Identity.Infrastructure.Persistence;
using Hamoola.Modules.Identity.Infrastructure.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http;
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
        services.AddScoped<IAuthRepository, AuthRepository>();
        services.AddScoped<IOtpPolicyProvider, SystemSettingsOtpPolicyProvider>();
        services.AddScoped<IAuthPolicyProvider, SystemSettingsAuthPolicyProvider>();
        services.AddSingleton<IPhoneNumberValidator, PhoneNumberValidator>();
        services.AddSingleton<IOtpCodeGenerator, HmacOtpCodeService>();
        services.AddSingleton<IPasswordHashingService, AspNetPasswordHashingService>();
        services.AddScoped<IOtpDeliverySender, CompositeOtpDeliverySender>();
        services.AddSingleton<JwtSetupTokenIssuer>();
        services.AddSingleton<ISetupTokenIssuer>(sp => sp.GetRequiredService<JwtSetupTokenIssuer>());
        services.AddSingleton<ISetupTokenValidator>(sp => sp.GetRequiredService<JwtSetupTokenIssuer>());
        services.AddSingleton<IAccessTokenIssuer, JwtAccessTokenIssuer>();

        services.AddScoped<GetPortalsHandler>();
        services.AddScoped<GetActiveTermsHandler>();
        services.AddScoped<OtpChallengeDispatcher>();
        services.AddScoped<StartRegistrationHandler>();
        services.AddScoped<ResendOtpHandler>();
        services.AddScoped<VerifyOtpHandler>();
        services.AddScoped<SetPasswordHandler>();
        services.AddScoped<LoginHandler>();
        services.AddScoped<GetCurrentUserHandler>();

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer();

        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<JwtOptions>>((jwtBearerOptions, jwtOptions) =>
            {
                jwtBearerOptions.MapInboundClaims = false;
                jwtBearerOptions.TokenValidationParameters = JwtTokenHelper.BuildValidationParameters(jwtOptions.Value);
                jwtBearerOptions.Events = new JwtBearerEvents
                {
                    OnTokenValidated = context =>
                    {
                        var purpose = context.Principal?.FindFirst(JwtTokenHelper.TokenPurposeClaim)?.Value;
                        if (!string.Equals(purpose, JwtTokenHelper.AccessTokenPurpose, StringComparison.Ordinal))
                        {
                            context.Fail("Access token purpose is required.");
                        }

                        return Task.CompletedTask;
                    },
                    OnChallenge = async context =>
                    {
                        if (context.Response.HasStarted)
                        {
                            return;
                        }

                        context.HandleResponse();
                        context.Response.StatusCode = StatusCodes.Status401Unauthorized;

                        var catalog = context.HttpContext.RequestServices.GetService<ILocalizationCatalog>();
                        var message = catalog?.Resolve(IdentityErrors.AuthMeUnauthorized) ?? IdentityErrors.AuthMeUnauthorized;
                        await context.Response.WriteAsJsonAsync(
                            ApiResponse.Fail(IdentityErrors.AuthMeUnauthorized, message),
                            cancellationToken: context.HttpContext.RequestAborted);
                    }
                };
            });

        services.AddAuthorization();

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
