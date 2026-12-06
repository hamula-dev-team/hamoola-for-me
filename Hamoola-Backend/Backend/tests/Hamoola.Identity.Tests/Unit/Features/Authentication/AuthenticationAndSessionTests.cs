using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Application.Interfaces;
using Hamoola.Identity.Application.Services;
using Hamoola.Identity.Infrastructure;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.Identity.Tests;

public sealed class AuthenticationAndSessionTests
{
    [Fact]
    public async Task LoginCreatesBearerTokensAndOnlyOneSessionPerUser()
    {
        var fixture = new AuthenticationFixture();
        var userId = await fixture.CreateUserAsync();

        var first = await fixture.LoginAsync("StrongPassword123!");
        var firstSessionId = GetSessionId(first.Tokens!.AccessToken);
        var second = await fixture.LoginAsync("StrongPassword123!");
        var secondSessionId = GetSessionId(second.Tokens!.AccessToken);

        Assert.True(first.Succeeded);
        Assert.True(second.Succeeded);
        Assert.Equal("Bearer", first.Tokens.TokenType);
        Assert.NotEqual(first.Tokens.AccessToken, second.Tokens.AccessToken);
        Assert.False(fixture.Sessions.IsSessionActive(firstSessionId, userId, DateTimeOffset.UtcNow));
        Assert.True(fixture.Sessions.IsSessionActive(secondSessionId, userId, DateTimeOffset.UtcNow));
    }

    [Fact]
    public async Task RefreshRotatesTokenAndReuseRevokesTheSessionFamily()
    {
        var fixture = new AuthenticationFixture();
        var userId = await fixture.CreateUserAsync();
        var login = await fixture.LoginAsync("StrongPassword123!");
        var sessionId = GetSessionId(login.Tokens!.AccessToken);

        var rotated = await fixture.Auth.RefreshAsync(login.Tokens.RefreshToken, CancellationToken.None);

        Assert.True(rotated.Succeeded);
        Assert.NotEqual(login.Tokens.RefreshToken, rotated.Tokens!.RefreshToken);
        var oldRecord = fixture.Sessions.FindRefreshToken(
            SHA256.HashData(Encoding.UTF8.GetBytes(login.Tokens.RefreshToken)));
        Assert.NotNull(oldRecord);
        Assert.Equal(RefreshTokenState.Replaced, oldRecord.State);
        Assert.Equal(32, oldRecord.TokenHash.Length);

        var replay = await fixture.Auth.RefreshAsync(login.Tokens.RefreshToken, CancellationToken.None);

        Assert.False(replay.Succeeded);
        Assert.False(fixture.Sessions.IsSessionActive(sessionId, userId, DateTimeOffset.UtcNow));
        var rotatedReplay = await fixture.Auth.RefreshAsync(rotated.Tokens.RefreshToken, CancellationToken.None);
        Assert.False(rotatedReplay.Succeeded);
    }

    [Fact]
    public async Task FiveFailedLoginsLockTheAccountAndSuccessfulLoginResetsTheCounter()
    {
        var fixture = new AuthenticationFixture();
        var userId = await fixture.CreateUserAsync();

        for (var attempt = 0; attempt < 5; attempt++)
        {
            var failed = await fixture.LoginAsync("IncorrectPassword!");
            Assert.False(failed.Succeeded);
        }

        var locked = await fixture.LoginAsync("StrongPassword123!");
        Assert.False(locked.Succeeded);

        var user = await fixture.FindUserAsync(userId);
        Assert.True(await fixture.UserManager.IsLockedOutAsync(user));
    }

    [Fact]
    public async Task SuccessfulLoginResetsFailedAttemptCount()
    {
        var fixture = new AuthenticationFixture();
        var userId = await fixture.CreateUserAsync();
        await fixture.LoginAsync("IncorrectPassword!");
        await fixture.LoginAsync("IncorrectPassword!");

        var successful = await fixture.LoginAsync("StrongPassword123!");

        Assert.True(successful.Succeeded);
        var user = await fixture.FindUserAsync(userId);
        Assert.Equal(0, await fixture.UserManager.GetAccessFailedCountAsync(user));
    }

