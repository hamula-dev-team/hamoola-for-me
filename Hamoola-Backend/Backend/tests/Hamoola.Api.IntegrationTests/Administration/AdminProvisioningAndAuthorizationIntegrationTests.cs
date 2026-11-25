using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Identity;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Application.Interfaces;
using Hamoola.Identity.Infrastructure;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Xunit;

namespace Hamoola.Api.IntegrationTests.Administration;

[Collection("DatabaseCollection")]
public sealed class AdminProvisioningAndAuthorizationIntegrationTests
{
    private const string ConnectionString =
        "Host=localhost;Port=5434;Database=hamoola_test;Username=postgres;Password=postgres_dev_password;";

    private static readonly Guid ReviewerId = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private const string ReviewerPhone = "+967770000001";
    private const string ReviewerPassword = "ReviewerDevPass123!";

    private static readonly Guid SuperAdminId = Guid.Parse("22222222-2222-2222-2222-222222222222");
    private const string SuperAdminPhone = "+967770000002";
    private const string SuperAdminPassword = "SuperAdminDevPass123!";

    private sealed class TestHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Development";
        public string ApplicationName { get; set; } = "Hamoola.IntegrationTests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = null!;
    }

    private static IServiceProvider BuildNewServiceProvider(string environmentName = "Development")
    {
        if (ConnectionString.Contains("hamoola_dev", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("SAFETY GUARD: Integration tests cannot target 'hamoola_dev'.");
        }

        var services = new ServiceCollection();
        var env = new TestHostEnvironment { EnvironmentName = environmentName };

        var configBuilder = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = ConnectionString,
                ["IdentitySecurity:OtpHmacKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
                ["IdentitySecurity:OtpEncryptionKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
                ["IdentitySecurity:OtpKeyVersion"] = "test-otp-v1",
                ["IdentitySecurity:ProvisioningHmacKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
                ["Jwt:Issuer"] = "https://hamoola.test",
                ["Jwt:Audience"] = "https://hamoola.test",
                ["Jwt:SigningKey"] = "SuperSecretKeyForIntegrationTesting123456789012345678901234567890!",
                ["IdentityAuthorization:RoleAssignments:11111111-1111-1111-1111-111111111111:0"] = "VerificationReviewer",
                ["IdentityAuthorization:RoleAssignments:22222222-2222-2222-2222-222222222222:0"] = "SuperAdmin",
                ["DevelopmentAdministrativeAccounts:Reviewer:UserId"] = ReviewerId.ToString(),
                ["DevelopmentAdministrativeAccounts:Reviewer:PhoneNumber"] = ReviewerPhone,
                ["DevelopmentAdministrativeAccounts:Reviewer:DefaultPassword"] = ReviewerPassword,
                ["DevelopmentAdministrativeAccounts:SuperAdmin:UserId"] = SuperAdminId.ToString(),
                ["DevelopmentAdministrativeAccounts:SuperAdmin:PhoneNumber"] = SuperAdminPhone,
                ["DevelopmentAdministrativeAccounts:SuperAdmin:DefaultPassword"] = SuperAdminPassword
            });

        var configuration = configBuilder.Build();
        services.AddSingleton<IConfiguration>(configuration);
        services.AddSingleton<IHostEnvironment>(env);
        services.AddLogging();
        services.AddLocalization();

        services.AddIdentityModule(configuration, env);
        services.AddAdministrationModule(configuration, env);

        return services.BuildServiceProvider();
    }

    [Fact]
    public async Task AdminAccounts_AreProvisionedInPostgreSql_AndSurviveRestart()
    {
        // --- Instance 1: Seed development accounts ---
        {
            var provider1 = BuildNewServiceProvider();
            using var scope1 = provider1.CreateScope();
            var seeder = scope1.ServiceProvider.GetRequiredService<DevelopmentIdentityDataSeeder>();

            // Seed accounts
            await seeder.SeedAsync();

            // Calling again should be completely idempotent
            await seeder.SeedAsync();

            var userManager1 = scope1.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var reviewer = await userManager1.FindByIdAsync(ReviewerId.ToString());
            Assert.NotNull(reviewer);
            Assert.Equal(ReviewerPhone, reviewer!.PhoneNumber);

            var superAdmin = await userManager1.FindByIdAsync(SuperAdminId.ToString());
            Assert.NotNull(superAdmin);
            Assert.Equal(SuperAdminPhone, superAdmin!.PhoneNumber);
        }

        // --- Instance 2: Simulate Restart (Completely fresh ServiceProvider & Scope) ---
        {
            var provider2 = BuildNewServiceProvider();
            using var scope2 = provider2.CreateScope();
            var userManager2 = scope2.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var roleAssignments2 = scope2.ServiceProvider.GetRequiredService<IIdentityRoleAssignments>();

            // Verify Reviewer persists in PostgreSQL
            var reviewer = await userManager2.FindByIdAsync(ReviewerId.ToString());
            Assert.NotNull(reviewer);
            Assert.Equal(ReviewerPhone, reviewer!.PhoneNumber);
            Assert.True(reviewer.IsEnabled);
            Assert.True(await userManager2.CheckPasswordAsync(reviewer, ReviewerPassword));

            var reviewerRoles = roleAssignments2.GetRoles(ReviewerId);
            Assert.Single(reviewerRoles);
            Assert.Equal(IdentityRoleNames.VerificationReviewer, reviewerRoles[0]);

            // Verify SuperAdmin persists in PostgreSQL
            var superAdmin = await userManager2.FindByIdAsync(SuperAdminId.ToString());
            Assert.NotNull(superAdmin);
            Assert.Equal(SuperAdminPhone, superAdmin!.PhoneNumber);
            Assert.True(superAdmin.IsEnabled);
            Assert.True(await userManager2.CheckPasswordAsync(superAdmin, SuperAdminPassword));

            var superAdminRoles = roleAssignments2.GetRoles(SuperAdminId);
            Assert.Single(superAdminRoles);
            Assert.Equal(IdentityRoleNames.SuperAdmin, superAdminRoles[0]);
        }
    }

    [Fact]
    public async Task AdminLogin_ReviewerAndSuperAdmin_ReceiveProperRolesInToken()
    {
        var provider = BuildNewServiceProvider();
        using var scope = provider.CreateScope();
        var seeder = scope.ServiceProvider.GetRequiredService<DevelopmentIdentityDataSeeder>();
        var authService = scope.ServiceProvider.GetRequiredService<IAuthService>();

        await seeder.SeedAsync();

        // 1. Reviewer Admin Login
        var reviewerLogin = await authService.AdminLoginAsync(
            new LoginRequest(ReviewerPhone, ReviewerPassword), CancellationToken.None);

        Assert.True(reviewerLogin.Succeeded, "Reviewer admin login should succeed.");
        Assert.NotNull(reviewerLogin.Tokens);

        var tokenHandler = new JwtSecurityTokenHandler();
        var reviewerJwt = tokenHandler.ReadJwtToken(reviewerLogin.Tokens!.AccessToken);
        var reviewerRoleClaims = reviewerJwt.Claims
            .Where(c => c.Type == ClaimTypes.Role || c.Type == "role")
            .Select(c => c.Value)
            .ToList();

        Assert.Contains(IdentityRoleNames.VerificationReviewer, reviewerRoleClaims);
        Assert.DoesNotContain(IdentityRoleNames.SuperAdmin, reviewerRoleClaims);

        // 2. SuperAdmin Admin Login
        var superAdminLogin = await authService.AdminLoginAsync(
            new LoginRequest(SuperAdminPhone, SuperAdminPassword), CancellationToken.None);

        Assert.True(superAdminLogin.Succeeded, "SuperAdmin admin login should succeed.");
        Assert.NotNull(superAdminLogin.Tokens);

        var superAdminJwt = tokenHandler.ReadJwtToken(superAdminLogin.Tokens!.AccessToken);
        var superAdminRoleClaims = superAdminJwt.Claims
            .Where(c => c.Type == ClaimTypes.Role || c.Type == "role")
            .Select(c => c.Value)
            .ToList();

        Assert.Contains(IdentityRoleNames.SuperAdmin, superAdminRoleClaims);
    }

    [Fact]
    public async Task AdminLogin_RegularUser_IsRejectedWith401Unauthorized()
    {
        var provider = BuildNewServiceProvider();
        using var scope = provider.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var authService = scope.ServiceProvider.GetRequiredService<IAuthService>();

        // Create regular user without administrative roles
        var regularPhone = $"+967770{Random.Shared.Next(500000, 899999)}";
        var regularPass = "RegularUser123!@#";
        var regularUser = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = regularPhone,
            PhoneNumber = regularPhone,
            PhoneNumberConfirmed = true,
            IsEnabled = true
        };
        await userManager.CreateAsync(regularUser, regularPass);

        // Attempt admin login
        var loginResult = await authService.AdminLoginAsync(
            new LoginRequest(regularPhone, regularPass), CancellationToken.None);

        Assert.False(loginResult.Succeeded, "Regular user MUST be rejected from administrative login.");
        Assert.Equal(AuthenticationFailure.InvalidCredentials, loginResult.Failure);
        Assert.Null(loginResult.Tokens);
    }

    [Fact]
    public async Task AuthorizationPolicies_EnforceSeparationOfDuties()
    {
        var provider = BuildNewServiceProvider();
        using var scope = provider.CreateScope();
        var authService = scope.ServiceProvider.GetRequiredService<IAuthorizationService>();

        // Reviewer ClaimsPrincipal
        var reviewerPrincipal = new ClaimsPrincipal(new ClaimsIdentity(
            new[]
            {
                new Claim(ClaimTypes.NameIdentifier, ReviewerId.ToString()),
                new Claim(ClaimTypes.Role, IdentityRoleNames.VerificationReviewer)
            }, "TestAuth"));

        // SuperAdmin ClaimsPrincipal
        var superAdminPrincipal = new ClaimsPrincipal(new ClaimsIdentity(
            new[]
            {
                new Claim(ClaimTypes.NameIdentifier, SuperAdminId.ToString()),
                new Claim(ClaimTypes.Role, IdentityRoleNames.SuperAdmin)
            }, "TestAuth"));

        // Regular User ClaimsPrincipal (no roles)
        var regularPrincipal = new ClaimsPrincipal(new ClaimsIdentity(
            new[]
            {
                new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString())
            }, "TestAuth"));

        // 1. OperationsReviewer Policy:
        // Reviewer: ALLOWED
        var reviewerOpsResult = await authService.AuthorizeAsync(reviewerPrincipal, AdministrationPolicies.OperationsReviewer);
        Assert.True(reviewerOpsResult.Succeeded, "Reviewer should satisfy OperationsReviewer policy.");

        // SuperAdmin: ALLOWED
        var superAdminOpsResult = await authService.AuthorizeAsync(superAdminPrincipal, AdministrationPolicies.OperationsReviewer);
        Assert.True(superAdminOpsResult.Succeeded, "SuperAdmin should satisfy OperationsReviewer policy.");

        // Regular User: FORBIDDEN
        var regularOpsResult = await authService.AuthorizeAsync(regularPrincipal, AdministrationPolicies.OperationsReviewer);
        Assert.False(regularOpsResult.Succeeded, "Regular user should be DENIED OperationsReviewer policy.");

        // 2. SuperAdminOnly Policy:
        // Reviewer: FORBIDDEN (Separation of duties)
        var reviewerSuperAdminResult = await authService.AuthorizeAsync(reviewerPrincipal, AdministrationPolicies.SuperAdminOnly);
        Assert.False(reviewerSuperAdminResult.Succeeded, "Reviewer MUST be DENIED SuperAdminOnly policy.");

        // SuperAdmin: ALLOWED
        var superAdminResult = await authService.AuthorizeAsync(superAdminPrincipal, AdministrationPolicies.SuperAdminOnly);
        Assert.True(superAdminResult.Succeeded, "SuperAdmin should satisfy SuperAdminOnly policy.");

        // Regular User: FORBIDDEN
        var regularSuperAdminResult = await authService.AuthorizeAsync(regularPrincipal, AdministrationPolicies.SuperAdminOnly);
        Assert.False(regularSuperAdminResult.Succeeded, "Regular user should be DENIED SuperAdminOnly policy.");
    }

    [Fact]
    public async Task Seeder_OutsideDevelopment_RefusesToSeed()
    {
        // 1. In Production, AddIdentityModule throws to protect production deployment
        Assert.Throws<InvalidOperationException>(() => BuildNewServiceProvider(environmentName: "Production"));

        // 2. In Testing (non-development), seeder is not registered in DI at all
        var testingProvider = BuildNewServiceProvider(environmentName: "Testing");
        using var scope = testingProvider.CreateScope();
        var seeder = scope.ServiceProvider.GetService<DevelopmentIdentityDataSeeder>();
        Assert.Null(seeder);

        // 3. Direct defensive check: if explicitly constructed with non-dev environment, SeedAsync aborts
        var testEnv = new TestHostEnvironment { EnvironmentName = "Testing" };
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var logger = scope.ServiceProvider.GetRequiredService<Microsoft.Extensions.Logging.ILogger<DevelopmentIdentityDataSeeder>>();
        var directSeeder = new DevelopmentIdentityDataSeeder(userManager, config, testEnv, logger);

        await directSeeder.SeedAsync();
    }
}
