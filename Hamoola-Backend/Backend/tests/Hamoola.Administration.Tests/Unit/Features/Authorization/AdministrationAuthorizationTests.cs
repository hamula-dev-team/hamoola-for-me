using Hamoola.Administration.APIs;
using Hamoola.Administration.Infrastructure;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Authorization.Infrastructure;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Administration.Tests;

public sealed class AdministrationAuthorizationTests
{
    [Fact]
    public async Task AddAdministrationModule_RegistersRequiredAuthorizationPolicies()
    {
        var services = new ServiceCollection();
        var configuration = new ConfigurationBuilder().Build();
        services.AddAdministrationModule(configuration, new TestHostEnvironment());
        using var provider = services.BuildServiceProvider();

        var policyProvider = provider.GetRequiredService<IAuthorizationPolicyProvider>();

        // 1. SuperAdminOnly Policy
        var superAdminPolicy = await policyProvider.GetPolicyAsync(AdministrationPolicies.SuperAdminOnly);
        Assert.NotNull(superAdminPolicy);
        var superAdminRequirement = Assert.Single(superAdminPolicy.Requirements.OfType<RolesAuthorizationRequirement>());
        Assert.Contains(AdministrationRoleNames.SuperAdmin, superAdminRequirement.AllowedRoles);
        Assert.DoesNotContain(AdministrationRoleNames.Admin, superAdminRequirement.AllowedRoles);

        // 2. AdminOnly Policy
        var adminPolicy = await policyProvider.GetPolicyAsync(AdministrationPolicies.AdminOnly);
        Assert.NotNull(adminPolicy);
        var adminRequirement = Assert.Single(adminPolicy.Requirements.OfType<RolesAuthorizationRequirement>());
        Assert.Contains(AdministrationRoleNames.SuperAdmin, adminRequirement.AllowedRoles);
        Assert.Contains(AdministrationRoleNames.Admin, adminRequirement.AllowedRoles);

        // 3. OperationsReviewer Policy
        var opsPolicy = await policyProvider.GetPolicyAsync(AdministrationPolicies.OperationsReviewer);
        Assert.NotNull(opsPolicy);
        var opsRequirement = Assert.Single(opsPolicy.Requirements.OfType<RolesAuthorizationRequirement>());
        Assert.Contains(AdministrationRoleNames.SuperAdmin, opsRequirement.AllowedRoles);
        Assert.Contains(AdministrationRoleNames.Admin, opsRequirement.AllowedRoles);
        Assert.Contains(AdministrationRoleNames.VerificationReviewer, opsRequirement.AllowedRoles);
    }

    [Fact]
    public void AdminAuditController_HasCorrectRouteAndAuthorizationPolicies()
    {
        var controllerType = typeof(AdminAuditController);

        var routeAttr = Assert.IsType<RouteAttribute>(
            controllerType.GetCustomAttributes(typeof(RouteAttribute), inherit: false).Single());
        Assert.Equal("api/administration/audit", routeAttr.Template);

        // QueryLogs requires AdminOnly policy
        var queryLogsMethod = controllerType.GetMethod(nameof(AdminAuditController.QueryLogs));
        var queryAuth = Assert.IsType<AuthorizeAttribute>(
            queryLogsMethod!.GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true).Single());
        Assert.Equal(AdministrationPolicies.AdminOnly, queryAuth.Policy);

        // GetLogById requires AdminOnly policy
        var getByIdMethod = controllerType.GetMethod(nameof(AdminAuditController.GetLogById));
        var getByIdAuth = Assert.IsType<AuthorizeAttribute>(
            getByIdMethod!.GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true).Single());
        Assert.Equal(AdministrationPolicies.AdminOnly, getByIdAuth.Policy);

        // RecordAuditLog requires OperationsReviewer policy
        var recordMethod = controllerType.GetMethod(nameof(AdminAuditController.RecordAuditLog));
        var recordAuth = Assert.IsType<AuthorizeAttribute>(
            recordMethod!.GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true).Single());
        Assert.Equal(AdministrationPolicies.OperationsReviewer, recordAuth.Policy);

        // GetSummary requires AdminOnly policy
        var summaryMethod = controllerType.GetMethod(nameof(AdminAuditController.GetSummary));
        var summaryAuth = Assert.IsType<AuthorizeAttribute>(
            summaryMethod!.GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true).Single());
        Assert.Equal(AdministrationPolicies.AdminOnly, summaryAuth.Policy);
    }

    [Fact]
    public void AdministrationStatusController_HasCorrectRouteAndAuthorizationPolicies()
    {
        var controllerType = typeof(AdministrationStatusController);

        var routeAttr = Assert.IsType<RouteAttribute>(
            controllerType.GetCustomAttributes(typeof(RouteAttribute), inherit: false).Single());
        Assert.Equal("api/administration/status", routeAttr.Template);

        // GetStatusSummary requires AdminOnly policy
        var summaryMethod = controllerType.GetMethod(nameof(AdministrationStatusController.GetStatusSummary));
        var summaryAuth = Assert.IsType<AuthorizeAttribute>(
            summaryMethod!.GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true).Single());
        Assert.Equal(AdministrationPolicies.AdminOnly, summaryAuth.Policy);

        // HealthCheck allows anonymous
        var healthMethod = controllerType.GetMethod(nameof(AdministrationStatusController.HealthCheck));
        Assert.NotEmpty(healthMethod!.GetCustomAttributes(typeof(AllowAnonymousAttribute), inherit: true));

        // GetAllSettings requires AdminOnly policy
        var settingsMethod = controllerType.GetMethod(nameof(AdministrationStatusController.GetAllSettings));
        var settingsAuth = Assert.IsType<AuthorizeAttribute>(
            settingsMethod!.GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true).Single());
        Assert.Equal(AdministrationPolicies.AdminOnly, settingsAuth.Policy);

        // UpdateSetting requires SuperAdminOnly policy
        var updateMethod = controllerType.GetMethod(nameof(AdministrationStatusController.UpdateSetting));
        var updateAuth = Assert.IsType<AuthorizeAttribute>(
            updateMethod!.GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true).Single());
        Assert.Equal(AdministrationPolicies.SuperAdminOnly, updateAuth.Policy);
    }
}
