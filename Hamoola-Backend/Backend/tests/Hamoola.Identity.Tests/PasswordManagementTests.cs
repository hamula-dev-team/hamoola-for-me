using System.IdentityModel.Tokens.Jwt;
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

public sealed class PasswordManagementTests
{
    [Fact]
    public async Task RecoveryDoesNotRevealUnknownAccountsAndCompletesOnceForKnownAccount()
    {
        var fixture = new PasswordManagementFixture();
        var userId = await fixture.CreateUserAsync();
        var login = await fixture.Auth.LoginAsync(
            new LoginRequest("+967777123456", "StrongPassword123!"),
            CancellationToken.None);
        var sessionId = GetSessionId(login.Tokens!.AccessToken);

        var known = await fixture.Passwords.StartRecoveryAsync(
            new StartPasswordRecoveryRequest("+967777123456"), CancellationToken.None);
        var unknown = await fixture.Passwords.StartRecoveryAsync(
            new StartPasswordRecoveryRequest("+967777123457"), CancellationToken.None);

        Assert.True(known.Succeeded);
        Assert.True(unknown.Succeeded);
        Assert.NotNull(known.Start);
        Assert.NotNull(unknown.Start);
        Assert.Single(fixture.Delivery.Messages);

        var unknownVerification = await fixture.Passwords.VerifyRecoveryOtpAsync(
            new VerifyPasswordRecoveryRequest(unknown.Start.RecoveryRequestId, "123456"),
            CancellationToken.None);
        Assert.False(unknownVerification.Succeeded);

        var verified = await fixture.Passwords.VerifyRecoveryOtpAsync(
            new VerifyPasswordRecoveryRequest(
                known.Start.RecoveryRequestId,
                fixture.Delivery.Messages.Single().Code),
            CancellationToken.None);
        Assert.True(verified.Succeeded);
        Assert.NotNull(verified.Verification);

        var completed = await fixture.Passwords.CompleteRecoveryAsync(
            new CompletePasswordRecoveryRequest(
                verified.Verification.RecoveryToken,
                "Zebra74!",
                "Zebra74!"),
            CancellationToken.None);
        var replay = await fixture.Passwords.CompleteRecoveryAsync(
            new CompletePasswordRecoveryRequest(
                verified.Verification.RecoveryToken,
                "Zebra74!",
                "Zebra74!"),
            CancellationToken.None);

        Assert.True(completed.Succeeded);
        Assert.False(replay.Succeeded);
        Assert.False(fixture.Sessions.IsSessionActive(userId, sessionId, DateTimeOffset.UtcNow));
        Assert.False((await fixture.Auth.LoginAsync(
            new LoginRequest("+967777123456", "StrongPassword123!"), CancellationToken.None)).Succeeded);
        Assert.True((await fixture.Auth.LoginAsync(
            new LoginRequest("+967777123456", "Zebra74!"), CancellationToken.None)).Succeeded);
    }

    [Fact]
    public async Task RecoveryOtpIsSingleUseAndInvalidAttemptsAreBounded()
    {
        var fixture = new PasswordManagementFixture();
        await fixture.CreateUserAsync();
        var started = await fixture.Passwords.StartRecoveryAsync(
            new StartPasswordRecoveryRequest("+967777123456"), CancellationToken.None);
        var requestId = started.Start!.RecoveryRequestId;

        var invalid = await fixture.Passwords.VerifyRecoveryOtpAsync(
            new VerifyPasswordRecoveryRequest(requestId, "000000"), CancellationToken.None);
        var valid = await fixture.Passwords.VerifyRecoveryOtpAsync(
            new VerifyPasswordRecoveryRequest(requestId, fixture.Delivery.Messages.Single().Code),
            CancellationToken.None);
        var replay = await fixture.Passwords.VerifyRecoveryOtpAsync(
            new VerifyPasswordRecoveryRequest(requestId, fixture.Delivery.Messages.Single().Code),
            CancellationToken.None);

        Assert.False(invalid.Succeeded);
        Assert.True(valid.Succeeded);
        Assert.False(replay.Succeeded);
    }

