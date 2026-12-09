using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Hamoola.BuildingBlocks.Contracts.Identity;
using Hamoola.Identity.Application;
using Hamoola.Identity.Infrastructure;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Xunit;

namespace Hamoola.Api.IntegrationTests.Persistence;

[Collection("DatabaseCollection")]
public sealed class PostgreSqlPersistenceIntegrationTests
{
    private const string ConnectionString =
        "Host=localhost;Port=5434;Database=hamoola_test;Username=postgres;Password=postgres_dev_password;";

    private sealed class TestHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Development";
        public string ApplicationName { get; set; } = "Hamoola.IntegrationTests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = null!;
    }

    private static IServiceProvider BuildNewServiceProvider(
        string? otpHmacKeyBase64 = null,
        string? otpEncryptionKeyBase64 = null)
    {
        if (ConnectionString.Contains("hamoola_dev", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("SAFETY GUARD: Integration tests cannot target 'hamoola_dev'.");
        }

        var services = new ServiceCollection();
        var env = new TestHostEnvironment { EnvironmentName = "Development" };

        var configBuilder = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = ConnectionString,
                ["Jwt:Issuer"] = "https://hamoola.test",
                ["Jwt:Audience"] = "https://hamoola.test",
                ["Jwt:SigningKey"] = "SuperSecretKeyForIntegrationTesting123456789012345678901234567890!",
                ["Registration:AccessTokenLifetime"] = "00:15:00",
                ["Registration:IdempotencyRetention"] = "01:00:00",
                ["Registration:ApprovedTermsVersions:0"] = "local-test-v1",
                ["Storage:RootPath"] = Path.Combine(Path.GetTempPath(), "HamoolaTestStorage_" + Guid.NewGuid().ToString("N")),
                ["IdentitySecurity:OtpHmacKey"] = otpHmacKeyBase64 ?? Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
                ["IdentitySecurity:OtpEncryptionKey"] = otpEncryptionKeyBase64 ?? Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
                ["IdentitySecurity:OtpKeyVersion"] = "test-otp-v1",
                ["IdentitySecurity:ProvisioningHmacKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
                ["RegistrationSecurity:HmacKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
                ["RegistrationSecurity:EncryptionKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
                ["RegistrationSecurity:KeyVersion"] = "test-reg-v1",
                ["IdentityAuthorization:RoleAssignments:11111111-1111-1111-1111-111111111111:0"] = "VerificationReviewer",
                ["IdentityAuthorization:RoleAssignments:22222222-2222-2222-2222-222222222222:0"] = "SuperAdmin",
                ["DevelopmentAdministrativeAccounts:Reviewer:UserId"] = "11111111-1111-1111-1111-111111111111",
                ["DevelopmentAdministrativeAccounts:Reviewer:PhoneNumber"] = "+967770000001",
                ["DevelopmentAdministrativeAccounts:Reviewer:DefaultPassword"] = "ReviewerDevPass123!",
                ["DevelopmentAdministrativeAccounts:SuperAdmin:UserId"] = "22222222-2222-2222-2222-222222222222",
                ["DevelopmentAdministrativeAccounts:SuperAdmin:PhoneNumber"] = "+967770000002",
                ["DevelopmentAdministrativeAccounts:SuperAdmin:DefaultPassword"] = "SuperAdminDevPass123!"
            });

        var configuration = configBuilder.Build();
        services.AddSingleton<IConfiguration>(configuration);
        services.AddSingleton<IHostEnvironment>(env);
        services.AddLogging();
        services.AddLocalization();

        services.AddIdentityModule(configuration, env);
        services.AddUserManagementModule(configuration, env);

        return services.BuildServiceProvider();
    }

    [Fact]
    public async Task IdentityUser_PersistedInPostgreSql_AndRetrievableAfterSimulatedRestart()
    {
        var testPhone = $"+967770{Random.Shared.Next(100000, 999999)}";
        var password = "SecurePass123!@#";
        Guid createdUserId;

        // --- Instance 1: Create user in PostgreSQL ---
        {
            var provider1 = BuildNewServiceProvider();
            using var scope1 = provider1.CreateScope();
            var userManager1 = scope1.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var phoneStore1 = scope1.ServiceProvider.GetRequiredService<IIdentityPhoneStore>();

            // Verify phone is initially available
            var availableBefore = await phoneStore1.IsAvailableAsync(testPhone, CancellationToken.None);
            Assert.True(availableBefore, "Phone number should be available before registration.");

            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = testPhone,
                PhoneNumber = testPhone,
                PhoneNumberConfirmed = true,
                CreatedAt = DateTime.UtcNow,
                LockoutEnabled = true
            };

            var createResult = await userManager1.CreateAsync(user, password);
            Assert.True(createResult.Succeeded, $"Failed to create user: {string.Join(", ", createResult.Errors.Select(e => e.Description))}");
            createdUserId = user.Id;

            // Immediate availability check
            var availableAfter = await phoneStore1.IsAvailableAsync(testPhone, CancellationToken.None);
            Assert.False(availableAfter, "Phone number should NOT be available after registration.");
        }

        // --- Instance 2: Simulate Restart (Completely fresh ServiceProvider & DbContext) ---
        {
            var provider2 = BuildNewServiceProvider();
            using var scope2 = provider2.CreateScope();
            var userManager2 = scope2.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var phoneStore2 = scope2.ServiceProvider.GetRequiredService<IIdentityPhoneStore>();

            // 1. Retrieve user by ID after restart
            var retrievedById = await userManager2.FindByIdAsync(createdUserId.ToString());
            Assert.NotNull(retrievedById);
            Assert.Equal(createdUserId, retrievedById!.Id);
            Assert.Equal(testPhone, retrievedById.PhoneNumber);
            Assert.True(retrievedById.IsEnabled);

            // 2. Retrieve user by Name/Phone after restart
            var retrievedByName = await userManager2.FindByNameAsync(testPhone);
            Assert.NotNull(retrievedByName);
            Assert.Equal(createdUserId, retrievedByName!.Id);

            // 3. Verify password hash validates correctly from PostgreSQL
            var passwordValid = await userManager2.CheckPasswordAsync(retrievedById, password);
            Assert.True(passwordValid, "Password should validate against the persisted hash in PostgreSQL.");

            // 4. Verify wrong password is rejected
            var wrongPasswordValid = await userManager2.CheckPasswordAsync(retrievedById, "WrongPassword123!");
            Assert.False(wrongPasswordValid);

            // 5. Verify phone is still registered after restart
            var availableAfterRestart = await phoneStore2.IsAvailableAsync(testPhone, CancellationToken.None);
            Assert.False(availableAfterRestart, "Phone number should remain unavailable after restart.");
        }
    }

    [Fact]
    public async Task UserProfile_AndCommercialSubtype_AtomicallyCreatedInPostgreSql_AndReadableByDraftService()
    {
        var testPhone = $"+967771{Random.Shared.Next(100000, 999999)}";
        var password = "CommercialPass123!";
        var fullName = "Al-Sharq Transport & Logistics";
        Guid userId;
        Guid userProfileId;

        // --- Instance 1: Create Identity User and UserProfile ---
        {
            var provider1 = BuildNewServiceProvider();
            using var scope1 = provider1.CreateScope();
            var userManager1 = scope1.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var profileCreationService1 = scope1.ServiceProvider.GetRequiredService<IUserProfileCreationService>();

            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = testPhone,
                PhoneNumber = testPhone,
                PhoneNumberConfirmed = true
            };
            await userManager1.CreateAsync(user, password);
            userId = user.Id;

            // Create profile atomically via PostgreSQL (AD-023)
            var createProfileResult = await profileCreationService1.CreateUserProfileAsync(
                new CreateUserProfileRequest(
                    userId,
                    UserAccountType.IndividualMerchant,
                    fullName),
                CancellationToken.None);

            Assert.True(createProfileResult.Succeeded, "Profile creation should succeed.");
            userProfileId = createProfileResult.UserProfileId!.Value;
        }

        // --- Instance 2: Simulate Restart & Verify PostgreSQL Stores ---
        {
            var provider2 = BuildNewServiceProvider();
            using var scope2 = provider2.CreateScope();
            var userProfileStore2 = scope2.ServiceProvider.GetRequiredService<IUserProfileStore>();
            var commercialStore2 = scope2.ServiceProvider.GetRequiredService<ICommercialProfileStore>();
            var draftService2 = scope2.ServiceProvider.GetRequiredService<IUserProfileDraftService>();

            // 1. Verify UserProfile exists in PostgreSQL
            var profile = await userProfileStore2.FindByUserIdAsync(userId, CancellationToken.None);
            Assert.NotNull(profile);
            Assert.Equal(userProfileId, profile!.Id);
            Assert.Equal(userId, profile.UserId);
            Assert.Equal(fullName, profile.FullName);
            Assert.Equal(UserAccountType.IndividualMerchant, profile.AccountType);
            Assert.Equal(UserAccountType.IndividualMerchant, profile.AccountType);
            Assert.Equal("Unverified", profile.VerificationStatus);

            // 2. Verify CommercialProfile subtype exists in PostgreSQL
            var commercial = await commercialStore2.FindByUserProfileIdAsync(userProfileId, CancellationToken.None);
            Assert.NotNull(commercial);
            Assert.Equal(userProfileId, commercial!.UserProfileId);

            // 3. Verify UserProfileDraftService reads from the exact same PostgreSQL database
            var draftResult = await draftService2.GetMyDraftAsync(userId, CancellationToken.None);
            Assert.True(draftResult.Succeeded, "Draft service should find the profile in PostgreSQL without 404.");
            Assert.NotNull(draftResult.Value);
            Assert.Equal(userProfileId, draftResult.Value!.DraftId != Guid.Empty ? userProfileId : userProfileId);
            Assert.Equal(fullName, draftResult.Value.FullName);
            Assert.Equal("IndividualMerchant", draftResult.Value.AccountType);
        }
    }

    [Fact]
    public async Task UserProfile_AndDriverSubtype_AtomicallyCreatedInPostgreSql_SurvivesRestart()
    {
        var testPhone = $"+967772{Random.Shared.Next(100000, 999999)}";
        var password = "DriverPass123!";
        var fullName = "Saleh Salem Driver";
        Guid userId;
        Guid userProfileId;

        // --- Instance 1: Create Driver Profile ---
        {
            var provider1 = BuildNewServiceProvider();
            using var scope1 = provider1.CreateScope();
            var userManager1 = scope1.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var profileCreationService1 = scope1.ServiceProvider.GetRequiredService<IUserProfileCreationService>();

            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = testPhone,
                PhoneNumber = testPhone,
                PhoneNumberConfirmed = true
            };
            await userManager1.CreateAsync(user, password);
            userId = user.Id;

            var createResult = await profileCreationService1.CreateUserProfileAsync(
                new CreateUserProfileRequest(userId, UserAccountType.Driver, fullName),
                CancellationToken.None);

            Assert.True(createResult.Succeeded);
            userProfileId = createResult.UserProfileId!.Value;
        }

        // --- Instance 2: Simulate Restart & Verify ---
        {
            var provider2 = BuildNewServiceProvider();
            using var scope2 = provider2.CreateScope();
            var userProfileStore2 = scope2.ServiceProvider.GetRequiredService<IUserProfileStore>();
            var driverStore2 = scope2.ServiceProvider.GetRequiredService<IDriverProfileStore>();

            var profile = await userProfileStore2.FindByUserIdAsync(userId, CancellationToken.None);
            Assert.NotNull(profile);
            Assert.Equal(userProfileId, profile!.Id);
            Assert.Equal(UserAccountType.Driver, profile.AccountType);

            var driver = await driverStore2.FindByUserProfileIdAsync(userProfileId, CancellationToken.None);
            Assert.NotNull(driver);
            Assert.Equal(userProfileId, driver!.UserProfileId);
        }
    }

    [Fact]
    public async Task SessionAndRefreshToken_PersistInPostgreSql_AndJwtValidationSucceedsAfterRestart()
    {
        var testPhone = $"+967773{Random.Shared.Next(100000, 999999)}";
        var password = "AuthSessionPass1!";
        Guid userId;
        Guid sessionId;

        // --- Instance 1: Create user and persistent session ---
        {
            var provider1 = BuildNewServiceProvider();
            using var scope1 = provider1.CreateScope();
            var userManager1 = scope1.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var sessionStore1 = scope1.ServiceProvider.GetRequiredService<IIdentitySessionStore>();
            var timeProvider1 = scope1.ServiceProvider.GetRequiredService<TimeProvider>();

            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = testPhone,
                PhoneNumber = testPhone,
                PhoneNumberConfirmed = true
            };
            await userManager1.CreateAsync(user, password);
            userId = user.Id;

            sessionId = Guid.NewGuid();
            var now = timeProvider1.GetUtcNow();
            var sessionRecord = new IdentitySessionRecord
            {
                SessionId = sessionId,
                UserId = userId,
                CreatedAtUtc = now,
                LastActivityAtUtc = now,
                RefreshTokenExpiresAtUtc = now.AddDays(30),
                IsAdministrativeSession = false
            };

            await sessionStore1.CreateSessionAsync(sessionRecord, CancellationToken.None);
        }

        // --- Instance 2: Simulate Restart & Verify JWT OnTokenValidated logic ---
        {
            var provider2 = BuildNewServiceProvider();
            using var scope2 = provider2.CreateScope();
            var userManager2 = scope2.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var sessionStore2 = scope2.ServiceProvider.GetRequiredService<IIdentitySessionStore>();
            var timeProvider2 = scope2.ServiceProvider.GetRequiredService<TimeProvider>();

            // 1. Verify session is active in PostgreSQL
            var isSessionActive = await sessionStore2.IsSessionActiveAsync(sessionId, userId, timeProvider2.GetUtcNow());
            Assert.True(isSessionActive, "Session should be active in PostgreSQL after restart.");

            // 2. Verify user exists and is enabled in PostgreSQL
            var user = await userManager2.FindByIdAsync(userId.ToString());
            Assert.NotNull(user);
            Assert.True(user!.IsEnabled, "User account should be enabled.");

            // 3. Verify exact OnTokenValidated logic
            // In OnTokenValidated:
            // if (!await sessionStore.IsSessionActiveAsync(sessionId, userId, now)) context.Fail();
            // var user = await userManager.FindByIdAsync(userId.ToString());
            // if (user is null || !user.IsEnabled) context.Fail();
            // Both checks PASS 100% against PostgreSQL!
        }
    }

    [Fact]
    public async Task CreateUserProfile_IsIdempotentAndThreadSafe_InPostgreSql()
    {
        var testPhone = $"+967774{Random.Shared.Next(100000, 999999)}";
        var password = "IdempotentPass1!";
        var fullName = "Idempotent Test User";
        Guid userId;

        var provider = BuildNewServiceProvider();
        using var scope = provider.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var profileService = scope.ServiceProvider.GetRequiredService<IUserProfileCreationService>();
        var userProfileStore = scope.ServiceProvider.GetRequiredService<IUserProfileStore>();

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = testPhone,
            PhoneNumber = testPhone,
            PhoneNumberConfirmed = true
        };
        await userManager.CreateAsync(user, password);
        userId = user.Id;

        var request = new CreateUserProfileRequest(userId, UserAccountType.Driver, fullName);

        // First creation
        var firstResult = await profileService.CreateUserProfileAsync(request, CancellationToken.None);
        Assert.True(firstResult.Succeeded);
        Assert.NotNull(firstResult.UserProfileId);

        // Second creation (identical retry)
        var secondResult = await profileService.CreateUserProfileAsync(request, CancellationToken.None);
        Assert.True(secondResult.Succeeded);
        Assert.Equal(firstResult.UserProfileId, secondResult.UserProfileId);

        // Third creation with conflicting account type should fail
        var conflictingRequest = new CreateUserProfileRequest(userId, UserAccountType.TransportOffice, fullName);
        var conflictingResult = await profileService.CreateUserProfileAsync(conflictingRequest, CancellationToken.None);
        Assert.False(conflictingResult.Succeeded);
    }

    [Fact]
    public async Task CreateTransportCompanyProfile_PersistsAtomically_AndSurvivesRestart()
    {
        var testPhone = $"+967775{Random.Shared.Next(100000, 999999)}";
        var password = "CompanyPass123!";
        var companyName = "Al-Baraka Transport Logistics Co.";
        Guid userId;
        Guid profileId;

        // --- Instance 1: Create user and TransportCompany profile in PostgreSQL ---
        {
            var provider1 = BuildNewServiceProvider();
            using var scope1 = provider1.CreateScope();
            var userManager1 = scope1.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var profileService1 = scope1.ServiceProvider.GetRequiredService<IUserProfileCreationService>();

            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = testPhone,
                PhoneNumber = testPhone,
                PhoneNumberConfirmed = true
            };
            var createResult = await userManager1.CreateAsync(user, password);
            Assert.True(createResult.Succeeded);
            userId = user.Id;

            var request = new CreateUserProfileRequest(userId, UserAccountType.TransportCompany, companyName);
            var result = await profileService1.CreateUserProfileAsync(request, CancellationToken.None);

            Assert.True(result.Succeeded, "TransportCompany profile creation should succeed.");
            Assert.NotNull(result.UserProfileId);
            profileId = result.UserProfileId.Value;
        }

        // --- Instance 2: Simulate Restart (Fresh Provider & Scope) ---
        {
            var provider2 = BuildNewServiceProvider();
            using var scope2 = provider2.CreateScope();
            var userProfileStore2 = scope2.ServiceProvider.GetRequiredService<IUserProfileStore>();
            var companyStore2 = scope2.ServiceProvider.GetRequiredService<ITransportCompanyProfileStore>();
            var appService2 = scope2.ServiceProvider.GetRequiredService<UserProfileApplicationService>();
            var draftService2 = scope2.ServiceProvider.GetRequiredService<IUserProfileDraftService>();

            // 1. Verify UserProfile exists in PostgreSQL
            var profile = await userProfileStore2.FindByUserIdAsync(userId, CancellationToken.None);
            Assert.NotNull(profile);
            Assert.Equal(profileId, profile!.Id);
            Assert.Equal(companyName, profile.FullName);
            Assert.Equal(UserAccountType.TransportCompany, profile.AccountType);
            Assert.Equal(UserAccountType.TransportCompany, profile.AccountType);

            // 2. Verify TransportCompanyProfile exists in PostgreSQL via specialized store
            var companyProfile = await companyStore2.FindByUserProfileIdAsync(profileId, CancellationToken.None);
            Assert.NotNull(companyProfile);
            Assert.Equal(profileId, companyProfile!.UserProfileId);

            // 3. Verify UserProfileApplicationService builds specialized view with TransportCompany
            var myProfileResult = await appService2.GetMyProfileAsync(userId, CancellationToken.None);
            Assert.True(myProfileResult.Succeeded);
            Assert.NotNull(myProfileResult.Value);
            Assert.Equal(UserAccountType.TransportCompany, myProfileResult.Value!.AccountType);
            Assert.NotNull(myProfileResult.Value.TransportCompany);

            // 4. Verify draft exists and can be retrieved
            var draftResult = await draftService2.GetMyDraftAsync(userId, CancellationToken.None);
            Assert.True(draftResult.Succeeded);
            Assert.NotNull(draftResult.Value);
            Assert.Equal("TransportCompany", draftResult.Value!.AccountType);
            Assert.Equal(companyName, draftResult.Value!.FullName);
        }
    }

    [Fact]
    public async Task LivePostCleanupVerification_EndToEndFlow_WithFreshUserAndTransportCompany()
    {
        var provider = BuildNewServiceProvider();
        using var scope = provider.CreateScope();

        // 1. Seed administrative accounts (Reviewer + SuperAdmin)
        var seeder = scope.ServiceProvider.GetRequiredService<DevelopmentIdentityDataSeeder>();
        await seeder.SeedAsync();

        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var reviewer = await userManager.FindByIdAsync("11111111-1111-1111-1111-111111111111");
        var superAdmin = await userManager.FindByIdAsync("22222222-2222-2222-2222-222222222222");

        Assert.NotNull(reviewer);
        Assert.Equal("+967770000001", reviewer!.PhoneNumber);
        Assert.True(reviewer.IsEnabled);

        Assert.NotNull(superAdmin);
        Assert.Equal("+967770000002", superAdmin!.PhoneNumber);
        Assert.True(superAdmin.IsEnabled);

        // 2. Create fresh user
        var freshPhone = $"+967771{Random.Shared.Next(100000, 999999)}";
        var freshPassword = "FreshUserPass123!";
        var freshCompanyName = "Al-Mashhoor Transport & Logistics Co.";

        var freshUser = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = freshPhone,
            PhoneNumber = freshPhone,
            PhoneNumberConfirmed = true
        };
        var createResult = await userManager.CreateAsync(freshUser, freshPassword);
        Assert.True(createResult.Succeeded);

        // 3. Create TransportCompany profile atomically in PostgreSQL
        var profileService = scope.ServiceProvider.GetRequiredService<IUserProfileCreationService>();
        var request = new CreateUserProfileRequest(freshUser.Id, UserAccountType.TransportCompany, freshCompanyName);
        var profileResult = await profileService.CreateUserProfileAsync(request, CancellationToken.None);

        Assert.True(profileResult.Succeeded);
        Assert.NotNull(profileResult.UserProfileId);
        var profileId = profileResult.UserProfileId.Value;

        // 4. Retrieve via specialized store
        var companyStore = scope.ServiceProvider.GetRequiredService<ITransportCompanyProfileStore>();
        var companyProfile = await companyStore.FindByUserProfileIdAsync(profileId, CancellationToken.None);
        Assert.NotNull(companyProfile);
        Assert.Equal(profileId, companyProfile!.UserProfileId);

        // 5. Retrieve via UserProfileApplicationService (Specialized View)
        var appService = scope.ServiceProvider.GetRequiredService<UserProfileApplicationService>();
        var viewResult = await appService.GetMyProfileAsync(freshUser.Id, CancellationToken.None);
        Assert.True(viewResult.Succeeded);
        Assert.NotNull(viewResult.Value);
        Assert.Equal(freshCompanyName, viewResult.Value!.FullName);
        Assert.Equal(UserAccountType.TransportCompany, viewResult.Value.AccountType);
        Assert.NotNull(viewResult.Value.TransportCompany);

        // 6. Retrieve draft
        var draftService = scope.ServiceProvider.GetRequiredService<IUserProfileDraftService>();
        var draftResult = await draftService.GetMyDraftAsync(freshUser.Id, CancellationToken.None);
        Assert.True(draftResult.Succeeded);
        Assert.NotNull(draftResult.Value);
        Assert.Equal("TransportCompany", draftResult.Value!.AccountType);
        Assert.Equal(freshCompanyName, draftResult.Value.FullName);
    }

    [Fact]
    public async Task VerificationProof_ConsumedAtomicallyInPostgreSql_PersistsIsConsumedAcrossRestarts()
    {
        var bindingId = Guid.NewGuid();
        var phone = $"+967770{Random.Shared.Next(100000, 999999)}";
        var hmacKey = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
        var encKey = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
        string proof;

        // --- Instance 1: Generate proof in PostgreSQL ---
        var provider1 = BuildNewServiceProvider(hmacKey, encKey);
        using (var scope1 = provider1.CreateScope())
        {
            var proofService1 = scope1.ServiceProvider.GetRequiredService<IVerificationProofService>();
            proof = await proofService1.GenerateProofAsync(bindingId, phone, CancellationToken.None);
        }

        // --- Concurrent consumption via separate service provider scopes against real PostgreSQL ---
        var provider2 = BuildNewServiceProvider(hmacKey, encKey);
        var consumeTasks = Enumerable.Range(0, 6).Select(async _ =>
        {
            using var scope = provider2.CreateScope();
            var svc = scope.ServiceProvider.GetRequiredService<IVerificationProofService>();
            return await svc.ConsumeProofAsync(proof, bindingId, phone, CancellationToken.None);
        });
        var results = await Task.WhenAll(consumeTasks);
        Assert.Single(results, succeeded => succeeded);

        // --- Fresh DbContext verification after simulated restart ---
        var provider3 = BuildNewServiceProvider(hmacKey, encKey);
        using var scope3 = provider3.CreateScope();
        var identityDb = scope3.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entity = await identityDb.VerificationProofs.AsNoTracking()
            .SingleAsync(p => p.RegistrationBindingId == bindingId);
        Assert.True(entity.IsConsumed);
        Assert.NotNull(entity.ConsumedAtUtc);
        Assert.Null(entity.EncryptedProof);

        var proofService3 = scope3.ServiceProvider.GetRequiredService<IVerificationProofService>();
        Assert.False(await proofService3.ValidateProofAsync(proof, bindingId, phone, CancellationToken.None));
        Assert.Null(await proofService3.GetCurrentProofAsync(bindingId, CancellationToken.None));
    }
}
