using System.IdentityModel.Tokens.Jwt;
using System.Text;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Hamoola.API.Security;

internal static class JwtAuthenticationExtensions
{
    public static IServiceCollection AddHamoolaJwtAuthentication(this IServiceCollection services)
    {
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer();

        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<JwtOptions>>((jwtBearerOptions, jwtOptions) =>
            {
                var opts = jwtOptions.Value;
                var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(opts.SigningKey));

                jwtBearerOptions.MapInboundClaims = false;
                jwtBearerOptions.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = opts.Issuer,
                    ValidateAudience = true,
                    ValidAudience = opts.Audience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = key,
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromSeconds(15),
                    NameClaimType = JwtRegisteredClaimNames.Sub,
                    RoleClaimType = "role"
                };

                jwtBearerOptions.Events = new JwtBearerEvents
                {
                    OnTokenValidated = context =>
                    {
                        var purpose = context.Principal?.FindFirst(HamoolaAuthConstants.TokenPurposeClaim)?.Value;
                        var isOperationalAccess =
                            string.Equals(purpose, HamoolaAuthConstants.AccessTokenPurpose, StringComparison.Ordinal) ||
                            string.Equals(purpose, HamoolaAuthConstants.AdminAccessTokenPurpose, StringComparison.Ordinal);

                        if (!isOperationalAccess)
                        {
                            context.Fail("Operational access token purpose is required.");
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

                        var path = context.Request.Path.Value ?? string.Empty;
                        var code = path.StartsWith("/api/v1/administration", StringComparison.OrdinalIgnoreCase)
                            ? "Administration.Auth.Me.Unauthorized"
                            : path.StartsWith("/api/v1/identity", StringComparison.OrdinalIgnoreCase)
                                ? "Identity.Auth.Me.Unauthorized"
                                : "Common.Unauthorized";

                        var catalog = context.HttpContext.RequestServices.GetService<ILocalizationCatalog>();
                        var message = catalog?.Resolve(code, fallbackCode: "Common.Unauthorized") ?? code;

                        await context.Response.WriteAsJsonAsync(
                            ApiResponse.Fail(code, message),
                            cancellationToken: context.HttpContext.RequestAborted);
                    },
                    OnForbidden = async context =>
                    {
                        if (context.Response.HasStarted)
                        {
                            return;
                        }

                        context.Response.StatusCode = StatusCodes.Status403Forbidden;
                        var catalog = context.HttpContext.RequestServices.GetService<ILocalizationCatalog>();
                        const string code = "Common.Forbidden";
                        var message = catalog?.Resolve(code) ?? code;

                        await context.Response.WriteAsJsonAsync(
                            ApiResponse.Fail(code, message),
                            cancellationToken: context.HttpContext.RequestAborted);
                    }
                };
            });

        return services;
    }
}
