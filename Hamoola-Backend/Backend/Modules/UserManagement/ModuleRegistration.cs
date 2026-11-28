using Hamoola.UserManagement.APIs;
using Hamoola.UserManagement.APIs.Endpoints;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Hamoola.UserManagement;

/// <summary>
/// نقطة الدخول والتسجيل المعمارية لموديول إدارة المستخدمين (UserManagement Module).
/// </summary>
public static class ModuleRegistration
{
    public static IServiceCollection RegisterUserManagementModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        return services.AddUserManagementModule(configuration, environment);
    }

    public static IEndpointRouteBuilder MapUserManagementModuleEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapUserManagementEndpoints();
        app.MapProfileApiEndpoints();
        app.MapDraftApiEndpoints();
        app.MapCommercialActivityEndpoints();
        app.MapCompanyLegalFormEndpoints();
        app.MapCommercialMerchantDraftEndpoints();
        app.MapTransportCompanyRegistrationEndpoints();
        app.MapTransportCompanyFoundationEndpoints();
        app.MapTransportCompanyLicenseEndpoints();
        app.MapTransportCompanyDocumentEndpoints();
        app.MapTransportCompanyEligibilityEndpoints();
        return app;
    }
}
