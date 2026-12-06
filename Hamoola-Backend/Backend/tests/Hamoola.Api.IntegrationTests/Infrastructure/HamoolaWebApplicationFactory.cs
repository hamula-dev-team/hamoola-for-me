using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Domain.Entities;
using Hamoola.Identity.Infrastructure;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Hamoola.Api.IntegrationTests.Infrastructure;

public sealed class TestIdentityRoleAssignments : IIdentityRoleAssignments
{
    private readonly ConcurrentDictionary<Guid, List<string>> _assignments = new();

    public void AssignRoles(Guid userId, params string[] roles)
    {
        _assignments[userId] = roles.ToList();
    }

    public IReadOnlyList<string> GetRoles(Guid userId)
    {
        return _assignments.TryGetValue(userId, out var roles) ? roles : Array.Empty<string>();
    }
}

public sealed class RecordingOtpDeliveryProvider : IOtpDeliveryProvider
{
    public ConcurrentBag<DeliveredOtp> Messages { get; } = [];

    public ValueTask DeliverAsync(DeliveredOtp message, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        Messages.Add(message);
        return ValueTask.CompletedTask;
    }

    public string? GetLatestOtp(string phone) =>
        Messages.Where(m => m.PhoneNumberE164 == phone).OrderByDescending(m => m.ExpiresAtUtc).FirstOrDefault()?.Code;
}

public class HamoolaWebApplicationFactory : WebApplicationFactory<Program>
{
    public RecordingOtpDeliveryProvider OtpDelivery { get; } = new();
    public TestIdentityRoleAssignments RoleAssignments { get; } = new();

    // Isolated test data stores
    public InMemoryIdentityUserStore UserStore { get; } = new();
    public InMemoryIdentitySessionStore SessionStore { get; } = new();
    public InMemoryOtpStore IdentityOtpStore { get; } = new();
    public InMemoryVerificationProofStore VerificationProofStore { get; } = new();
    public InMemoryPasswordRecoveryStore PasswordRecoveryStore { get; } = new();
    public InMemoryProvisioningRequestStore ProvisioningStore { get; } = new();
    public InMemoryRegistrationStore RegistrationStore { get; } = new();

