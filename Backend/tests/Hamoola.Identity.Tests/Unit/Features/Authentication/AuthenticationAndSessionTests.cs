using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Application.Interfaces;
using Hamoola.Identity.Application.Services;
using Hamoola.Identity.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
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
}
