using System.Globalization;
using System.Reflection;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Localization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.BuildingBlocks;

/// <summary>
/// Registers shared infrastructure-agnostic BuildingBlocks primitives (localization, options, time).
/// </summary>
public static class BuildingBlocksExtensions
{
    private static readonly CultureInfo[] SupportedCultures =
    [
        new("ar"),
        new("en")
    ];

    public static IServiceCollection AddBuildingBlocks(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<ILocalizationCatalog, JsonLocalizationCatalog>();
        services.AddSingleton<IHamoolaJwtIssuer, HamoolaJwtIssuer>();

        services.AddOptions<DatabaseOptions>()
            .Bind(configuration.GetSection(DatabaseOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<JwtOptions>()
            .Bind(configuration.GetSection(JwtOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.Configure<RequestLocalizationOptions>(options =>
        {
            options.DefaultRequestCulture = new RequestCulture("ar");
            options.SupportedCultures = SupportedCultures;
            options.SupportedUICultures = SupportedCultures;
            options.RequestCultureProviders =
            [
                new AcceptLanguageHeaderRequestCultureProvider()
            ];
        });

        return services;
    }

    public static IServiceCollection AddLocalizationResourceAssembly(
        this IServiceCollection services,
        Assembly assembly)
    {
        services.AddSingleton(new LocalizationResourceSource(assembly));
        return services;
    }
}
