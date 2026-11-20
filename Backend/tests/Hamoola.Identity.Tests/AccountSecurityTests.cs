using System.IdentityModel.Tokens.Jwt;
using System.Reflection;
using System.Security.Claims;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.APIs;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Application.Interfaces;
using Hamoola.Identity.Application.Services;
using Hamoola.Identity.Infrastructure;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Localization;
using Xunit;

namespace Hamoola.Identity.Tests;

public sealed class AccountSecurityTests
{
    [Fact]
    public async Task DisablingAccountSetsIsEnabledFalseRevokesAllSessionsAndSavesUser()
    {
        var fixture = new AccountSecurityFixture();
        var userId = await fixture.CreateUserAsync();

        var loginResult = await fixture.LoginAsync();
        Assert.True(loginResult.Succeeded);
        var sessionId = GetSessionId(loginResult.Tokens!.AccessToken);
        Assert.True(fixture.Sessions.IsSessionActive(sessionId, userId, DateTimeOffset.UtcNow));

        var disabled = await fixture.AccountSecurity.DisableAccountAsync(userId, "FraudCheckFailed");

        Assert.True(disabled);

        var user = await fixture.FindUserAsync(userId);
        Assert.False(user.IsEnabled);

        Assert.False(fixture.Sessions.IsSessionActive(sessionId, userId, DateTimeOffset.UtcNow));
        var userSessions = fixture.Sessions.FindSessionsForUser(userId);
        Assert.NotEmpty(userSessions);
        Assert.All(userSessions, session =>
        {
            Assert.NotNull(session.RevokedAtUtc);
            Assert.Equal("AccountDisabled", session.RevocationReason);
        });
    }

    [Fact]
    public async Task DisabledAccountCannotLogin()
    {
        var fixture = new AccountSecurityFixture();
        var userId = await fixture.CreateUserAsync();

        await fixture.AccountSecurity.DisableAccountAsync(userId, "Violation");

        var loginResult = await fixture.LoginAsync();

        Assert.False(loginResult.Succeeded);
        Assert.Equal(AuthenticationFailure.InvalidCredentials, loginResult.Failure);
    }

    [Fact]
    public async Task DisabledAccountCannotRefreshTokens()
    {
        var fixture = new AccountSecurityFixture();
        var userId = await fixture.CreateUserAsync();

        var loginResult = await fixture.LoginAsync();
        Assert.True(loginResult.Succeeded);
        var refreshToken = loginResult.Tokens!.RefreshToken;

        await fixture.AccountSecurity.DisableAccountAsync(userId, "Suspended");

        var refreshResult = await fixture.Auth.RefreshAsync(refreshToken, CancellationToken.None);

        Assert.False(refreshResult.Succeeded);
        Assert.Equal(AuthenticationFailure.InvalidRefreshToken, refreshResult.Failure);
    }

    [Fact]
    public async Task ReactivateAccountSetsIsEnabledTrueAndAllowsLoginAgain()
    {
        var fixture = new AccountSecurityFixture();
        var userId = await fixture.CreateUserAsync();

        await fixture.AccountSecurity.DisableAccountAsync(userId, "TemporaryHold");

        var loginWhileDisabled = await fixture.LoginAsync();
        Assert.False(loginWhileDisabled.Succeeded);

        var reactivated = await fixture.AccountSecurity.ReactivateAccountAsync(userId);
        Assert.True(reactivated);

        var user = await fixture.FindUserAsync(userId);
        Assert.True(user.IsEnabled);

        var loginAfterReactivation = await fixture.LoginAsync();
        Assert.True(loginAfterReactivation.Succeeded);
        Assert.NotNull(loginAfterReactivation.Tokens);

        var newSessionId = GetSessionId(loginAfterReactivation.Tokens.AccessToken);
        Assert.True(fixture.Sessions.IsSessionActive(newSessionId, userId, DateTimeOffset.UtcNow));

        var refreshed = await fixture.Auth.RefreshAsync(loginAfterReactivation.Tokens.RefreshToken, CancellationToken.None);
        Assert.True(refreshed.Succeeded);
        Assert.NotNull(refreshed.Tokens);
    }

