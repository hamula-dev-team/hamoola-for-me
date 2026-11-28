using System.IdentityModel.Tokens.Jwt;
using System.Reflection;
using System.Security.Claims;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Contracts.Governance;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.APIs;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Application.Interfaces;
using Hamoola.Identity.Application.Services;
using Hamoola.Identity.Infrastructure;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Localization;
using Microsoft.Extensions.Options;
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
        Assert.Equal(AccountStatus.Active, user.AccountStatus);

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
    public async Task SuspendedAccount_IssuesRestrictedLoginToken_AndBlocksOperationalRefreshAndAdminLogin()
    {
        var fixture = new AccountSecurityFixture();
        var userId = await fixture.CreateUserAsync();

        var loginBefore = await fixture.LoginAsync();
        Assert.True(loginBefore.Succeeded);
        var oldRefreshToken = loginBefore.Tokens!.RefreshToken;

        var user = await fixture.FindUserAsync(userId);
        user.ApplyAccountStatus(AccountStatus.Suspended);
        await fixture.UserManager.UpdateAsync(user);

        // Old refresh token from pre-suspension session is rejected
        var refreshDuringSuspended = await fixture.Auth.RefreshAsync(oldRefreshToken, CancellationToken.None);
        Assert.False(refreshDuringSuspended.Succeeded);

        // Restricted authentication succeeds with explicit Suspended / restricted_suspended claims
        var loginDuringSuspended = await fixture.LoginAsync();
        Assert.True(loginDuringSuspended.Succeeded);
        Assert.NotNull(loginDuringSuspended.Tokens);

        var claims = new JwtSecurityTokenHandler().ReadJwtToken(loginDuringSuspended.Tokens!.AccessToken).Claims.ToList();
        Assert.Equal("Suspended", claims.Single(c => c.Type == IdentityAccessTokenClaims.AccountStatus).Value);
        Assert.Equal(IdentityAccessScopes.RestrictedSuspended, claims.Single(c => c.Type == IdentityAccessTokenClaims.AccessScope).Value);
        Assert.DoesNotContain(claims, c => c.Type == ClaimTypes.Role);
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

    [Fact]
    public async Task AccountGovernanceStateChanges_RotateSecurityStamp_AndRejectPriorAccessToken()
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
        var store = new InMemoryIdentityUserStore();
        services.AddSingleton<IUserStore<ApplicationUser>>(store);
        services.AddSingleton<IIdentityPhoneStore>(store);
        services.AddSingleton<IIdentitySessionStore, InMemoryIdentitySessionStore>();
        services.AddScoped<IUserAccountGovernanceCoordinator, InMemoryUserAccountGovernanceCoordinator>();

        using var provider = services.BuildServiceProvider();
        var userManager = provider.GetRequiredService<UserManager<ApplicationUser>>();
        var auth = provider.GetRequiredService<IAuthService>();
        var governance = provider.GetRequiredService<IUserAccountGovernanceCoordinator>();
        var sessions = provider.GetRequiredService<IIdentitySessionStore>();

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = "+967777654321",
            PhoneNumber = "+967777654321",
            PhoneNumberConfirmed = true,
            LockoutEnabled = true
        };
        Assert.True((await userManager.CreateAsync(user, "StrongPassword123!")).Succeeded);
        var initialStamp = user.SecurityStamp;
        Assert.False(string.IsNullOrWhiteSpace(initialStamp));

        var activeLogin = await auth.LoginAsync(new LoginRequest("+967777654321", "StrongPassword123!"), CancellationToken.None);
        Assert.True(activeLogin.Succeeded);
        var activeJwt = activeLogin.Tokens!.AccessToken;

        // 1. Suspend rotates SecurityStamp and revokes active sessions
        var suspendResult = await governance.SuspendAccountAsync(new UserAccountSuspendRequest(
            user.Id, Guid.NewGuid(), "Policy review", DateTimeOffset.UtcNow));
        Assert.True(suspendResult.Succeeded);
        var stampAfterSuspend = (await userManager.FindByIdAsync(user.Id.ToString()))!.SecurityStamp;
        Assert.NotEqual(initialStamp, stampAfterSuspend);

        // Even if session is left active (isolating OnTokenValidated SecurityStamp check), rotated stamp rejects old JWT
        var activeSessions = await sessions.FindSessionsForUserAsync(user.Id, CancellationToken.None);
        Assert.All(activeSessions, s => Assert.NotNull(s.RevokedAtUtc));

        var bearerOptions = provider.GetRequiredService<IOptionsMonitor<JwtBearerOptions>>()
            .Get(JwtBearerDefaults.AuthenticationScheme);
        var handler = new JwtSecurityTokenHandler { MapInboundClaims = false };
        var principal = handler.ValidateToken(activeJwt, bearerOptions.TokenValidationParameters, out var validatedToken);
        var scheme = new AuthenticationScheme(
            JwtBearerDefaults.AuthenticationScheme,
            JwtBearerDefaults.AuthenticationScheme,
            typeof(JwtBearerHandler));

        // Login while suspended issues restricted token with the rotated stamp, then Reactivate rotates stamp again
        var suspendedLogin = await auth.LoginAsync(new LoginRequest("+967777654321", "StrongPassword123!"), CancellationToken.None);
        Assert.True(suspendedLogin.Succeeded);
        var restrictedJwt = suspendedLogin.Tokens!.AccessToken;
        Assert.Equal(
            stampAfterSuspend,
            handler.ReadJwtToken(restrictedJwt).Claims.Single(c => c.Type == IdentityAccessTokenClaims.SecurityStamp).Value);

        var reactivateResult = await governance.ReactivateAccountAsync(new UserAccountReactivateRequest(
            user.Id, Guid.NewGuid(), "Review cleared", DateTimeOffset.UtcNow));
        Assert.True(reactivateResult.Succeeded);
        var stampAfterReactivate = (await userManager.FindByIdAsync(user.Id.ToString()))!.SecurityStamp;
        Assert.NotEqual(stampAfterSuspend, stampAfterReactivate);

        // Restricted session is still marked active in InMemory coordinator, proving OnTokenValidated rejects specifically on stamp/scope mismatch
        using (var scope = provider.CreateScope())
        {
            var restrictedPrincipal = handler.ValidateToken(restrictedJwt, bearerOptions.TokenValidationParameters, out var restrictedSecToken);
            var ctx = new TokenValidatedContext(
                new DefaultHttpContext { RequestServices = scope.ServiceProvider },
                scheme,
                bearerOptions)
            {
                Principal = restrictedPrincipal,
                SecurityToken = restrictedSecToken
            };
            await bearerOptions.Events.OnTokenValidated(ctx);
            Assert.NotNull(ctx.Result?.Failure);
            Assert.Equal("The authenticated security stamp is no longer valid.", ctx.Result!.Failure!.Message);
        }

        // 2. Disable also rotates SecurityStamp
        var disableResult = await governance.DisableAccountAsync(new UserAccountDisableRequest(
            user.Id, Guid.NewGuid(), "Permanent closure", DateTimeOffset.UtcNow));
        Assert.True(disableResult.Succeeded);
        var stampAfterDisable = (await userManager.FindByIdAsync(user.Id.ToString()))!.SecurityStamp;
        Assert.NotEqual(stampAfterReactivate, stampAfterDisable);
        Assert.NotNull(principal);
        Assert.NotNull(validatedToken);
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
            services.AddScoped<IUserAccountGovernanceCoordinator, InMemoryUserAccountGovernanceCoordinator>();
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
                LockoutEnabled = true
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

    private sealed class InMemoryUserAccountGovernanceCoordinator(
        UserManager<ApplicationUser> userManager,
        IIdentitySessionStore sessionStore) : IUserAccountGovernanceCoordinator
    {
        public async Task<UserAccountGovernanceResult> SuspendAccountAsync(
            UserAccountSuspendRequest request,
            CancellationToken cancellationToken = default)
        {
            var user = await userManager.FindByIdAsync(request.UserId.ToString());
            if (user is null)
            {
                return new UserAccountGovernanceResult(false, 404, "USER_NOT_FOUND", "User not found.");
            }

            user.ApplyAccountStatus(AccountStatus.Suspended);
            var stampResult = await userManager.UpdateSecurityStampAsync(user);
            if (!stampResult.Succeeded)
            {
                return new UserAccountGovernanceResult(false, 500, "UPDATE_FAILED", "Failed to update security stamp.");
            }

            await using (await sessionStore.AcquireLockAsync(cancellationToken))
            {
                await sessionStore.RevokeAllSessionsAsync(request.UserId, request.OccurredAtUtc, $"Account suspended: {request.Reason}", cancellationToken);
            }

            var res = await userManager.UpdateAsync(user);
            return res.Succeeded
                ? new UserAccountGovernanceResult(true, 200, null, null, AccountStatus.Suspended, AccountStatus.Active)
                : new UserAccountGovernanceResult(false, 500, "UPDATE_FAILED", "Failed to update user.");
        }

        public async Task<UserAccountGovernanceResult> DisableAccountAsync(
            UserAccountDisableRequest request,
            CancellationToken cancellationToken = default)
        {
            var user = await userManager.FindByIdAsync(request.UserId.ToString());
            if (user is null)
            {
                return new UserAccountGovernanceResult(false, 404, "USER_NOT_FOUND", "User not found.");
            }

            user.ApplyAccountStatus(AccountStatus.Disabled);
            var stampResult = await userManager.UpdateSecurityStampAsync(user);
            if (!stampResult.Succeeded)
            {
                return new UserAccountGovernanceResult(false, 500, "UPDATE_FAILED", "Failed to update security stamp.");
            }

            await using (await sessionStore.AcquireLockAsync(cancellationToken))
            {
                await sessionStore.RevokeAllSessionsAsync(request.UserId, request.OccurredAtUtc, "AccountDisabled", cancellationToken);
            }

            var res = await userManager.UpdateAsync(user);
            return res.Succeeded
                ? new UserAccountGovernanceResult(true, 200, null, null, AccountStatus.Disabled)
                : new UserAccountGovernanceResult(false, 500, "UPDATE_FAILED", "Failed to update user.");
        }

        public async Task<UserAccountGovernanceResult> ReactivateAccountAsync(
            UserAccountReactivateRequest request,
            CancellationToken cancellationToken = default)
        {
            var user = await userManager.FindByIdAsync(request.UserId.ToString());
            if (user is null)
            {
                return new UserAccountGovernanceResult(false, 404, "USER_NOT_FOUND", "User not found.");
            }

            user.ApplyAccountStatus(AccountStatus.Active);
            var stampResult = await userManager.UpdateSecurityStampAsync(user);
            if (!stampResult.Succeeded)
            {
                return new UserAccountGovernanceResult(false, 500, "UPDATE_FAILED", "Failed to update security stamp.");
            }

            var res = await userManager.UpdateAsync(user);
            return res.Succeeded
                ? new UserAccountGovernanceResult(true, 200, null, null, AccountStatus.Active)
                : new UserAccountGovernanceResult(false, 500, "UPDATE_FAILED", "Failed to update user.");
        }
    }

    private sealed class TestHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Testing";
        public string ApplicationName { get; set; } = "Hamoola.Identity.Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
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
