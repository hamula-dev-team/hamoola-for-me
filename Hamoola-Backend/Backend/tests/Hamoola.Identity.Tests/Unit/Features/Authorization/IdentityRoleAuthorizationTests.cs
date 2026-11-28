using System.Security.Claims;
using Hamoola.Identity.APIs;
using Hamoola.Identity.Application;
using Hamoola.Identity.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Authorization.Infrastructure;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.Identity.Tests;

public sealed class IdentityRoleAuthorizationTests
{
    [Fact]
    public void RoleAssignmentsAreReadByUserIdFromConfiguration()
    {
        var userId = Guid.NewGuid();
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                [$"{ConfiguredIdentityRoleAssignments.SectionName}:{userId:D}:0"] = IdentityRoleNames.Admin,
                [$"{ConfiguredIdentityRoleAssignments.SectionName}:{userId:D}:1"] = IdentityRoleNames.VerificationReviewer
            })
            .Build();

        var assignments = new ConfiguredIdentityRoleAssignments(configuration);

        Assert.Equal(
            new[] { IdentityRoleNames.Admin, IdentityRoleNames.VerificationReviewer },
            assignments.GetRoles(userId));
        Assert.Empty(assignments.GetRoles(Guid.NewGuid()));
    }

    [Fact]
    public void RoleAssignmentsRejectUnapprovedRoles()
    {
        var userId = Guid.NewGuid();
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                [$"{ConfiguredIdentityRoleAssignments.SectionName}:{userId:D}:0"] = "PlatformOwner"
            })
            .Build();

        Assert.Throws<InvalidOperationException>(() => new ConfiguredIdentityRoleAssignments(configuration));
    }

    [Fact]
    public async Task IdentityModuleRegistersVerificationReviewerRolePolicyAndClaimType()
    {
        var services = new ServiceCollection();
        var testKey = Convert.ToBase64String(new byte[32]);
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["IdentitySecurity:OtpHmacKey"] = testKey,
                ["IdentitySecurity:OtpEncryptionKey"] = testKey,
                ["IdentitySecurity:ProvisioningHmacKey"] = testKey
            })
            .Build();
        services.AddIdentityModule(configuration, new TestHostEnvironment());
        using var provider = services.BuildServiceProvider();

        var policyProvider = provider.GetRequiredService<IAuthorizationPolicyProvider>();
        var policy = await policyProvider.GetPolicyAsync(IdentityRoleNames.VerificationReviewerPolicy);
        var roleRequirement = Assert.Single(policy!.Requirements.OfType<RolesAuthorizationRequirement>());
        Assert.Contains(IdentityRoleNames.VerificationReviewer, roleRequirement.AllowedRoles);

        var bearerOptions = provider.GetRequiredService<IOptionsMonitor<JwtBearerOptions>>()
            .Get(JwtBearerDefaults.AuthenticationScheme);
        Assert.Equal(ClaimTypes.Role, bearerOptions.TokenValidationParameters.RoleClaimType);
    }

    [Fact]
    public void AdministrativeLoginUsesASeparatePostRoute()
    {
        var method = typeof(AuthController).GetMethod(nameof(AuthController.AdminLogin));

        var post = Assert.IsType<HttpPostAttribute>(method!.GetCustomAttributes(typeof(HttpPostAttribute), inherit: true).Single());
        Assert.Equal("auth/admin/login", post.Template);
    }

    private sealed class TestHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Testing";
        public string ApplicationName { get; set; } = "Hamoola.Identity.Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
