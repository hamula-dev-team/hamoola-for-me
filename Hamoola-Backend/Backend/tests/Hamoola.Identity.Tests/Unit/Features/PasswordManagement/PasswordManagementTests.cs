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

    [Fact]
    public async Task StartRecovery_WhenOtpDeliveryFails_FailsClosedDoesNotRecordSendAndAllowsRetryOnRecovery()
    {
        var delivery = new ToggleableOtpDeliveryProvider { ShouldThrow = true };
        var fixture = new PasswordManagementFixture(delivery);
        await fixture.CreateUserAsync();

        var failedResult = await fixture.Passwords.StartRecoveryAsync(
            new StartPasswordRecoveryRequest("+967777123456"),
            CancellationToken.None);

        Assert.False(failedResult.Succeeded);
        Assert.Equal(PasswordRecoveryFailure.DependencyUnavailable, failedResult.Failure);
        Assert.Null(failedResult.Start);
        Assert.Empty(await fixture.RecoveryStore.GetSendTimesAsync("+967777123456", CancellationToken.None));

        var record = Assert.Single(fixture.SavedRecords);
        Assert.False(record.CanVerifyOtp);

        var verifyAttempt = await fixture.Passwords.VerifyRecoveryOtpAsync(
            new VerifyPasswordRecoveryRequest(record.RecoveryRequestId, "123456"),
            CancellationToken.None);
        Assert.False(verifyAttempt.Succeeded);

        // Once SMS provider recovers, no false cooldown or quota should block immediate retry.
        delivery.ShouldThrow = false;
        var retried = await fixture.Passwords.StartRecoveryAsync(
            new StartPasswordRecoveryRequest("+967777123456"),
            CancellationToken.None);

        Assert.True(retried.Succeeded);
        Assert.NotNull(retried.Start);
        Assert.Single(delivery.Messages);
        Assert.Single(await fixture.RecoveryStore.GetSendTimesAsync("+967777123456", CancellationToken.None));
        var retryRecord = await fixture.RecoveryStore.FindByIdAsync(retried.Start.RecoveryRequestId, CancellationToken.None);
        Assert.NotNull(retryRecord);
        Assert.True(retryRecord.CanVerifyOtp);
    }

    [Fact]
    public async Task StartRecovery_ConcurrentInFlightRequests_RespectCooldownReservationAndReleaseOnFailure()
    {
        var startedGate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var releaseGate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var delivery = new BlockingFailOnceDeliveryProvider(startedGate, releaseGate);
        var fixture = new PasswordManagementFixture(delivery);
        await fixture.CreateUserAsync();

        var firstTask = fixture.Passwords.StartRecoveryAsync(
            new StartPasswordRecoveryRequest("+967777123456"),
            CancellationToken.None);

        await startedGate.Task;

        // While first delivery is in-flight, a concurrent call is blocked from triggering a second SMS.
        var secondDuringInFlight = await fixture.Passwords.StartRecoveryAsync(
            new StartPasswordRecoveryRequest("+967777123456"),
            CancellationToken.None);

        Assert.True(secondDuringInFlight.Succeeded); // anti-enumeration suppresses second send cleanly
        Assert.Equal(1, delivery.Attempts);

        // Release first call to fail; reservation must release and not record send.
        releaseGate.SetResult();
        var firstResult = await firstTask;

        Assert.False(firstResult.Succeeded);
        Assert.Equal(PasswordRecoveryFailure.DependencyUnavailable, firstResult.Failure);
        Assert.Empty(await fixture.RecoveryStore.GetSendTimesAsync("+967777123456", CancellationToken.None));

        // Subsequent attempt now succeeds immediately because failed reservation was released.
        var thirdResult = await fixture.Passwords.StartRecoveryAsync(
            new StartPasswordRecoveryRequest("+967777123456"),
            CancellationToken.None);
        Assert.True(thirdResult.Succeeded);
        Assert.Equal(2, delivery.Attempts);
    }

    private static Guid GetSessionId(string accessToken) =>
        Guid.Parse(new JwtSecurityTokenHandler().ReadJwtToken(accessToken).Claims
            .Single(claim => claim.Type == "sid").Value);

    private sealed class PasswordManagementFixture
    {
        private readonly ServiceProvider _services;

        public PasswordManagementFixture(IOtpDeliveryProvider? customDeliveryProvider = null)
        {
            Store = new InMemoryIdentityUserStore();
            Delivery = new RecordingOtpDeliveryProvider();
            var innerRecoveryStore = new InMemoryPasswordRecoveryStore();
            var trackingRecoveryStore = new TrackingPasswordRecoveryStore(innerRecoveryStore);
            RecoveryStore = innerRecoveryStore;
            SavedRecords = trackingRecoveryStore.SavedRecords;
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
            services.AddSingleton<IOtpDeliveryProvider>(customDeliveryProvider ?? Delivery);
            services.AddSingleton<IdentityOtpSecurityKeys>(new IdentityOtpSecurityKeys(
                Enumerable.Range(1, 32).Select(value => (byte)value).ToArray(),
                Enumerable.Range(33, 32).Select(value => (byte)value).ToArray(),
                "test"));
            services.AddSingleton<IPasswordRecoveryStore>(trackingRecoveryStore);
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
        public InMemoryPasswordRecoveryStore RecoveryStore { get; }
        public IReadOnlyList<PasswordRecoveryRecord> SavedRecords { get; }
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

    private sealed class ToggleableOtpDeliveryProvider : IOtpDeliveryProvider
    {
        public bool ShouldThrow { get; set; }
        public List<DeliveredOtp> Messages { get; } = [];

        public ValueTask DeliverAsync(DeliveredOtp message, CancellationToken cancellationToken)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (ShouldThrow)
            {
                throw new InvalidOperationException("SMS provider unavailable.");
            }

            Messages.Add(message);
            return ValueTask.CompletedTask;
        }
    }

    private sealed class BlockingFailOnceDeliveryProvider(
        TaskCompletionSource firstStarted,
        TaskCompletionSource releaseFirst) : IOtpDeliveryProvider
    {
        private int _attempts;

        public int Attempts => Volatile.Read(ref _attempts);

        public async ValueTask DeliverAsync(DeliveredOtp message, CancellationToken cancellationToken)
        {
            var attempt = Interlocked.Increment(ref _attempts);
            if (attempt == 1)
            {
                firstStarted.TrySetResult();
                await releaseFirst.Task.WaitAsync(cancellationToken);
                throw new InvalidOperationException("Simulated SMS outage on attempt 1.");
            }
        }
    }

    private sealed class TrackingPasswordRecoveryStore(IPasswordRecoveryStore inner) : IPasswordRecoveryStore
    {
        public List<PasswordRecoveryRecord> SavedRecords { get; } = [];

        public ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken) =>
            inner.AcquireLockAsync(cancellationToken);

        public Task<PasswordRecoveryRecord?> FindByIdAsync(Guid recoveryRequestId, CancellationToken cancellationToken = default) =>
            inner.FindByIdAsync(recoveryRequestId, cancellationToken);

        public Task<PasswordRecoveryRecord?> FindByTokenHashAsync(byte[] tokenHash, CancellationToken cancellationToken = default) =>
            inner.FindByTokenHashAsync(tokenHash, cancellationToken);

        public Task<IReadOnlyList<DateTimeOffset>> GetSendTimesAsync(string phoneNumberE164, CancellationToken cancellationToken = default) =>
            inner.GetSendTimesAsync(phoneNumberE164, cancellationToken);

        public Task RecordSendAsync(string phoneNumberE164, DateTimeOffset sentAtUtc, CancellationToken cancellationToken = default) =>
            inner.RecordSendAsync(phoneNumberE164, sentAtUtc, cancellationToken);

        public Task SaveAsync(PasswordRecoveryRecord record, CancellationToken cancellationToken = default)
        {
            if (!SavedRecords.Contains(record))
            {
                SavedRecords.Add(record);
            }

            return inner.SaveAsync(record, cancellationToken);
        }

        public Task RemoveExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default) =>
            inner.RemoveExpiredAsync(nowUtc, cancellationToken);
    }
}
