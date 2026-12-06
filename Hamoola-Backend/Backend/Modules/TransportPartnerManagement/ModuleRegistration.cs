using Hamoola.TransportPartnerManagement.APIs.Endpoints;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Hamoola.TransportPartnerManagement;

/// <summary>
/// نقطة الدخول والتسجيل المعمارية لموديول إدارة شركاء النقل (TransportPartnerManagement Module).
/// </summary>
public static class ModuleRegistration
{
    public static IServiceCollection RegisterTransportPartnerManagementModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        return services;
    }

    public static IEndpointRouteBuilder MapTransportPartnerManagementModuleEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapTransportLicenseAuthorityEndpoints();
        app.MapTransportOfficeFoundationEndpoints();
        app.MapTransportOfficeLicenseEndpoints();
        app.MapTransportCompanyRegistrationEndpoints();
        app.MapTransportCompanyFoundationEndpoints();
        app.MapTransportCompanyLicenseEndpoints();
        app.MapTransportCompanyDocumentEndpoints();
        app.MapTransportCompanyEligibilityEndpoints();
        return app;
    }
}
