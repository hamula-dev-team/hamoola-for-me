using System.Security.Cryptography;
using System.Security.Claims;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Contracts.Governance;
using Hamoola.BuildingBlocks.Contracts.Identity;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.Interfaces;
using Hamoola.Identity.Application.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Localization;
using Hamoola.Identity.Infrastructure.Services;

namespace Hamoola.Identity.Infrastructure;

public static class IdentityModuleExtensions
{
    public static IServiceCollection AddIdentityModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        if (!environment.IsDevelopment() && !environment.IsEnvironment("Testing"))
        {
            throw new InvalidOperationException(
                "The in-memory Identity module and local OTP delivery provider are development/test only.");
        }

        var tokenOptions = IdentityTokenOptions.Create(configuration, environment);
        services.AddSingleton(tokenOptions);
        var identityBuilder = services.AddIdentityCore<ApplicationUser>(options =>
        {
            options.Password.RequiredLength = 6;
            options.Password.RequiredUniqueChars = 1;
            options.Password.RequireDigit = false;
            options.Password.RequireLowercase = false;
            options.Password.RequireUppercase = false;
            options.Password.RequireNonAlphanumeric = false;
            options.User.RequireUniqueEmail = false;
            options.Lockout.AllowedForNewUsers = true;
            options.Lockout.MaxFailedAccessAttempts = 5;
            options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
        });
        identityBuilder.AddRoles<IdentityRole<Guid>>();
        identityBuilder.AddEntityFrameworkStores<ApplicationIdentityDbContext>();
        identityBuilder.AddPasswordValidator<IdentityPasswordValidator>();
        identityBuilder.AddDefaultTokenProviders();
        services.AddDataProtection();

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.MapInboundClaims = false;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = tokenOptions.Issuer,
                    ValidateAudience = true,
                    ValidAudience = tokenOptions.Audience,
                    ValidateLifetime = true,
                    RequireExpirationTime = true,
                    RequireSignedTokens = true,
                    ValidateIssuerSigningKey = true,
                    ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                    ClockSkew = IdentityTokenOptions.ClockSkew,
                    NameClaimType = "sub",
                    RoleClaimType = ClaimTypes.Role,
                    IssuerSigningKeyResolver = (_, _, keyId, _) =>
                    {
                        if (keyId is null || !tokenOptions.ValidationKeys.TryGetValue(keyId, out var key))
                        {
                            return [];
                        }

                        return [new SymmetricSecurityKey(key) { KeyId = keyId }];
                    }
                };
                options.Events = new JwtBearerEvents
                {
                    OnTokenValidated = async context =>
                    {
                        var userIdValue = context.Principal?.FindFirst("sub")?.Value;
                        var sessionIdValue = context.Principal?.FindFirst("sid")?.Value;
                        if (!Guid.TryParse(userIdValue, out var userId) ||
                            !Guid.TryParse(sessionIdValue, out var sessionId))
                        {
                            context.Fail("The authenticated session is invalid.");
                            return;
                        }

                        var sessionStore = context.HttpContext.RequestServices.GetRequiredService<IIdentitySessionStore>();
                        var timeProvider = context.HttpContext.RequestServices.GetRequiredService<TimeProvider>();
                        if (!await sessionStore.IsSessionActiveAsync(sessionId, userId, timeProvider.GetUtcNow()))
                        {
                            context.Fail("The authenticated session is no longer active.");
                            return;
                        }

                        var userManager = context.HttpContext.RequestServices.GetRequiredService<UserManager<ApplicationUser>>();
                        var user = await userManager.FindByIdAsync(userId.ToString());
                        if (user is null || !user.IsEnabled || user.AccountStatus == AccountStatus.Disabled)
                        {
                            context.Fail("The account is not available.");
                            return;
                        }

                        var tokenSecurityStamp = context.Principal?.FindFirst(IdentityAccessTokenClaims.SecurityStamp)?.Value;
                        if (!string.IsNullOrEmpty(user.SecurityStamp) &&
                            !string.Equals(tokenSecurityStamp, user.SecurityStamp, StringComparison.Ordinal))
                        {
                            context.Fail("The authenticated security stamp is no longer valid.");
                            return;
                        }

                        var tokenAccountStatus = context.Principal?.FindFirst(IdentityAccessTokenClaims.AccountStatus)?.Value;
                        var tokenAccessScope = context.Principal?.FindFirst(IdentityAccessTokenClaims.AccessScope)?.Value;

                        if (user.AccountStatus == AccountStatus.Suspended)
                        {
                            if (!string.Equals(tokenAccountStatus, nameof(AccountStatus.Suspended), StringComparison.Ordinal) ||
                                !string.Equals(tokenAccessScope, IdentityAccessScopes.RestrictedSuspended, StringComparison.Ordinal))
                            {
                                context.Fail("Access token is not valid while account is suspended.");
                                return;
                            }
                        }
                        else if (user.AccountStatus == AccountStatus.Active)
                        {
                            if (string.Equals(tokenAccessScope, IdentityAccessScopes.RestrictedSuspended, StringComparison.Ordinal) ||
                                string.Equals(tokenAccountStatus, nameof(AccountStatus.Suspended), StringComparison.Ordinal))
                            {
                                context.Fail("Restricted access token is no longer valid; please authenticate again.");
                                return;
                            }
                        }
                    },
                    OnChallenge = async context =>
                    {
                        context.HandleResponse();
                        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                        context.Response.ContentType = "application/json; charset=utf-8";
                        var localizer = context.HttpContext.RequestServices
                            .GetRequiredService<IStringLocalizer<SharedResource>>();
                        await context.Response.WriteAsJsonAsync(
                            ApiResponse<object>.Fail(localizer["Auth_SessionInvalid"].Value),
                            context.HttpContext.RequestAborted);
                    },
                    OnForbidden = async context =>
                    {
                        context.Response.StatusCode = StatusCodes.Status403Forbidden;
                        context.Response.ContentType = "application/json; charset=utf-8";
                        var localizer = context.HttpContext.RequestServices
                            .GetRequiredService<IStringLocalizer<SharedResource>>();
                        await context.Response.WriteAsJsonAsync(
                            ApiResponse<object>.Fail(localizer["Auth_AccessDenied"].Value),
                            context.HttpContext.RequestAborted);
                    }
                };
            });
        services.AddAuthorization(options =>
        {
            options.AddPolicy(
                IdentityRoleNames.VerificationReviewerPolicy,
                policy => policy.RequireRole(IdentityRoleNames.VerificationReviewer));
        });

        services.AddSingleton<TimeProvider>(TimeProvider.System);
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            if (!environment.IsDevelopment() && !environment.IsEnvironment("Testing"))
            {
                throw new InvalidOperationException("ConnectionStrings:DefaultConnection must be configured outside Development/Testing.");
            }

            connectionString = "Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=postgres_dev_password;";
        }

        services.AddDbContext<ApplicationIdentityDbContext>(options =>
        {
            options.UseNpgsql(connectionString, b => b.MigrationsHistoryTable("__EFMigrationsHistory", "identity"));
        });

        services.AddSingleton(new IdentityOtpSecurityKeys(
            Hamoola.BuildingBlocks.Security.ConfiguredKeyLoader.ResolveRequiredKey(
                configuration["IdentitySecurity:OtpHmacKey"], "IdentitySecurity:OtpHmacKey"),
            Hamoola.BuildingBlocks.Security.ConfiguredKeyLoader.ResolveRequiredKey(
                configuration["IdentitySecurity:OtpEncryptionKey"], "IdentitySecurity:OtpEncryptionKey"),
            configuration["IdentitySecurity:OtpKeyVersion"] ?? "v1"));

        services.AddSingleton<InMemoryOtpStore>();
        services.AddSingleton<PostgreSqlOtpStore>();
        services.AddSingleton<IOtpStore>(provider => provider.GetRequiredService<PostgreSqlOtpStore>());

        services.AddSingleton<InMemoryVerificationProofStore>();
        services.AddSingleton<PostgreSqlVerificationProofStore>();
        services.AddSingleton<IVerificationProofStore>(provider =>
            provider.GetRequiredService<PostgreSqlVerificationProofStore>());

        services.AddSingleton<InMemoryIdentityUserStore>();
        services.AddSingleton<PostgreSqlIdentityPhoneStore>();
        services.AddSingleton<IIdentityPhoneStore>(provider =>
            provider.GetRequiredService<PostgreSqlIdentityPhoneStore>());

        services.AddSingleton<InMemoryIdentitySessionStore>();
        services.AddSingleton<PostgreSqlIdentitySessionStore>();
        services.AddSingleton<IIdentitySessionStore>(provider =>
            provider.GetRequiredService<PostgreSqlIdentitySessionStore>());

        services.AddSingleton<IIdentityUserOperationLocker, InMemoryIdentityUserOperationLocker>();
        services.AddSingleton<IRefreshTokenOperationTracker, InMemoryRefreshTokenOperationTracker>();
        services.AddSingleton<IIdentityRoleAssignments>(new ConfiguredIdentityRoleAssignments(configuration));
        services.AddSingleton<IIdentityAccessTokenIssuer, IdentityAccessTokenIssuer>();

        services.AddSingleton<InMemoryPasswordRecoveryStore>();
        services.AddSingleton<PostgreSqlPasswordRecoveryStore>();
        services.AddSingleton<IPasswordRecoveryStore>(provider =>
            provider.GetRequiredService<PostgreSqlPasswordRecoveryStore>());

        services.AddSingleton<InMemoryProvisioningRequestStore>();
        services.AddSingleton<PostgreSqlProvisioningRequestStore>();
        services.AddSingleton<IProvisioningRequestStore>(provider =>
            provider.GetRequiredService<PostgreSqlProvisioningRequestStore>());
        services.AddSingleton(new ProvisioningSecurityKey(
            Hamoola.BuildingBlocks.Security.ConfiguredKeyLoader.ResolveRequiredKey(
                configuration["IdentitySecurity:ProvisioningHmacKey"], "IdentitySecurity:ProvisioningHmacKey")));
        services.AddSingleton<IIdentityPhoneNumberValidator, IdentityPhoneNumberValidator>();
        services.AddSingleton<IOtpGenerator, OtpGenerator>();
        if (environment.IsDevelopment())
        {
            services.AddSingleton<IOtpDeliveryProvider, DevelopmentLoggingOtpDeliveryProvider>();
            services.AddScoped<DevelopmentIdentityDataSeeder>();
        }
        else
        {
            services.AddSingleton<IOtpDeliveryProvider, LocalOtpDeliveryProvider>();
        }
        services.AddSingleton<IVerificationProofService, VerificationProofService>();
        services.AddSingleton<IdentityRegistrationOtpService>();
        services.AddSingleton<IIdentityRegistrationOtp>(provider =>
            provider.GetRequiredService<IdentityRegistrationOtpService>());
        services.AddScoped<IPasswordPolicyValidator, IdentityPasswordPolicyValidator>();
        services.AddScoped<IIdentityAccountProvisioning, IdentityAccountProvisioningService>();
        services.AddHostedService<OtpCleanupService>();
        services.AddHostedService<IdentitySessionCleanupService>();
        services.AddHostedService<PasswordRecoveryCleanupService>();

        services.AddScoped<IIdentityService, IdentityService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IPasswordManagementService, PasswordManagementService>();
        services.AddScoped<IAccountSecurityService, AccountSecurityService>();
        services.AddScoped<IUserAccountStatusReader, Services.UserAccountStatusReader>();
        services.AddScoped<Hamoola.BuildingBlocks.Contracts.Governance.IUserAccountGovernanceCoordinator, Services.UserAccountGovernanceCoordinator>();

        return services;
    }

    public static IApplicationBuilder UseIdentitySuspendedAccountEnforcement(this IApplicationBuilder app)
    {
        return app.Use(async (context, next) =>
        {
            if (context.User.Identity?.IsAuthenticated == true)
            {
                var isSuspendedPrincipal =
                    string.Equals(
                        context.User.FindFirst(IdentityAccessTokenClaims.AccountStatus)?.Value,
                        nameof(AccountStatus.Suspended),
                        StringComparison.Ordinal) ||
                    string.Equals(
                        context.User.FindFirst(IdentityAccessTokenClaims.AccessScope)?.Value,
                        IdentityAccessScopes.RestrictedSuspended,
                        StringComparison.Ordinal);

                if (isSuspendedPrincipal)
                {
                    var endpoint = context.GetEndpoint();
                    var allowDuringSuspension = endpoint?.Metadata.GetMetadata<AllowDuringAccountSuspensionAttribute>() is not null;
                    if (!allowDuringSuspension)
                    {
                        context.Response.StatusCode = StatusCodes.Status403Forbidden;
                        context.Response.ContentType = "application/json; charset=utf-8";
                        await context.Response.WriteAsJsonAsync(
                            ApiResponse<object>.Fail(
                                "Account is suspended. Access is restricted to viewing suspension status, submitting an appeal, contacting support, and signing out.",
                                ["ACCOUNT_SUSPENDED"]),
                            context.RequestAborted);
                        return;
                    }
                }
            }

            await next();
        });
    }
}