    [Fact]
    public async Task OrdinaryLoginDoesNotEmitAdministrativeRoleClaims()
    {
        var fixture = new AuthenticationFixture();
        var userId = await fixture.CreateUserAsync();
        fixture.RoleAssignments.Assign(userId, IdentityRoleNames.Admin, IdentityRoleNames.VerificationReviewer);

        var login = await fixture.LoginAsync("StrongPassword123!");

        Assert.True(login.Succeeded);
        Assert.Empty(GetRoleClaims(login.Tokens!.AccessToken));
        var sessionId = GetSessionId(login.Tokens.AccessToken);
        Assert.False(fixture.Sessions.FindSession(sessionId)!.IsAdministrativeSession);
    }

    [Fact]
    public async Task AdminLoginRequiresAssignmentAndIssuesAssignedRoleClaims()
    {
        var fixture = new AuthenticationFixture();
        var userId = await fixture.CreateUserAsync();

        var denied = await fixture.AdminLoginAsync("StrongPassword123!");

        Assert.False(denied.Succeeded);
        Assert.Empty(fixture.Sessions.FindSessionsForUser(userId));

        fixture.RoleAssignments.Assign(userId, IdentityRoleNames.Admin, IdentityRoleNames.VerificationReviewer);
        var adminLogin = await fixture.AdminLoginAsync("StrongPassword123!");

        Assert.True(adminLogin.Succeeded);
        Assert.Equal(
            new[] { IdentityRoleNames.Admin, IdentityRoleNames.VerificationReviewer },
            GetRoleClaims(adminLogin.Tokens!.AccessToken));
        var sessionId = GetSessionId(adminLogin.Tokens.AccessToken);
        Assert.True(fixture.Sessions.FindSession(sessionId)!.IsAdministrativeSession);

        var refreshed = await fixture.Auth.RefreshAsync(adminLogin.Tokens.RefreshToken, CancellationToken.None);
        Assert.True(refreshed.Succeeded);
        Assert.Equal(
            new[] { IdentityRoleNames.Admin, IdentityRoleNames.VerificationReviewer },
            GetRoleClaims(refreshed.Tokens!.AccessToken));
    }

    [Theory]
    [InlineData(IdentityRoleNames.SuperAdmin)]
    [InlineData(IdentityRoleNames.Admin)]
    [InlineData(IdentityRoleNames.Support)]
    [InlineData(IdentityRoleNames.FinanceAdmin)]
    [InlineData(IdentityRoleNames.VerificationReviewer)]
    public async Task EveryApprovedRoleCanUseAdministrativeLogin(string role)
    {
        var fixture = new AuthenticationFixture();
        var userId = await fixture.CreateUserAsync();
        fixture.RoleAssignments.Assign(userId, role);

        var result = await fixture.AdminLoginAsync("StrongPassword123!");

        Assert.True(result.Succeeded);
        Assert.Equal(new[] { role }, GetRoleClaims(result.Tokens!.AccessToken));
    }

    [Fact]
    public async Task RemovingAdministrativeRolePreventsAdministrativeRefresh()
    {
        var fixture = new AuthenticationFixture();
        var userId = await fixture.CreateUserAsync();
        fixture.RoleAssignments.Assign(userId, IdentityRoleNames.Support);
        var login = await fixture.AdminLoginAsync("StrongPassword123!");
        var sessionId = GetSessionId(login.Tokens!.AccessToken);

        fixture.RoleAssignments.Clear(userId);
        var refresh = await fixture.Auth.RefreshAsync(login.Tokens.RefreshToken, CancellationToken.None);

        Assert.False(refresh.Succeeded);
        Assert.False(fixture.Sessions.IsSessionActive(sessionId, userId, DateTimeOffset.UtcNow));
    }

    [Fact]
    public async Task CreateUser_WithInMemoryIdentityUserStore_GeneratesSecurityStamp()
    {
        var fixture = new AuthenticationFixture();
        var userId = await fixture.CreateUserAsync();

        var user = await fixture.FindUserAsync(userId);
        Assert.True(fixture.UserManager.SupportsUserSecurityStamp);
        Assert.False(string.IsNullOrWhiteSpace(user.SecurityStamp));
        Assert.Equal(user.SecurityStamp, await fixture.UserManager.GetSecurityStampAsync(user));
    }

