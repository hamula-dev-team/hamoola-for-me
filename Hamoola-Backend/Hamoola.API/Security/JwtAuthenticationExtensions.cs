using System.Text;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Localization;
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
                    NameClaimType = HamoolaAuthConstants.SubjectClaim,
                    RoleClaimType = HamoolaAuthConstants.RoleClaim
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

                        var localizer = context.HttpContext.RequestServices.GetService<IStringLocalizer<SharedResource>>();
                        const string code = "Common.Auth.Unauthorized";
                        var localized = localizer?[code];
                        var message = localized is { ResourceNotFound: false } ? localized.Value : code;
                        var traceId = EndpointResultMapper.ResolveTraceId(context.HttpContext);

                        await context.Response.WriteAsJsonAsync(
                            ApiResponse.Fail(code, message, traceId: traceId),
                            cancellationToken: context.HttpContext.RequestAborted);
                    },
                    OnForbidden = async context =>
                    {
                        if (context.Response.HasStarted)
                        {
                            return;
                        }

                        context.Response.StatusCode = StatusCodes.Status403Forbidden;
                        var localizer = context.HttpContext.RequestServices.GetService<IStringLocalizer<SharedResource>>();
                        const string code = "Common.Auth.Forbidden";
                        var localized = localizer?[code];
                        var message = localized is { ResourceNotFound: false } ? localized.Value : code;
                        var traceId = EndpointResultMapper.ResolveTraceId(context.HttpContext);

                        await context.Response.WriteAsJsonAsync(
                            ApiResponse.Fail(code, message, traceId: traceId),
                            cancellationToken: context.HttpContext.RequestAborted);
                    }
                };
            });

        return services;
    }
}