    [Fact]
    public async Task GetAccountSecurityAsyncReturnsCorrectDetails()
    {
        var fixture = new AccountSecurityFixture();
        var userId = await fixture.CreateUserAsync("+967777999888");

        var initialSecurity = await fixture.AccountSecurity.GetAccountSecurityAsync(userId);
        Assert.NotNull(initialSecurity);
        Assert.Equal(userId, initialSecurity.UserId);
        Assert.Equal("+967777999888", initialSecurity.PhoneNumber);
        Assert.True(initialSecurity.IsEnabled);
        Assert.False(initialSecurity.IsLockedOut);
        Assert.Null(initialSecurity.LockoutEnd);
        Assert.Equal(0, initialSecurity.ActiveSessionsCount);

        var loginResult = await fixture.LoginAsync("+967777999888");
        Assert.True(loginResult.Succeeded);

        var securityWithSession = await fixture.AccountSecurity.GetAccountSecurityAsync(userId);
        Assert.NotNull(securityWithSession);
        Assert.Equal(1, securityWithSession.ActiveSessionsCount);

        await fixture.AccountSecurity.DisableAccountAsync(userId, "AdminReview");

        var securityAfterDisable = await fixture.AccountSecurity.GetAccountSecurityAsync(userId);
        Assert.NotNull(securityAfterDisable);
        Assert.False(securityAfterDisable.IsEnabled);
        Assert.Equal(0, securityAfterDisable.ActiveSessionsCount);
    }

    [Fact]
    public async Task GetMyAccountSecurityAsyncReturnsSummaryForCurrentUser()
    {
        var fixture = new AccountSecurityFixture();
        var userId = await fixture.CreateUserAsync("+967777111222");

        var loginResult = await fixture.LoginAsync("+967777111222");
        Assert.True(loginResult.Succeeded);

        var summary = await fixture.AccountSecurity.GetMyAccountSecurityAsync(userId);
        Assert.NotNull(summary);
        Assert.Equal(userId, summary.UserId);
        Assert.Equal("+967777111222", summary.PhoneNumber);
        Assert.True(summary.IsEnabled);
        Assert.False(summary.IsLockedOut);
        Assert.Equal(1, summary.ActiveSessionsCount);
    }

    [Fact]
    public async Task OperationsOnNonExistentUserReturnFalseOrNull()
    {
        var fixture = new AccountSecurityFixture();
        var randomUserId = Guid.NewGuid();

        Assert.False(await fixture.AccountSecurity.DisableAccountAsync(randomUserId, "Missing"));
        Assert.False(await fixture.AccountSecurity.ReactivateAccountAsync(randomUserId));
        Assert.Null(await fixture.AccountSecurity.GetAccountSecurityAsync(randomUserId));
        Assert.Null(await fixture.AccountSecurity.GetMyAccountSecurityAsync(randomUserId));
    }

    [Fact]
    public void ControllerEndpointsHaveExpectedRoutesAndAuthorizationAttributes()
    {
        var controllerType = typeof(AccountSecurityController);

        var disableMethod = controllerType.GetMethod(nameof(AccountSecurityController.DisableAccount));
        Assert.NotNull(disableMethod);
        var disableHttp = disableMethod.GetCustomAttribute<HttpPostAttribute>();
        Assert.NotNull(disableHttp);
        Assert.Equal("accounts/{userId:guid}/disable", disableHttp.Template);
        var disableAuth = disableMethod.GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(disableAuth);
        Assert.Equal($"{IdentityRoleNames.SuperAdmin},{IdentityRoleNames.Admin}", disableAuth.Roles);

        var reactivateMethod = controllerType.GetMethod(nameof(AccountSecurityController.ReactivateAccount));
        Assert.NotNull(reactivateMethod);
        var reactivateHttp = reactivateMethod.GetCustomAttribute<HttpPostAttribute>();
        Assert.NotNull(reactivateHttp);
        Assert.Equal("accounts/{userId:guid}/reactivate", reactivateHttp.Template);
        var reactivateAuth = reactivateMethod.GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(reactivateAuth);
        Assert.Equal($"{IdentityRoleNames.SuperAdmin},{IdentityRoleNames.Admin}", reactivateAuth.Roles);

        var getSecurityMethod = controllerType.GetMethod(nameof(AccountSecurityController.GetAccountSecurity));
        Assert.NotNull(getSecurityMethod);
        var getSecurityHttp = getSecurityMethod.GetCustomAttribute<HttpGetAttribute>();
        Assert.NotNull(getSecurityHttp);
        Assert.Equal("accounts/{userId:guid}/security", getSecurityHttp.Template);
        var getSecurityAuth = getSecurityMethod.GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(getSecurityAuth);
        Assert.Equal($"{IdentityRoleNames.SuperAdmin},{IdentityRoleNames.Admin}", getSecurityAuth.Roles);

        var getMySecurityMethod = controllerType.GetMethod(nameof(AccountSecurityController.GetMyAccountSecurity));
        Assert.NotNull(getMySecurityMethod);
        var getMySecurityHttp = getMySecurityMethod.GetCustomAttribute<HttpGetAttribute>();
        Assert.NotNull(getMySecurityHttp);
        Assert.Equal("account/security", getMySecurityHttp.Template);
        var getMySecurityAuth = getMySecurityMethod.GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(getMySecurityAuth);
        Assert.Null(getMySecurityAuth.Roles);
    }

