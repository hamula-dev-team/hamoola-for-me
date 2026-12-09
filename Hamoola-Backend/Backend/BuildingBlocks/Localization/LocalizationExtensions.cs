using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.BuildingBlocks.Localization;

public static class LocalizationExtensions
{
    public static IServiceCollection AddHamoolaLocalization(
        this IServiceCollection services)
    {
        services.AddLocalization();

        return services;
    }
}