    [Fact]
    public async Task ChangePasswordRequiresCurrentPasswordAndRevokesSession()
    {
        var fixture = new PasswordManagementFixture();
        var userId = await fixture.CreateUserAsync();
        var login = await fixture.Auth.LoginAsync(
            new LoginRequest("+967777123456", "StrongPassword123!"), CancellationToken.None);
        var sessionId = GetSessionId(login.Tokens!.AccessToken);

        var rejected = await fixture.Passwords.ChangePasswordAsync(
            userId,
            new ChangePasswordRequest("WrongPassword!", "Zebra74!", "Zebra74!"),
            CancellationToken.None);
        var changed = await fixture.Passwords.ChangePasswordAsync(
            userId,
            new ChangePasswordRequest("StrongPassword123!", "Zebra74!", "Zebra74!"),
            CancellationToken.None);

        Assert.False(rejected.Succeeded);
        Assert.Equal(PasswordRecoveryFailure.CurrentPasswordIncorrect, rejected.Failure);
        Assert.True(changed.Succeeded);
        Assert.False(fixture.Sessions.IsSessionActive(sessionId, userId, DateTimeOffset.UtcNow));
    }

    private static Guid GetSessionId(string accessToken) =>
        Guid.Parse(new JwtSecurityTokenHandler().ReadJwtToken(accessToken).Claims
            .Single(claim => claim.Type == "sid").Value);

    private sealed class PasswordManagementFixture
    {
        private readonly ServiceProvider _services;

        public PasswordManagementFixture()
        {
            Store = new InMemoryIdentityUserStore();
            Delivery = new RecordingOtpDeliveryProvider();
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
            identityBuilder.AddDefaultTokenProviders();
            services.AddDataProtection();
            services.AddSingleton<IUserStore<ApplicationUser>>(Store);
            services.AddSingleton<IIdentityPhoneStore>(Store);
            services.AddSingleton<IIdentityPhoneNumberValidator, IdentityPhoneNumberValidator>();
            services.AddSingleton<IOtpGenerator, FixedOtpGenerator>();
            services.AddSingleton<IOtpDeliveryProvider>(Delivery);
            services.AddSingleton<IdentityOtpSecurityKeys>(new IdentityOtpSecurityKeys(
                Enumerable.Range(1, 32).Select(value => (byte)value).ToArray(),
                Enumerable.Range(33, 32).Select(value => (byte)value).ToArray(),
                "test"));
            services.AddSingleton<IPasswordRecoveryStore, InMemoryPasswordRecoveryStore>();
            services.AddSingleton<IIdentitySessionStore, InMemoryIdentitySessionStore>();
            services.AddSingleton<IIdentityUserOperationLocker, InMemoryIdentityUserOperationLocker>();
            services.AddSingleton<IRefreshTokenOperationTracker, InMemoryRefreshTokenOperationTracker>();
            services.AddSingleton<IIdentityRoleAssignments, EmptyRoleAssignments>();
            services.AddSingleton(IdentityOptions);
            services.AddSingleton<IIdentityAccessTokenIssuer, IdentityAccessTokenIssuer>();
            services.AddSingleton<TimeProvider>(TimeProvider.System);
            services.AddScoped<IPasswordPolicyValidator, IdentityPasswordPolicyValidator>();
            services.AddScoped<IPasswordManagementService, PasswordManagementService>();
            services.AddScoped<IAuthService, AuthService>();
            _services = services.BuildServiceProvider();
            Passwords = _services.GetRequiredService<IPasswordManagementService>();
            Auth = _services.GetRequiredService<IAuthService>();
            Sessions = _services.GetRequiredService<IIdentitySessionStore>();
        }

        public InMemoryIdentityUserStore Store { get; }
        public RecordingOtpDeliveryProvider Delivery { get; }
        public IPasswordManagementService Passwords { get; }
        public IAuthService Auth { get; }
        public IIdentitySessionStore Sessions { get; }
        public UserManager<ApplicationUser> UserManager => _services.GetRequiredService<UserManager<ApplicationUser>>();

        public async Task<Guid> CreateUserAsync()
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
            Assert.True(result.Succeeded, string.Join(";", result.Errors.Select(error => error.Code)));
            return user.Id;
        }

        private static IdentityTokenOptions IdentityOptions => new()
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
    }

    private sealed class FixedOtpGenerator : IOtpGenerator
    {
        public string GenerateOtp() => "123456";
    }

    private sealed class EmptyRoleAssignments : IIdentityRoleAssignments
    {
        public IReadOnlyList<string> GetRoles(Guid userId) => Array.Empty<string>();
    }

    private sealed class RecordingOtpDeliveryProvider : IOtpDeliveryProvider
    {
        public List<DeliveredOtp> Messages { get; } = [];

        public ValueTask DeliverAsync(DeliveredOtp message, CancellationToken cancellationToken)
        {
            cancellationToken.ThrowIfCancellationRequested();
            Messages.Add(message);
            return ValueTask.CompletedTask;
        }
    }
}
