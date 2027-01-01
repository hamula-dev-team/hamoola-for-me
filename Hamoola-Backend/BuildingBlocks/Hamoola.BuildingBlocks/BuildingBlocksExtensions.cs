using System.Globalization;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Execution;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Security;
using Hamoola.BuildingBlocks.Storage;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Localization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Hamoola.BuildingBlocks;

/// <summary>
/// Registers shared infrastructure-agnostic BuildingBlocks primitives (localization, options, actor context, time, JWT issuer, file storage).
/// </summary>
public static class BuildingBlocksExtensions
{
    private static readonly CultureInfo[] SupportedCultures =
    [
        new("en"),
        new("ar")
    ];

    /// <summary>
    /// Configures shared BuildingBlocks services, validated options, <c>en</c>/<c>ar</c> <c>.resx</c> localization, and <see cref="ICurrentActorContext"/>.
    /// </summary>
    public static IServiceCollection AddBuildingBlocks(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddSingleton(TimeProvider.System);
        services.AddLocalization();
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentActorContext, HttpCurrentActorContext>();
        services.AddSingleton<IHamoolaJwtIssuer, HamoolaJwtIssuer>();
        services.AddSingleton<IFileStorageService, LocalDiskFileStorageService>();
        services.TryAddSingleton<IVerificationQueueRealtimeNotifier, NullVerificationQueueRealtimeNotifier>();
        services.TryAddScoped<INotificationPublisher, NullNotificationPublisher>();
        services.TryAddScoped<ICarrierReliabilityReader, NullCarrierReliabilityReader>();
        services.TryAddScoped<ICapacityCommitmentGuard, NullCapacityCommitmentGuard>();
        services.TryAddScoped<IVerificationOperationalEligibilityReader, PermissiveVerificationOperationalEligibilityReader>();
        services.TryAddScoped<IVerificationUserNotifier, NullVerificationUserNotifier>();

        services.AddOptions<FileStorageOptions>()
            .Bind(configuration.GetSection(FileStorageOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<DatabaseOptions>()
            .Bind(configuration.GetSection(DatabaseOptions.SectionName))
            .PostConfigure(options =>
            {
                if (string.IsNullOrWhiteSpace(options.ConnectionString))
                {
                    options.ConnectionString = DatabaseConnectionResolver.Resolve(configuration) ?? string.Empty;
                }
            })
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<JwtOptions>()
            .Bind(configuration.GetSection(JwtOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<RateLimitingOptions>()
            .Bind(configuration.GetSection(RateLimitingOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.Configure<RequestLocalizationOptions>(options =>
        {
            options.DefaultRequestCulture = new RequestCulture("en");
            options.SupportedCultures = SupportedCultures;
            options.SupportedUICultures = SupportedCultures;
            options.RequestCultureProviders =
            [
                new AcceptLanguageHeaderRequestCultureProvider()
            ];
        });

        return services;
    }
}