    [Fact]
    public async Task ControllerDisableAndReactivateEndpointsSucceedForExistingUser()
    {
        var fixture = new AccountSecurityFixture();
        var userId = await fixture.CreateUserAsync("+967777333444");
        var controller = fixture.CreateController();

        var disableResult = await controller.DisableAccount(
            userId,
            new DisableAccountRequest("PolicyViolation"),
            CancellationToken.None);

        var okDisable = Assert.IsType<OkObjectResult>(disableResult);
        var disableResponse = Assert.IsType<ApiResponse<object>>(okDisable.Value);
        Assert.True(disableResponse.Succeeded);

        var user = await fixture.FindUserAsync(userId);
        Assert.False(user.IsEnabled);

        var reactivateResult = await controller.ReactivateAccount(userId, CancellationToken.None);
        var okReactivate = Assert.IsType<OkObjectResult>(reactivateResult);
        var reactivateResponse = Assert.IsType<ApiResponse<object>>(okReactivate.Value);
        Assert.True(reactivateResponse.Succeeded);

        user = await fixture.FindUserAsync(userId);
        Assert.True(user.IsEnabled);
    }

    [Fact]
    public async Task ControllerGetSecurityEndpointsReturnData()
    {
        var fixture = new AccountSecurityFixture();
        var userId = await fixture.CreateUserAsync("+967777555666");
        var controller = fixture.CreateController(userId);

        var adminSecurityResult = await controller.GetAccountSecurity(userId, CancellationToken.None);
        var okAdminSecurity = Assert.IsType<OkObjectResult>(adminSecurityResult);
        var adminResponse = Assert.IsType<ApiResponse<AccountSecurityDetails>>(okAdminSecurity.Value);
        Assert.True(adminResponse.Succeeded);
        Assert.Equal(userId, adminResponse.Data!.UserId);

        var mySecurityResult = await controller.GetMyAccountSecurity(CancellationToken.None);
        var okMySecurity = Assert.IsType<OkObjectResult>(mySecurityResult);
        var myResponse = Assert.IsType<ApiResponse<AccountSecuritySummary>>(okMySecurity.Value);
        Assert.True(myResponse.Succeeded);
        Assert.Equal(userId, myResponse.Data!.UserId);
    }

    [Fact]
    public async Task ControllerReturnsNotFoundForNonExistentUser()
    {
        var fixture = new AccountSecurityFixture();
        var controller = fixture.CreateController();
        var missingUserId = Guid.NewGuid();

        var disableResult = await controller.DisableAccount(missingUserId, null, CancellationToken.None);
        Assert.IsType<NotFoundObjectResult>(disableResult);

        var reactivateResult = await controller.ReactivateAccount(missingUserId, CancellationToken.None);
        Assert.IsType<NotFoundObjectResult>(reactivateResult);

        var getSecurityResult = await controller.GetAccountSecurity(missingUserId, CancellationToken.None);
        Assert.IsType<NotFoundObjectResult>(getSecurityResult);
    }

