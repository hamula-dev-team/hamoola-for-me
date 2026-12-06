using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Hamoola.Support;

/// <summary>
/// نقطة الدخول والتسجيل المعمارية لموديول الدعم والنزاعات (Support Module).
/// </summary>
public static class ModuleRegistration
{
    public static IServiceCollection RegisterSupportModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        // TODO: تسجيل خدمات البنية التحتية وتذاكر الدعم عند تنفيذها
        return services;
    }

    public static IEndpointRouteBuilder MapSupportModuleEndpoints(this IEndpointRouteBuilder app)
    {
        // TODO: تسجيل مسارات الـ Endpoints الخاصة بالدعم والنزاعات عند إنشائها
        return app;
    }
}

