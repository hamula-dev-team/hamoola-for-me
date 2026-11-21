using Hamoola.Identity.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Hamoola.Identity;

/// <summary>
/// نقطة الدخول والتسجيل المعمارية لموديول الهوية والمصادقة (Identity Module).
/// </summary>
public static class ModuleRegistration
{
    public static IServiceCollection RegisterIdentityModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        return services.AddIdentityModule(configuration, environment);
    }
}