    [Fact]
    public async Task ControllerGetMyAccountSecurityReturnsUnauthorizedWhenSubClaimMissing()
    {
        var fixture = new AccountSecurityFixture();
        var controller = fixture.CreateController(userId: null);

        var result = await controller.GetMyAccountSecurity(CancellationToken.None);
        Assert.IsType<UnauthorizedObjectResult>(result);
    }

    private static Guid GetSessionId(string accessToken) =>
        Guid.Parse(new JwtSecurityTokenHandler().ReadJwtToken(accessToken).Claims
            .Single(claim => claim.Type == "sid").Value);

    private sealed class AccountSecurityFixture
    {
        private readonly ServiceProvider _services;
        private readonly IServiceScopeFactory _scopeFactory;

        public AccountSecurityFixture()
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
            services.AddScoped<IAccountSecurityService, AccountSecurityService>();
            services.AddSingleton<IStringLocalizer<SharedResource>, TestLocalizer<SharedResource>>();

            _services = services.BuildServiceProvider();
            _scopeFactory = _services.GetRequiredService<IServiceScopeFactory>();
            Sessions = _services.GetRequiredService<IIdentitySessionStore>();
            AccountSecurity = _services.GetRequiredService<IAccountSecurityService>();
            Auth = _services.GetRequiredService<IAuthService>();
            Localizer = _services.GetRequiredService<IStringLocalizer<SharedResource>>();
        }

        public InMemoryIdentityUserStore Store { get; }
        public TestIdentityRoleAssignments RoleAssignments { get; } = new();
        public IIdentitySessionStore Sessions { get; }
        public IAccountSecurityService AccountSecurity { get; }
        public IAuthService Auth { get; }
        public IStringLocalizer<SharedResource> Localizer { get; }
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

        public async Task<Guid> CreateUserAsync(string phoneNumber = "+967777123456")
        {
            var userId = Guid.NewGuid();
            var user = new ApplicationUser
            {
                Id = userId,
                UserName = phoneNumber,
                PhoneNumber = phoneNumber,
                PhoneNumberConfirmed = true,
                LockoutEnabled = true,
                IsEnabled = true
            };
            var result = await UserManager.CreateAsync(user, "StrongPassword123!");
            Assert.True(result.Succeeded, string.Join(";", result.Errors.Select(error => error.Code)));
            return user.Id;
        }

        public async Task<ApplicationUser> FindUserAsync(Guid userId) =>
            Assert.IsType<ApplicationUser>(await UserManager.FindByIdAsync(userId.ToString()));

        public async Task<AuthenticationResult> LoginAsync(string phoneNumber = "+967777123456", string password = "StrongPassword123!")
        {
            using var scope = _scopeFactory.CreateScope();
            return await scope.ServiceProvider.GetRequiredService<IAuthService>().LoginAsync(
                new LoginRequest(phoneNumber, password),
                CancellationToken.None);
        }

        public AccountSecurityController CreateController(Guid? userId = null)
        {
            var controller = new AccountSecurityController(AccountSecurity, Localizer);
            var claims = new List<Claim>();
            if (userId.HasValue)
            {
                claims.Add(new Claim("sub", userId.Value.ToString("D")));
            }

            var identity = new ClaimsIdentity(claims, "TestAuth");
            controller.ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(identity)
                }
            };
            return controller;
        }
    }

    private sealed class TestIdentityRoleAssignments : IIdentityRoleAssignments
    {
        private readonly Dictionary<Guid, IReadOnlyList<string>> _assignments = [];

        public void Assign(Guid userId, params string[] roles) => _assignments[userId] = roles;

        public void Clear(Guid userId) => _assignments.Remove(userId);

        public IReadOnlyList<string> GetRoles(Guid userId) =>
            _assignments.TryGetValue(userId, out var roles) ? roles : Array.Empty<string>();
    }

    private sealed class TestLocalizer<T> : IStringLocalizer<T>
    {
        public LocalizedString this[string name] => new(name, name);
        public LocalizedString this[string name, params object[] arguments] => new(name, string.Format(name, arguments));
        public IEnumerable<LocalizedString> GetAllStrings(bool includeParentCultures) => Enumerable.Empty<LocalizedString>();
    }
}