    [Fact]
    public async Task UpdateSecurityStampAsync_PersistsUpdatedStampInInMemoryIdentityUserStore()
    {
        var fixture = new AuthenticationFixture();
        var userId = await fixture.CreateUserAsync();
        var user = await fixture.FindUserAsync(userId);
        var initialStamp = user.SecurityStamp;

        var updateResult = await fixture.UserManager.UpdateSecurityStampAsync(user);

        Assert.True(updateResult.Succeeded);
        var reloadedUser = await fixture.FindUserAsync(userId);
        Assert.False(string.IsNullOrWhiteSpace(reloadedUser.SecurityStamp));
        Assert.NotEqual(initialStamp, reloadedUser.SecurityStamp);
    }

    [Fact]
    public async Task Login_IncludesSecurityStampClaimInIssuedJwt()
    {
        var fixture = new AuthenticationFixture();
        var userId = await fixture.CreateUserAsync();
        var user = await fixture.FindUserAsync(userId);

        var login = await fixture.LoginAsync("StrongPassword123!");

        Assert.True(login.Succeeded);
        Assert.NotNull(login.Tokens);
        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(login.Tokens!.AccessToken);
        var sstamp = jwt.Claims.SingleOrDefault(claim => claim.Type == IdentityAccessTokenClaims.SecurityStamp)?.Value;
        Assert.False(string.IsNullOrWhiteSpace(sstamp));
        Assert.Equal(user.SecurityStamp, sstamp);
    }

    [Fact]
    public async Task OnTokenValidated_RejectsJwt_WhenSecurityStampDiffersFromUser()
    {
        using var moduleFixture = new ModuleValidationFixture();
        var user = await moduleFixture.CreateUserAsync();
        var login = await moduleFixture.Auth.LoginAsync(new LoginRequest("+967777123456", "StrongPassword123!"), CancellationToken.None);
        Assert.True(login.Succeeded);
        var accessToken = login.Tokens!.AccessToken;

        var beforeRotation = await moduleFixture.ValidateAccessTokenAsync(accessToken);
        Assert.Null(beforeRotation.Result?.Failure);

        var stampResult = await moduleFixture.UserManager.UpdateSecurityStampAsync(user);
        Assert.True(stampResult.Succeeded);

        var afterRotation = await moduleFixture.ValidateAccessTokenAsync(accessToken);
        Assert.NotNull(afterRotation.Result?.Failure);
        Assert.Equal("The authenticated security stamp is no longer valid.", afterRotation.Result!.Failure!.Message);
    }

    [Fact]
    public async Task Login_WithoutSecurityStampStoreSupport_FailsClosedAndIssuesNoToken()
    {
        var store = new StoreWithoutSecurityStamp();
        var services = new ServiceCollection();
        services.AddLogging();
        var identityBuilder = services.AddIdentityCore<ApplicationUser>(options =>
        {
            options.Password.RequiredLength = 6;
            options.Password.RequiredUniqueChars = 1;
            options.Password.RequireDigit = false;
            options.Password.RequireLowercase = false;
            options.Password.RequireUppercase = false;
            options.Password.RequireNonAlphanumeric = false;
        });
        identityBuilder.AddPasswordValidator<IdentityPasswordValidator>();
        services.AddSingleton<IUserStore<ApplicationUser>>(store);
        services.AddSingleton<IIdentityPhoneStore>(store);
        services.AddSingleton<IIdentityPhoneNumberValidator, IdentityPhoneNumberValidator>();
        services.AddSingleton<IIdentitySessionStore, InMemoryIdentitySessionStore>();
        services.AddSingleton<IIdentityUserOperationLocker, InMemoryIdentityUserOperationLocker>();
        services.AddSingleton<IRefreshTokenOperationTracker, InMemoryRefreshTokenOperationTracker>();
        services.AddSingleton<IIdentityRoleAssignments>(new TestIdentityRoleAssignments());
        services.AddSingleton(new AuthenticationFixture().Options);
        services.AddSingleton<IIdentityAccessTokenIssuer, IdentityAccessTokenIssuer>();
        services.AddSingleton<TimeProvider>(TimeProvider.System);
        services.AddScoped<IAuthService, AuthService>();

        using var provider = services.BuildServiceProvider();
        var userManager = provider.GetRequiredService<UserManager<ApplicationUser>>();
        Assert.False(userManager.SupportsUserSecurityStamp);

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = "+967777888999",
            PhoneNumber = "+967777888999",
            PhoneNumberConfirmed = true,
            LockoutEnabled = true
        };
        var createResult = await userManager.CreateAsync(user, "StrongPassword123!");
        Assert.True(createResult.Succeeded);
        Assert.Null(user.SecurityStamp);

