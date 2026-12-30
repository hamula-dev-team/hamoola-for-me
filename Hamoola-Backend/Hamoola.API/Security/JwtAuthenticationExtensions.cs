using System.Text;
using Hamoola.API.Realtime;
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
                    OnMessageReceived = context =>
                    {
                        var accessToken = context.Request.Query["access_token"];
                        if (!string.IsNullOrEmpty(accessToken) &&
                            context.HttpContext.Request.Path.StartsWithSegments("/hubs", StringComparison.OrdinalIgnoreCase))
                        {
                            context.Token = accessToken;
                        }

                        return Task.CompletedTask;
                    },
                    OnTokenValidated = async context =>
                    {
                        var purpose = context.Principal?.FindFirst(HamoolaAuthConstants.TokenPurposeClaim)?.Value;
                        var isOperationalAccess =
                            string.Equals(purpose, HamoolaAuthConstants.AccessTokenPurpose, StringComparison.Ordinal) ||
                            string.Equals(purpose, HamoolaAuthConstants.AdminAccessTokenPurpose, StringComparison.Ordinal);

                        if (!isOperationalAccess)
                        {
                            context.Fail("Operational access token purpose is required.");
                            return;
                        }

                        var validator = context.HttpContext.RequestServices.GetRequiredService<RealtimeTokenSecurityValidator>();
                        var result = await validator.ValidateAsync(context.Principal!, context.HttpContext.RequestAborted);
                        if (!result.IsValid)
                        {
                            if (!string.IsNullOrWhiteSpace(result.ErrorCode))
                            {
                                context.HttpContext.Items[HamoolaAuthConstants.AuthErrorCodeItemKey] = result.ErrorCode;
                            }

                            context.Fail(result.FailureReason ?? "Token security validation failed.");
                        }
                    },
                    OnAuthenticationFailed = context =>
                    {
                        if (context.Exception is SecurityTokenExpiredException)
                        {
                            context.HttpContext.Items[HamoolaAuthConstants.AuthErrorCodeItemKey] =
                                HamoolaAuthConstants.ErrorCodeTokenExpired;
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
                        var code = context.HttpContext.Items.TryGetValue(HamoolaAuthConstants.AuthErrorCodeItemKey, out var rawCode) &&
                                   rawCode is string errorCode && !string.IsNullOrWhiteSpace(errorCode)
                            ? errorCode
                            : "Common.Auth.Unauthorized";

                        var isForbiddenCode =
                            string.Equals(code, HamoolaAuthConstants.ErrorCodeDeviceUntrusted, StringComparison.Ordinal) ||
                            string.Equals(code, HamoolaAuthConstants.ErrorCodeAccountLocked, StringComparison.Ordinal) ||
                            string.Equals(code, HamoolaAuthConstants.ErrorCodePortalSuspended, StringComparison.Ordinal) ||
                            string.Equals(code, HamoolaAuthConstants.ErrorCodePermissionDenied, StringComparison.Ordinal);

                        context.Response.StatusCode = isForbiddenCode
                            ? StatusCodes.Status403Forbidden
                            : StatusCodes.Status401Unauthorized;

                        var localizer = context.HttpContext.RequestServices.GetService<IStringLocalizer<SharedResource>>();
                        var fallbackKey = isForbiddenCode ? "Common.Auth.Forbidden" : "Common.Auth.Unauthorized";
                        var message = ResolveAuthMessage(localizer, code, fallbackKey);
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
                        var code = context.HttpContext.Items.TryGetValue(HamoolaAuthConstants.AuthErrorCodeItemKey, out var rawCode) &&
                                   rawCode is string errorCode && !string.IsNullOrWhiteSpace(errorCode)
                            ? errorCode
                            : HamoolaAuthConstants.ErrorCodePermissionDenied;

                        var localizer = context.HttpContext.RequestServices.GetService<IStringLocalizer<SharedResource>>();
                        var message = ResolveAuthMessage(localizer, code, "Common.Auth.Forbidden");
                        var traceId = EndpointResultMapper.ResolveTraceId(context.HttpContext);

                        await context.Response.WriteAsJsonAsync(
                            ApiResponse.Fail(code, message, traceId: traceId),
                            cancellationToken: context.HttpContext.RequestAborted);
                    }
                };
            });

        return services;
    }

    private static string ResolveAuthMessage(
        IStringLocalizer<SharedResource>? localizer,
        string code,
        string fallbackKey)
    {
        if (localizer is null)
        {
            return code;
        }

        var localized = localizer[code];
        if (!localized.ResourceNotFound)
        {
            return localized.Value;
        }

        var fallback = localizer[fallbackKey];
        return !fallback.ResourceNotFound ? fallback.Value : code;
    }
}
