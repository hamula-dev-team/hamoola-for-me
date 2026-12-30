using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.APIs.Endpoints;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Identity.Application.Features.Admin;
using Hamoola.Modules.Identity.Application.Features.Auth;
using Hamoola.Modules.Identity.Application.Features.Deletion;
using Hamoola.Modules.Identity.Application.Features.Nationalities;
using Hamoola.Modules.Identity.Application.Features.Portals;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Infrastructure.Health;
using Hamoola.Modules.Identity.Infrastructure.Options;
using Hamoola.Modules.Identity.Infrastructure.Persistence;
using Hamoola.Modules.Identity.Infrastructure.Services;
using Hamoola.Modules.Identity.Infrastructure.Workers;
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
        services.AddHttpClient(CompositeOtpDeliverySender.HttpClientName);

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
        services.AddScoped<IUserIdentityCoordinator, UserIdentityCoordinator>();
        services.AddScoped<IPortalAccountReader, PortalAccountCrossModuleReader>();

        services.AddScoped<IRegistrationRepository, RegistrationRepository>();
        services.AddScoped<IAuthRepository, AuthRepository>();
        services.AddScoped<ITrustedDeviceRepository, TrustedDeviceRepository>();
        services.AddScoped<IIdentityRefreshTokenRepository, IdentityRefreshTokenRepository>();
        services.AddScoped<IIdentityTokenSecurityReader, IdentityTokenSecurityReader>();
        services.AddScoped<IOutboxModuleProcessor, IdentityOutboxModuleProcessor>();
        services.AddScoped<IAccountDeletionRepository, AccountDeletionRepository>();
        services.AddScoped<IIdentityUserAdminRepository, IdentityUserAdminRepository>();
        services.AddScoped<IIdentitySessionAdminRepository, IdentitySessionAdminRepository>();
        services.AddScoped<IAccountDeletionAdminRepository, AccountDeletionAdminRepository>();
        services.AddScoped<IIdentityCatalogAdminRepository, IdentityCatalogAdminRepository>();
        services.AddScoped<IOtpPolicyProvider, SystemSettingsOtpPolicyProvider>();
        services.AddScoped<IAuthPolicyProvider, SystemSettingsAuthPolicyProvider>();
        services.AddSingleton<IPhoneNumberValidator, PhoneNumberValidator>();
        services.AddSingleton<IOtpCodeGenerator, HmacOtpCodeService>();
        services.AddSingleton<IPasswordHashingService, AspNetPasswordHashingService>();
        services.AddSingleton<IDeviceMetadataResolver, DeviceMetadataResolver>();
        services.AddScoped<CompositeOtpDeliverySender>();
        services.AddScoped<IOtpDeliverySender>(sp => sp.GetRequiredService<CompositeOtpDeliverySender>());
        services.AddScoped<ISmsGatewayTestService, SmsGatewayTestService>();
        services.AddSingleton<JwtSetupTokenIssuer>();
        services.AddSingleton<ISetupTokenIssuer>(sp => sp.GetRequiredService<JwtSetupTokenIssuer>());
        services.AddSingleton<ISetupTokenValidator>(sp => sp.GetRequiredService<JwtSetupTokenIssuer>());
        services.AddSingleton<IAccessTokenIssuer, JwtAccessTokenIssuer>();

        services.AddScoped<GetPortalsHandler>();
        services.AddScoped<GetActiveTermsHandler>();
        services.AddScoped<GetNationalitiesHandler>();
        services.AddScoped<OtpChallengeDispatcher>();
        services.AddScoped<StartRegistrationHandler>();
        services.AddScoped<ResendOtpHandler>();
        services.AddScoped<VerifyOtpHandler>();
        services.AddScoped<SetPasswordHandler>();
        services.AddScoped<LoginHandler>();
        services.AddScoped<RefreshTokenHandler>();
        services.AddScoped<LogoutHandler>();
        services.AddScoped<GetCurrentUserHandler>();
        services.AddScoped<GetPublicAuthPolicyHandler>();
        services.AddScoped<ForgotPasswordStartHandler>();
        services.AddScoped<ForgotPasswordResetHandler>();
        services.AddScoped<VerifyDeviceOtpHandler>();
        services.AddScoped<ChangePasswordHandler>();
        services.AddScoped<UserSessionsHandler>();
        services.AddScoped<UserDevicesHandler>();
        services.AddScoped<RequestAccountDeletionHandler>();
        services.AddScoped<CancelAccountDeletionHandler>();
        services.AddScoped<AdminUserManagementHandler>();
        services.AddScoped<AdminSessionAndSupportHandler>();
        services.AddScoped<AdminDeletionAndCatalogHandler>();

        services.AddAuthorizationBuilder()
            .AddPolicy(
                HamoolaAuthConstants.PolicyExternalUser,
                policy => policy
                    .RequireAuthenticatedUser()
                    .RequireClaim(HamoolaAuthConstants.TokenPurposeClaim, HamoolaAuthConstants.AccessTokenPurpose));

        services.AddHealthChecks()
            .AddCheck<IdentityDatabaseHealthCheck>("postgresql_identity");

        return services;
    }

    public static IEndpointRouteBuilder MapIdentityModuleEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapIdentityRoutes();
        endpoints.MapIdentityAuthRoutes();
        endpoints.MapUserDeviceRoutes();
        endpoints.MapAccountDeletionRoutes();
        endpoints.MapAdminIdentityRoutes();
        return endpoints;
    }
}