    public InMemoryProfileData ProfileData { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        var testStorageDir = Path.Combine(Path.GetTempPath(), "HamoolaIntegrationStorage_" + Guid.NewGuid().ToString("N"));
        const string testConn = "Host=localhost;Port=5434;Database=hamoola_test;Username=postgres;Password=postgres_dev_password;";
        if (testConn.Contains("hamoola_dev", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("SAFETY GUARD: Integration tests cannot target 'hamoola_dev'.");
        }

        builder.UseEnvironment("Development");
        var baseSettings = new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = testConn,
            ["Storage:RootPath"] = testStorageDir,
            ["IdentitySecurity:OtpHmacKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
            ["IdentitySecurity:OtpEncryptionKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
            ["IdentitySecurity:OtpKeyVersion"] = "test-otp-v1",
            ["IdentitySecurity:ProvisioningHmacKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
            ["RegistrationSecurity:HmacKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
            ["RegistrationSecurity:EncryptionKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
            ["RegistrationSecurity:KeyVersion"] = "test-reg-v1",
            ["DocumentSecurity:PresignedUrlHmacKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32))
        };
        foreach (var kvp in baseSettings)
        {
            if (kvp.Value is not null)
            {
                builder.UseSetting(kvp.Key, kvp.Value);
            }
        }
        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(baseSettings);
        });
        builder.ConfigureServices(services =>
        {
            // Replace OTP delivery provider
            services.RemoveAll<IOtpDeliveryProvider>();
            services.AddSingleton<IOtpDeliveryProvider>(_ => OtpDelivery);

            // Replace role assignments
            services.RemoveAll<IIdentityRoleAssignments>();
            services.AddSingleton<IIdentityRoleAssignments>(_ => RoleAssignments);

            // Replace Identity in-memory stores
            services.RemoveAll<InMemoryIdentityUserStore>();
            services.RemoveAll<IUserStore<ApplicationUser>>();
            services.RemoveAll<IIdentityPhoneStore>();
            services.AddSingleton(UserStore);
            services.AddSingleton<IUserStore<ApplicationUser>>(_ => UserStore);
            services.AddSingleton<IIdentityPhoneStore>(_ => UserStore);

            services.RemoveAll<InMemoryIdentitySessionStore>();
            services.RemoveAll<IIdentitySessionStore>();
            services.AddSingleton<IIdentitySessionStore>(_ => SessionStore);

            services.RemoveAll<InMemoryOtpStore>();
            services.RemoveAll<IOtpStore>();
            services.AddSingleton<IOtpStore>(_ => IdentityOtpStore);

            services.RemoveAll<InMemoryVerificationProofStore>();
            services.RemoveAll<IVerificationProofStore>();
            services.AddSingleton<IVerificationProofStore>(_ => VerificationProofStore);

            services.RemoveAll<IPasswordRecoveryStore>();
            services.AddSingleton<IPasswordRecoveryStore>(_ => PasswordRecoveryStore);

            services.RemoveAll<IProvisioningRequestStore>();
            services.AddSingleton<IProvisioningRequestStore>(_ => ProvisioningStore);

            // Replace UserManagement registration store
            services.RemoveAll<InMemoryRegistrationStore>();
            services.RemoveAll<IRegistrationStore>();
            services.AddSingleton<IRegistrationStore>(_ => RegistrationStore);

            // Replace UserManagement profile stores
            services.RemoveAll<InMemoryProfileData>();
            services.AddSingleton(ProfileData);

            services.RemoveAll<IUserProfileStore>();
            services.AddSingleton<IUserProfileStore>(sp => new InMemoryUserProfileStore(ProfileData));

            services.RemoveAll<IIndividualProfileStore>();
            services.AddSingleton<IIndividualProfileStore>(sp => new InMemoryIndividualProfileStore(ProfileData));

            services.RemoveAll<ICommercialProfileStore>();
            services.AddSingleton<ICommercialProfileStore>(sp => new InMemoryCommercialProfileStore(ProfileData));

            services.RemoveAll<IDriverProfileStore>();
            services.AddSingleton<IDriverProfileStore>(sp => new InMemoryDriverProfileStore(ProfileData));

            services.RemoveAll<ITransportOfficeProfileStore>();
            services.AddSingleton<ITransportOfficeProfileStore>(sp => new InMemoryTransportOfficeProfileStore(ProfileData));

            services.RemoveAll<ITransportCompanyProfileStore>();
            services.AddSingleton<ITransportCompanyProfileStore>(sp => new InMemoryTransportCompanyProfileStore(ProfileData));

            services.RemoveAll<IProfileDocumentStore>();
            services.AddSingleton<IProfileDocumentStore>(sp => new InMemoryProfileDocumentStore(ProfileData));

            services.RemoveAll<IProfileVerificationStore>();
            services.AddSingleton<IProfileVerificationStore>(sp => new InMemoryProfileVerificationStore(ProfileData));

            services.RemoveAll<IProfileVerificationStatusReader>();
            services.AddSingleton<IProfileVerificationStatusReader>(sp =>
                new HybridTestProfileVerificationStatusReader(
                    new PostgreSqlProfileVerificationStatusReader(sp.GetRequiredService<IServiceScopeFactory>()),
                    sp.GetRequiredService<IProfileVerificationStore>()));

            // Isolate physical document storage for integration tests
            var testStorageDir = Path.Combine(Path.GetTempPath(), "HamoolaIntegrationStorage_" + Guid.NewGuid().ToString("N"));
            services.Configure<PhysicalStorageOptions>(options =>
            {
                options.RootPath = testStorageDir;
            });
        });
    }

    public async Task<(ApplicationUser User, UserProfile Profile)> CreateUserAsync(
        string phone,
        string password,
        string fullName,
        UserAccountType accountType,
        params string[] roles)
    {
        using var scope = Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var userProfileStore = scope.ServiceProvider.GetRequiredService<IUserProfileStore>();
        var individualStore = scope.ServiceProvider.GetRequiredService<IIndividualProfileStore>();
        var commercialStore = scope.ServiceProvider.GetRequiredService<ICommercialProfileStore>();
        var driverStore = scope.ServiceProvider.GetRequiredService<IDriverProfileStore>();
        var validator = scope.ServiceProvider.GetRequiredService<IIdentityPhoneNumberValidator>();

        var normalizedPhone = validator.NormalizePhoneNumber(phone) ?? phone;
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = normalizedPhone,
            PhoneNumber = normalizedPhone,
            SecurityStamp = Guid.NewGuid().ToString("N")
        };

        var result = await userManager.CreateAsync(user, password);
        if (!result.Succeeded)
        {
            throw new InvalidOperationException($"Failed to create user: {string.Join(", ", result.Errors.Select(e => e.Description))}");
        }

        if (roles.Length > 0)
        {
            RoleAssignments.AssignRoles(user.Id, roles);
        }

        var profileType = accountType switch
        {
            UserAccountType.Customer => UserProfileType.Customer,
            UserAccountType.IndividualMerchant => UserProfileType.IndividualMerchant,
            UserAccountType.Driver => UserProfileType.Driver,
            UserAccountType.TransportOffice => UserProfileType.TransportOffice,
            UserAccountType.TransportCompany => UserProfileType.TransportCompany,
            _ => throw new ArgumentOutOfRangeException(nameof(accountType), accountType, null)
        };

        var profileId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        var profile = new UserProfile
        {
            Id = profileId,
            UserId = user.Id,
            FullName = fullName,
            AccountType = accountType,
            ProfileType = profileType,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        userProfileStore.TryCreate(profile);

        var dbContext = scope.ServiceProvider.GetService<UserManagementDbContext>();
        if (dbContext is not null)
        {
            var existing = await dbContext.UserProfiles.FindAsync(profileId);
            if (existing is null)
            {
                dbContext.UserProfiles.Add(new UserProfile
                {
                    Id = profile.Id,
                    UserId = profile.UserId,
                    FullName = profile.FullName,
                    AccountType = profile.AccountType,
                    ProfileType = profile.ProfileType,
                    CreatedAtUtc = profile.CreatedAtUtc,
                    UpdatedAtUtc = profile.UpdatedAtUtc
                });
                await dbContext.SaveChangesAsync();
            }
        }

        if (profileType == UserProfileType.Customer)
        {
            individualStore.TryCreate(new IndividualRequesterProfile(profileId));
        }
        else if (profileType == UserProfileType.IndividualMerchant)
        {
            commercialStore.TryCreate(new CommercialRequesterProfile(profileId));
        }
        else if (profileType == UserProfileType.Driver)
        {
            driverStore.TryCreate(new DriverProfile(profileId));
        }
        else if (profileType == UserProfileType.TransportOffice)
        {
            var officeStore = scope.ServiceProvider.GetRequiredService<ITransportOfficeProfileStore>();
            officeStore.TryCreate(new TransportOfficeProfile(profileId));
        }
        else if (profileType == UserProfileType.TransportCompany)
        {
            var companyStore = scope.ServiceProvider.GetRequiredService<ITransportCompanyProfileStore>();
            companyStore.TryCreate(new TransportCompanyProfile(profileId));
        }

        return (user, profile);
    }

    public async Task<ApplicationUser> CreateAdminUserAsync(
        string username,
        string email,
        string password,
        string? phone = null,
        params string[] roles)
    {
        using var scope = Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

        var adminPhone = phone ?? $"+967770{Random.Shared.Next(100000, 999999)}";
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = adminPhone,
            PhoneNumber = adminPhone,
            Email = email,
            SecurityStamp = Guid.NewGuid().ToString("N")
        };

        var result = await userManager.CreateAsync(user, password);
        if (!result.Succeeded)
        {
            throw new InvalidOperationException($"Failed to create admin user: {string.Join(", ", result.Errors.Select(e => e.Description))}");
        }

        var assignedRoles = roles.Length > 0 ? roles : [IdentityRoleNames.Admin];
        RoleAssignments.AssignRoles(user.Id, assignedRoles);

        return user;
    }

    public async Task<HttpClient> CreateAuthenticatedClientAsync(string phone, string password, bool isAdmin = false)
    {
        var client = CreateClient();
        var path = isAdmin ? "/api/identity/auth/admin/login" : "/api/identity/auth/login";
        var response = await client.PostAsJsonAsync(path, new { phoneNumber = phone, password });
        if (!response.IsSuccessStatusCode)
        {
            var err = await response.Content.ReadAsStringAsync();
            throw new InvalidOperationException($"Login failed ({response.StatusCode}): {err}");
        }

        var content = await response.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>();
        var token = content!.Data!.AccessToken;

        var authenticatedClient = CreateClient();
        authenticatedClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return authenticatedClient;
    }

    private sealed class HybridTestProfileVerificationStatusReader(
        PostgreSqlProfileVerificationStatusReader pgReader,
        IProfileVerificationStore inMemoryStore) : IProfileVerificationStatusReader
    {
        public async Task<ProfileVerificationStatusView> GetStatusByUserProfileIdAsync(
            Guid userProfileId,
            CancellationToken cancellationToken = default)
        {
            var pgStatus = await pgReader.GetStatusByUserProfileIdAsync(userProfileId, cancellationToken);
            if (pgStatus.VerificationId is not null || pgStatus.Status is not null)
            {
                return pgStatus;
            }

            var inMemoryCase = await inMemoryStore.FindByUserProfileIdAsync(userProfileId, cancellationToken);
            if (inMemoryCase is null)
            {
                return pgStatus;
            }

            var submitted = inMemoryCase.Events.LastOrDefault(e => e.Type == VerificationEventType.Submitted);
            var reviewed = inMemoryCase.Events.LastOrDefault(e => e.Type is VerificationEventType.Approved or VerificationEventType.Rejected);
            return new ProfileVerificationStatusView(
                inMemoryCase.Id,
                inMemoryCase.Status,
                inMemoryCase.SubmissionNumber,
                inMemoryCase.Status == VerificationStatus.Draft,
                submitted?.OccurredAtUtc,
                reviewed?.OccurredAtUtc);
        }

        public async Task<ProfileVerificationStatusView?> GetByVerificationIdAsync(
            Guid userId,
            Guid verificationId,
            CancellationToken cancellationToken = default)
        {
            var pgStatus = await pgReader.GetByVerificationIdAsync(userId, verificationId, cancellationToken);
            if (pgStatus is not null)
            {
                return pgStatus;
            }

            var inMemoryCase = await inMemoryStore.FindByIdAsync(verificationId, cancellationToken);
            if (inMemoryCase is null || inMemoryCase.UserId != userId)
            {
                return null;
            }

            var submitted = inMemoryCase.Events.LastOrDefault(e => e.Type == VerificationEventType.Submitted);
            var reviewed = inMemoryCase.Events.LastOrDefault(e => e.Type is VerificationEventType.Approved or VerificationEventType.Rejected);
            return new ProfileVerificationStatusView(
                inMemoryCase.Id,
                inMemoryCase.Status,
                inMemoryCase.SubmissionNumber,
                inMemoryCase.Status == VerificationStatus.Draft,
                submitted?.OccurredAtUtc,
                reviewed?.OccurredAtUtc);
        }
    }
}
