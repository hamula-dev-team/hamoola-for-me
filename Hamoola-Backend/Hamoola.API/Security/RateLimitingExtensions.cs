using System.Globalization;
using System.Threading.RateLimiting;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Options;
using Microsoft.AspNetCore.RateLimiting;

namespace Hamoola.API.Security;

/// <summary>
/// Registers global IP-partitioned sliding-window rate-limiting policies for authentication endpoints.
/// </summary>
internal static class RateLimitingExtensions
{
    public const string AuthStrictPolicy = "auth-strict";
    public const string AuthRefreshPolicy = "auth-refresh";

    public static IServiceCollection AddHamoolaRateLimiting(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var rateOptions = configuration.GetSection(RateLimitingOptions.SectionName).Get<RateLimitingOptions>()
            ?? new RateLimitingOptions();

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            options.OnRejected = async (context, cancellationToken) =>
            {
                var retryAfterSeconds = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter)
                    ? Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds))
                    : rateOptions.AuthStrictWindowSeconds;

                context.HttpContext.Response.Headers.RetryAfter =
                    retryAfterSeconds.ToString(CultureInfo.InvariantCulture);

                var traceId = EndpointResultMapper.ResolveTraceId(context.HttpContext);
                await context.HttpContext.Response.WriteAsJsonAsync(
                    ApiResponse.Fail(
                        "Common.RateLimit.Exceeded",
                        "Too many requests. Please try again later.",
                        traceId: traceId),
                    cancellationToken: cancellationToken);
            };

            options.AddPolicy(AuthStrictPolicy, httpContext =>
            {
                var partitionKey = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                return RateLimitPartition.GetSlidingWindowLimiter(
                    partitionKey,
                    _ => new SlidingWindowRateLimiterOptions
                    {
                        PermitLimit = rateOptions.AuthStrictPermitLimit,
                        Window = TimeSpan.FromSeconds(rateOptions.AuthStrictWindowSeconds),
                        SegmentsPerWindow = 4,
                        QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                        QueueLimit = 0,
                        AutoReplenishment = true
                    });
            });

            options.AddPolicy(AuthRefreshPolicy, httpContext =>
            {
                var partitionKey = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                return RateLimitPartition.GetSlidingWindowLimiter(
                    partitionKey,
                    _ => new SlidingWindowRateLimiterOptions
                    {
                        PermitLimit = rateOptions.AuthRefreshPermitLimit,
                        Window = TimeSpan.FromSeconds(rateOptions.AuthRefreshWindowSeconds),
                        SegmentsPerWindow = 4,
                        QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                        QueueLimit = 0,
                        AutoReplenishment = true
                    });
            });
        });

        return services;
    }
}