        var auth = provider.GetRequiredService<IAuthService>();
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            auth.LoginAsync(new LoginRequest("+967777888999", "StrongPassword123!"), CancellationToken.None));

        Assert.Contains("IUserSecurityStampStore", ex.Message, StringComparison.Ordinal);
        var sessions = provider.GetRequiredService<IIdentitySessionStore>();
        Assert.Empty(await sessions.FindSessionsForUserAsync(user.Id, CancellationToken.None));
    }

    private static Guid GetSessionId(string accessToken) =>
        Guid.Parse(new JwtSecurityTokenHandler().ReadJwtToken(accessToken).Claims
            .Single(claim => claim.Type == "sid").Value);

    private static string[] GetRoleClaims(string accessToken) =>
        new JwtSecurityTokenHandler().ReadJwtToken(accessToken).Claims
            .Where(claim => claim.Type == ClaimTypes.Role)
            .Select(claim => claim.Value)
            .ToArray();

    private sealed class AuthenticationFixture
    {
        private readonly ServiceProvider _services;
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly Guid _userId = Guid.NewGuid();

        public AuthenticationFixture()
        {
            Store = new InMemoryIdentityUserStore();
            var services = new ServiceCollection();
            services.AddLogging();
            var identityBuilder = services.AddIdentityCore<ApplicationUser>(options =>
            {
                options.Password.RequiredLength = 6;
                options.Password.RequiredUniqueChars = 1;
                options.Password.RequireDigit = false;
                options.Password.RequireLowercase = false;
                options.Password.RequireUppercase = false;
                options.Password.RequireNonAlphanumeric = false;
                options.Lockout.AllowedForNewUsers = true;
                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            });
            identityBuilder.AddPasswordValidator<IdentityPasswordValidator>();
            services.AddSingleton<IUserStore<ApplicationUser>>(Store);
            services.AddSingleton<IIdentityPhoneStore>(Store);
            services.AddSingleton<IIdentityPhoneNumberValidator, IdentityPhoneNumberValidator>();
            services.AddSingleton<IIdentitySessionStore, InMemoryIdentitySessionStore>();
            services.AddSingleton<IIdentityUserOperationLocker, InMemoryIdentityUserOperationLocker>();
            services.AddSingleton<IRefreshTokenOperationTracker, InMemoryRefreshTokenOperationTracker>();
            services.AddSingleton<IIdentityRoleAssignments>(RoleAssignments);
            services.AddSingleton(Options);
            services.AddSingleton<IIdentityAccessTokenIssuer, IdentityAccessTokenIssuer>();
            services.AddSingleton<TimeProvider>(TimeProvider.System);
            services.AddScoped<IAuthService, AuthService>();
            _services = services.BuildServiceProvider();
            _scopeFactory = _services.GetRequiredService<IServiceScopeFactory>();
            Sessions = _services.GetRequiredService<IIdentitySessionStore>();
        }

        public InMemoryIdentityUserStore Store { get; }
        public TestIdentityRoleAssignments RoleAssignments { get; } = new();
        public IIdentitySessionStore Sessions { get; }
        public IdentityTokenOptions Options { get; } = new()
        {
            Issuer = "Hamoola.Identity.Tests",
            Audience = "Hamoola.Api.Tests",
            CurrentKeyId = "test-key",
            CurrentSigningKey = Enumerable.Range(0, 32).Select(index => (byte)(index + 1)).ToArray(),
            ValidationKeys = new Dictionary<string, byte[]>(StringComparer.Ordinal)
            {
                ["test-key"] = Enumerable.Range(0, 32).Select(index => (byte)(index + 1)).ToArray()
            }
        };

        public UserManager<ApplicationUser> UserManager => _services.GetRequiredService<UserManager<ApplicationUser>>();

        public async Task<Guid> CreateUserAsync()
        {
            var user = new ApplicationUser
            {
                Id = _userId,
                UserName = "+967777123456",
                PhoneNumber = "+967777123456",
                PhoneNumberConfirmed = true,
                LockoutEnabled = true
            };
            var result = await UserManager.CreateAsync(user, "StrongPassword123!");
            Assert.True(result.Succeeded, string.Join(";", result.Errors.Select(error => error.Code)));
            return user.Id;
        }

        public async Task<ApplicationUser> FindUserAsync(Guid userId) =>
            Assert.IsType<ApplicationUser>(await UserManager.FindByIdAsync(userId.ToString()));

        public async Task<AuthenticationResult> LoginAsync(string password)
        {
            using var scope = _scopeFactory.CreateScope();
            return await scope.ServiceProvider.GetRequiredService<IAuthService>().LoginAsync(
                new LoginRequest("+967777123456", password),
                CancellationToken.None);
        }

        public async Task<AuthenticationResult> AdminLoginAsync(string password)
        {
            using var scope = _scopeFactory.CreateScope();
            return await scope.ServiceProvider.GetRequiredService<IAuthService>().AdminLoginAsync(
                new LoginRequest("+967777123456", password),
                CancellationToken.None);
        }

        public IAuthService Auth => _services.GetRequiredService<IAuthService>();
    }

    private sealed class TestIdentityRoleAssignments : IIdentityRoleAssignments
    {
        private readonly Dictionary<Guid, IReadOnlyList<string>> _assignments = [];

        public void Assign(Guid userId, params string[] roles) => _assignments[userId] = roles;

        public void Clear(Guid userId) => _assignments.Remove(userId);

        public IReadOnlyList<string> GetRoles(Guid userId) =>
            _assignments.TryGetValue(userId, out var roles) ? roles : Array.Empty<string>();
    }

    private sealed class ModuleValidationFixture : IDisposable
    {
        private readonly ServiceProvider _services;

        public ModuleValidationFixture()
        {
            var services = new ServiceCollection();
            services.AddLogging();
            var testKey = Convert.ToBase64String(Enumerable.Range(0, 32).Select(i => (byte)(i + 1)).ToArray());
            var configuration = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["IdentitySecurity:OtpHmacKey"] = testKey,
                    ["IdentitySecurity:OtpEncryptionKey"] = testKey,
                    ["IdentitySecurity:ProvisioningHmacKey"] = testKey,
                    ["IdentityTokens:Issuer"] = "Hamoola.Identity.Tests",
                    ["IdentityTokens:Audience"] = "Hamoola.Api.Tests",
                    ["IdentityTokens:SigningKeyId"] = "test-key",
                    ["IdentityTokens:SigningKey"] = testKey
                })
                .Build();

            services.AddIdentityModule(configuration, new TestHostEnvironment());
            var userStore = new InMemoryIdentityUserStore();
            services.AddSingleton<IUserStore<ApplicationUser>>(userStore);
            services.AddSingleton<IIdentityPhoneStore>(userStore);
            services.AddSingleton<IIdentitySessionStore, InMemoryIdentitySessionStore>();

            _services = services.BuildServiceProvider();
        }

        public UserManager<ApplicationUser> UserManager => _services.GetRequiredService<UserManager<ApplicationUser>>();
        public IAuthService Auth => _services.GetRequiredService<IAuthService>();

        public async Task<ApplicationUser> CreateUserAsync()
        {
            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = "+967777123456",
                PhoneNumber = "+967777123456",
                PhoneNumberConfirmed = true,
                LockoutEnabled = true
            };
            var result = await UserManager.CreateAsync(user, "StrongPassword123!");
            Assert.True(result.Succeeded, string.Join(";", result.Errors.Select(e => e.Code)));
            return user;
        }

        public async Task<TokenValidatedContext> ValidateAccessTokenAsync(string accessToken)
        {
            using var scope = _services.CreateScope();
            var bearerOptions = scope.ServiceProvider.GetRequiredService<IOptionsMonitor<JwtBearerOptions>>()
                .Get(JwtBearerDefaults.AuthenticationScheme);
            var handler = new JwtSecurityTokenHandler { MapInboundClaims = false };
            var principal = handler.ValidateToken(
                accessToken,
                bearerOptions.TokenValidationParameters,
                out var securityToken);
            var scheme = new AuthenticationScheme(
                JwtBearerDefaults.AuthenticationScheme,
                JwtBearerDefaults.AuthenticationScheme,
                typeof(JwtBearerHandler));
            var context = new TokenValidatedContext(
                new DefaultHttpContext { RequestServices = scope.ServiceProvider },
                scheme,
                bearerOptions)
            {
                Principal = principal,
                SecurityToken = securityToken
            };
            await bearerOptions.Events.OnTokenValidated(context);
            return context;
        }

        public void Dispose() => _services.Dispose();
    }

    private sealed class TestHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Testing";
        public string ApplicationName { get; set; } = "Hamoola.Identity.Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class StoreWithoutSecurityStamp :
        IIdentityPhoneStore,
        IUserStore<ApplicationUser>,
        IUserPasswordStore<ApplicationUser>,
        IUserLockoutStore<ApplicationUser>
    {
        private readonly Dictionary<Guid, ApplicationUser> _users = [];

        public ValueTask<bool> IsAvailableAsync(string phoneNumberE164, CancellationToken cancellationToken) =>
            ValueTask.FromResult(true);

        public Task<IdentityResult> CreateAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            _users[user.Id] = user;
            return Task.FromResult(IdentityResult.Success);
        }

        public Task<IdentityResult> UpdateAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            _users[user.Id] = user;
            return Task.FromResult(IdentityResult.Success);
        }

        public Task<IdentityResult> DeleteAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            _users.Remove(user.Id);
            return Task.FromResult(IdentityResult.Success);
        }

        public Task<ApplicationUser?> FindByIdAsync(string userId, CancellationToken cancellationToken) =>
            Task.FromResult(Guid.TryParse(userId, out var id) ? _users.GetValueOrDefault(id) : null);

        public Task<ApplicationUser?> FindByNameAsync(string normalizedUserName, CancellationToken cancellationToken) =>
            Task.FromResult(_users.Values.FirstOrDefault(u => u.NormalizedUserName == normalizedUserName));

        public void Dispose() { }
        public Task<string> GetUserIdAsync(ApplicationUser user, CancellationToken cancellationToken) => Task.FromResult(user.Id.ToString());
        public Task<string?> GetUserNameAsync(ApplicationUser user, CancellationToken cancellationToken) => Task.FromResult(user.UserName);
        public Task SetUserNameAsync(ApplicationUser user, string? userName, CancellationToken cancellationToken) { user.UserName = userName; return Task.CompletedTask; }
        public Task<string?> GetNormalizedUserNameAsync(ApplicationUser user, CancellationToken cancellationToken) => Task.FromResult(user.NormalizedUserName);
        public Task SetNormalizedUserNameAsync(ApplicationUser user, string? normalizedName, CancellationToken cancellationToken) { user.NormalizedUserName = normalizedName; return Task.CompletedTask; }
        public Task SetPasswordHashAsync(ApplicationUser user, string? passwordHash, CancellationToken cancellationToken) { user.PasswordHash = passwordHash; return Task.CompletedTask; }
        public Task<string?> GetPasswordHashAsync(ApplicationUser user, CancellationToken cancellationToken) => Task.FromResult(user.PasswordHash);
        public Task<bool> HasPasswordAsync(ApplicationUser user, CancellationToken cancellationToken) => Task.FromResult(user.PasswordHash is not null);
        public Task<DateTimeOffset?> GetLockoutEndDateAsync(ApplicationUser user, CancellationToken cancellationToken) => Task.FromResult(user.LockoutEnd);
        public Task SetLockoutEndDateAsync(ApplicationUser user, DateTimeOffset? lockoutEnd, CancellationToken cancellationToken) { user.LockoutEnd = lockoutEnd; return Task.CompletedTask; }
        public Task<int> IncrementAccessFailedCountAsync(ApplicationUser user, CancellationToken cancellationToken) => Task.FromResult(++user.AccessFailedCount);
        public Task ResetAccessFailedCountAsync(ApplicationUser user, CancellationToken cancellationToken) { user.AccessFailedCount = 0; return Task.CompletedTask; }
        public Task<int> GetAccessFailedCountAsync(ApplicationUser user, CancellationToken cancellationToken) => Task.FromResult(user.AccessFailedCount);
        public Task<bool> GetLockoutEnabledAsync(ApplicationUser user, CancellationToken cancellationToken) => Task.FromResult(user.LockoutEnabled);
        public Task SetLockoutEnabledAsync(ApplicationUser user, bool enabled, CancellationToken cancellationToken) { user.LockoutEnabled = enabled; return Task.CompletedTask; }
    }
}
