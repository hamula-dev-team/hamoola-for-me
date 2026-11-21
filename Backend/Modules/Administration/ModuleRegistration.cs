using Hamoola.Administration.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Hamoola.Administration;

/// <summary>
/// نقطة الدخول والتسجيل المعمارية لموديول الإدارة والتدقيق (Administration Module).
/// </summary>
public static class ModuleRegistration
{
    public static IServiceCollection RegisterAdministrationModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        return services.AddAdministrationModule(configuration, environment);
    }
}
