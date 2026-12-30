using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Hamoola.API.Realtime;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Features.Auth;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Hamoola.Modules.Identity.Infrastructure.Persistence;
using Hamoola.Modules.Staff.APIs;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Application.Features.Auth;
using Hamoola.Modules.Staff.Domain.Entities;
using Hamoola.Modules.Staff.Infrastructure.Persistence;
using Hamoola.Modules.Verification.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class RealtimePhase1BStage2IntegrationTests
{
    private static readonly JwtSecurityTokenHandler TokenHandler = new() { MapInboundClaims = false };

    private static ServiceProvider BuildServiceProvider()
    {
        var baseConfig = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Issuer"] = "hamoola-api",
                ["Jwt:Audience"] = "hamoola-clients",
                ["Jwt:SigningKey"] = "stage2-integration-test-jwt-signing-key-at-least-32-bytes!"
            })
            .AddUserSecrets<RealtimePhase1BStage2IntegrationTests>()
            .AddEnvironmentVariables()
            .Build();

        var testDbConn = IntegrationTestHarness.ResolveTestDatabaseConnectionString(baseConfig);
        var configuration = new ConfigurationBuilder()
            .AddConfiguration(baseConfig)
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Database:ConnectionString"] = testDbConn
            })
            .Build();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddMemoryCache();
        services.AddSignalR();
        services.AddSingleton<IHostEnvironment>(new Stage2TestHostEnvironment(Environments.Development));
        services.AddSingleton<IRealtimeTokenSecurityCache>(sp =>
            new RealtimeTokenSecurityCache(sp.GetRequiredService<IMemoryCache>()));
        services.AddSingleton<IRealtimeHubConnectionRegistry, RealtimeHubConnectionRegistry>();
        services.AddSingleton<IOutboxWakeupChannel, OutboxWakeupChannel>();
        services.AddSingleton<IRealtimeEventPublisher, NoOpRealtimeEventPublisher>();
        services.AddScoped<RealtimeTokenSecurityValidator>();
        services.AddBuildingBlocks(configuration);
        services.AddStaffModule();
        services.AddIdentityModule(configuration);

        return services.BuildServiceProvider();
    }

    private static ClaimsPrincipal ParseJwtPrincipal(string jwt)
    {
        var token = TokenHandler.ReadJwtToken(jwt);
        return new ClaimsPrincipal(new ClaimsIdentity(token.Claims, "Bearer"));
    }

    private static async Task<(User User, UserPortalAccount Account)> SeedActiveUserAsync(
        IdentityDbContext db,
        IPasswordHashingService hasher,
        string password,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var suffix = Random.Shared.Next(1000000, 9999999).ToString();
        var user = User.CreateUnverified(
            "+967",
            $"77{suffix}",
            UserRole.Shipper,
            "أحمد",
            "علي",
            "محمد",
            "سالم",
            "ar",
            now);
        user.MarkPhoneVerified(now);
        user.SetPasswordHash(hasher.HashPassword(user, password));

        var account = UserPortalAccount.CreateInitial(user.Id, "SHIPPER_WEB", PortalAccountType.ShipperIndividual, now);
        db.Set<User>().Add(user);
        db.Set<UserPortalAccount>().Add(account);
        await db.SaveChangesAsync(ct);
        return (user, account);
    }

    private static async Task CleanupUserAsync(IdentityDbContext db, Guid userId, CancellationToken ct)
    {
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"""
            DELETE FROM identity.outbox_messages WHERE source_operation_id = {userId};
            DELETE FROM identity.refresh_tokens WHERE user_id = {userId};
            DELETE FROM identity.trusted_devices WHERE user_id = {userId};
            DELETE FROM identity.user_portal_accounts WHERE user_id = {userId};
            DELETE FROM identity.users WHERE id = {userId};
            """,
            ct);
    }

    [Fact]
    public async Task Immediate401SessionRevoked_AfterLogoutOthersAndPasswordChange_WithoutWaiting60Minutes()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHashingService>();
        var tokenIssuer = scope.ServiceProvider.GetRequiredService<IAccessTokenIssuer>();
        var refreshRepo = scope.ServiceProvider.GetRequiredService<IIdentityRefreshTokenRepository>();
        var devicesHandler = scope.ServiceProvider.GetRequiredService<UserDevicesHandler>();
        var changePasswordHandler = scope.ServiceProvider.GetRequiredService<ChangePasswordHandler>();
        var validator = scope.ServiceProvider.GetRequiredService<RealtimeTokenSecurityValidator>();
        var ct = TestContext.Current.CancellationToken;
        var now = DateTimeOffset.UtcNow;

        var (user, account) = await SeedActiveUserAsync(db, hasher, "Pass1234", now, ct);
        try
        {
            var sessionA = await refreshRepo.CreateAsync(
                user.Id,
                account.Id,
                new IdentityRefreshMetadata("WEB", "dev-a", "127.0.0.1", "Test"),
                now.AddDays(7),
                now.AddDays(14),
                now,
                ct);

            var sessionB = await refreshRepo.CreateAsync(
                user.Id,
                account.Id,
                new IdentityRefreshMetadata("WEB", null, "127.0.0.1", "Test"),
                now.AddDays(7),
                now.AddDays(14),
                now,
                ct);

            var jwtA = tokenIssuer.IssueAccessToken(user, account, 60, sessionA.TokenFamilyId);
            var jwtB = tokenIssuer.IssueAccessToken(user, account, 60, sessionB.TokenFamilyId);

            // Warm L1 cache for both tokens
            Assert.True((await validator.ValidateAsync(ParseJwtPrincipal(jwtA.Token), ct)).IsValid);
            Assert.True((await validator.ValidateAsync(ParseJwtPrincipal(jwtB.Token), ct)).IsValid);

            // Logout others from Session A with missing X-Device-Id (currentDeviceId: null)
            var logoutResult = await devicesHandler.LogoutOthersAsync(user.Id, null, ct, sessionA.TokenFamilyId);
            Assert.True(logoutResult.IsSuccess);

            // Session A remains valid, Session B immediately fails with 401 SESSION_REVOKED
            Assert.True((await validator.ValidateAsync(ParseJwtPrincipal(jwtA.Token), ct)).IsValid);
            var validationB = await validator.ValidateAsync(ParseJwtPrincipal(jwtB.Token), ct);
            Assert.False(validationB.IsValid);
            Assert.Equal(HamoolaAuthConstants.ErrorCodeSessionRevoked, validationB.ErrorCode);

            // Change password increments token_version atomically and invalidates old tokens
            var changeRes = await changePasswordHandler.HandleAsync(
                new ChangePasswordCommand(user.Id, "Pass1234", "NewPass5678", "NewPass5678", sessionA.RawToken),
                ct);
            Assert.True(changeRes.IsSuccess);

            var validationAAfterPw = await validator.ValidateAsync(ParseJwtPrincipal(jwtA.Token), ct);
            Assert.False(validationAAfterPw.IsValid);
            Assert.Equal(HamoolaAuthConstants.ErrorCodeSessionRevoked, validationAAfterPw.ErrorCode);

            var outboxExists = await db.Set<IdentityOutboxMessage>()
                .AsNoTracking()
                .AnyAsync(x => x.SourceOperationId == user.Id && x.EventType == "identity.password.changed", ct);
            Assert.True(outboxExists);
        }
        finally
        {
            await CleanupUserAsync(db, user.Id, ct);
        }
    }

    [Fact]
    public async Task Immediate403DeviceUntrusted_AfterDeleteDevice_AndInRotateAsync()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHashingService>();
        var tokenIssuer = scope.ServiceProvider.GetRequiredService<IAccessTokenIssuer>();
        var refreshRepo = scope.ServiceProvider.GetRequiredService<IIdentityRefreshTokenRepository>();
        var deviceRepo = scope.ServiceProvider.GetRequiredService<ITrustedDeviceRepository>();
        var devicesHandler = scope.ServiceProvider.GetRequiredService<UserDevicesHandler>();
        var refreshHandler = scope.ServiceProvider.GetRequiredService<RefreshTokenHandler>();
        var validator = scope.ServiceProvider.GetRequiredService<RealtimeTokenSecurityValidator>();
        var ct = TestContext.Current.CancellationToken;
        var now = DateTimeOffset.UtcNow;

        var (user, account) = await SeedActiveUserAsync(db, hasher, "Pass1234", now, ct);
        try
        {
            var primary = TrustedDevice.Create(
                user.Id, "primary-dev", "Primary", null, null, "WEB",
                isPrimary: true, "INITIAL_REGISTRATION", null, "127.0.0.1", now);
            var secondary = TrustedDevice.Create(
                user.Id, "secondary-dev", "Secondary", null, null, "WEB",
                isPrimary: false, "DEVICE_OTP", now.AddDays(30), "127.0.0.1", now);
            await deviceRepo.AddAsync(primary, ct);
            await deviceRepo.AddAsync(secondary, ct);

            var sessionSec = await refreshRepo.CreateAsync(
                user.Id,
                account.Id,
                new IdentityRefreshMetadata("WEB", "secondary-dev", "127.0.0.1", "Test"),
                now.AddDays(7),
                now.AddDays(14),
                now,
                ct,
                trustedDeviceId: secondary.Id);

            var jwtSec = tokenIssuer.IssueAccessToken(user, account, 60, sessionSec.TokenFamilyId, secondary.Id);

            // Warm L1 cache
            Assert.True((await validator.ValidateAsync(ParseJwtPrincipal(jwtSec.Token), ct)).IsValid);

            // Delete secondary device
            var removeRes = await devicesHandler.RemoveSecondaryAsync(
                new RemoveTrustedDeviceCommand(user.Id, secondary.Id, "Pass1234"),
                ct);
            Assert.True(removeRes.IsSuccess);

            // 1-minute-old AccessToken immediately fails with 403 DEVICE_UNTRUSTED
            var validationAfterRemove = await validator.ValidateAsync(ParseJwtPrincipal(jwtSec.Token), ct);
            Assert.False(validationAfterRemove.IsValid);
            Assert.Equal(HamoolaAuthConstants.ErrorCodeDeviceUntrusted, validationAfterRemove.ErrorCode);

            // RefreshTokenHandler on a non-revoked token whose trusted_device is revoked returns 403 DEVICE_UNTRUSTED
            var orphanRefresh = await refreshRepo.CreateAsync(
                user.Id,
                account.Id,
                new IdentityRefreshMetadata("WEB", "secondary-dev", "127.0.0.1", "Test"),
                now.AddDays(7),
                now.AddDays(14),
                now,
                ct,
                trustedDeviceId: secondary.Id);

            var rotateRes = await refreshHandler.HandleAsync(
                new RefreshTokenCommand(orphanRefresh.RawToken, new IdentityRefreshMetadata("WEB", "secondary-dev", "127.0.0.1", "Test")),
                ct);
            Assert.True(rotateRes.IsFailure);
            Assert.Equal(HamoolaAuthConstants.ErrorCodeDeviceUntrusted, rotateRes.Error.Code);
        }
        finally
        {
            await CleanupUserAsync(db, user.Id, ct);
        }
    }

    [Fact]
    public async Task RevokeOtherDevicesSessionsAsync_GuardAndNullHandling_WorksSafely()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHashingService>();
        var refreshRepo = scope.ServiceProvider.GetRequiredService<IIdentityRefreshTokenRepository>();
        var ct = TestContext.Current.CancellationToken;
        var now = DateTimeOffset.UtcNow;

        var (user, account) = await SeedActiveUserAsync(db, hasher, "Pass1234", now, ct);
        try
        {
            // All identifiers missing must fail-safe instead of wiping all sessions
            await Assert.ThrowsAsync<InvalidOperationException>(() =>
                refreshRepo.RevokeOtherDevicesSessionsAsync(user.Id, null, null, null, "TEST", now, ct));

            var current = await refreshRepo.CreateAsync(
                user.Id,
                account.Id,
                new IdentityRefreshMetadata("WEB", null, "127.0.0.1", "Test"),
                now.AddDays(7),
                now.AddDays(14),
                now,
                ct,
                trustedDeviceId: null);

            var otherNullTrusted = await refreshRepo.CreateAsync(
                user.Id,
                account.Id,
                new IdentityRefreshMetadata("WEB", null, "127.0.0.1", "Test"),
                now.AddDays(7),
                now.AddDays(14),
                now,
                ct,
                trustedDeviceId: null);

            var revoked = await refreshRepo.RevokeOtherDevicesSessionsAsync(
                user.Id,
                current.TokenFamilyId,
                currentTrustedDeviceId: null,
                currentDeviceId: null,
                "USER_LOGOUT_OTHERS",
                now,
                ct);

            Assert.Contains(otherNullTrusted.TokenFamilyId, revoked);
            Assert.DoesNotContain(current.TokenFamilyId, revoked);

            var active = await refreshRepo.ListActiveSessionsAsync(user.Id, now, ct);
            Assert.Single(active);
            Assert.Equal(current.TokenFamilyId, active[0].TokenFamilyId);
        }
        finally
        {
            await CleanupUserAsync(db, user.Id, ct);
        }
    }

    [Fact]
    public async Task StaffImmediate401SessionRevoked_AfterStaffSessionRevoke()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var staffDb = scope.ServiceProvider.GetRequiredService<StaffDbContext>();
        var staffRefreshRepo = scope.ServiceProvider.GetRequiredService<IStaffRefreshTokenRepository>();
        var staffTokenIssuer = scope.ServiceProvider.GetRequiredService<IAdminAccessTokenIssuer>();
        var logoutHandler = scope.ServiceProvider.GetRequiredService<AdminLogoutHandler>();
        var validator = scope.ServiceProvider.GetRequiredService<RealtimeTokenSecurityValidator>();
        var ct = TestContext.Current.CancellationToken;
        var now = DateTimeOffset.UtcNow;

        var activeStaff = await staffDb.Set<AdminStaff>()
            .AsNoTracking()
            .FirstAsync(x => x.EmploymentStatus == Hamoola.Modules.Staff.Domain.Enums.AdminEmploymentStatus.Active, ct);

        var refresh = await staffRefreshRepo.CreateAsync(
            activeStaff.Id,
            new StaffRefreshMetadata("WEB", "staff-dev-1", "127.0.0.1", "Test"),
            now.AddHours(12),
            now,
            ct);

        try
        {
            var jwt = staffTokenIssuer.IssueAccessToken(activeStaff, ["SUPER_ADMIN"], 60, refresh.TokenFamilyId);
            Assert.True((await validator.ValidateAsync(ParseJwtPrincipal(jwt.Token), ct)).IsValid);

            var logoutRes = await logoutHandler.HandleAsync(new AdminLogoutCommand(refresh.RawToken), ct);
            Assert.True(logoutRes.IsSuccess);

            var afterLogout = await validator.ValidateAsync(ParseJwtPrincipal(jwt.Token), ct);
            Assert.False(afterLogout.IsValid);
            Assert.Equal(HamoolaAuthConstants.ErrorCodeSessionRevoked, afterLogout.ErrorCode);
        }
        finally
        {
            await staffDb.Database.ExecuteSqlInterpolatedAsync(
                $"DELETE FROM staff.refresh_tokens WHERE token_family_id = {refresh.TokenFamilyId};",
                ct);
        }
    }

    [Fact]
    public async Task VerificationQueueRealtimeBroker_BridgesToAdminPermissionSignalR()
    {
        var publisher = new SpyRealtimeEventPublisher();
        var broker = new VerificationQueueRealtimeBroker(realtimePublisher: publisher);

        Assert.True(broker.TrySubscribe(Guid.NewGuid(), out var subId, out var reader));
        broker.NotifyQueueChanged("DOCS_SUBMITTED");

        var sseItem = await reader!.ReadAsync(TestContext.Current.CancellationToken);
        Assert.Equal("DOCS_SUBMITTED", sseItem);
        broker.Unsubscribe(subId);

        // Give fire-and-forget bridge a brief moment to complete
        await Task.Delay(50, TestContext.Current.CancellationToken);
        Assert.Contains(publisher.AdminPermissionEvents, e =>
            e.Permission == "verification.view" &&
            e.Envelope.EventType == "verification.queue.changed");
    }

    [Fact]
    public async Task LoginTwiceOnSameTrustedDevice_RevokesFirstSessionAndInvalidatesAccessTokenImmediately()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHashingService>();
        var loginHandler = scope.ServiceProvider.GetRequiredService<LoginHandler>();
        var validator = scope.ServiceProvider.GetRequiredService<RealtimeTokenSecurityValidator>();
        var ct = TestContext.Current.CancellationToken;
        var now = DateTimeOffset.UtcNow;

        var (user, account) = await SeedActiveUserAsync(db, hasher, "Pass1234", now, ct);
        var trustedDevice = TrustedDevice.Create(
            user.Id,
            "same-device-001",
            "Chrome on Windows",
            "Desktop",
            "Windows",
            "WEB",
            isPrimary: true,
            trustSource: "INITIAL_REGISTRATION",
            trustExpiresAt: null,
            lastSeenIp: "127.0.0.1",
            nowUtc: now);
        db.TrustedDevices.Add(trustedDevice);
        await db.SaveChangesAsync(ct);

        try
        {
            var meta = new IdentityRefreshMetadata("WEB", "same-device-001", "127.0.0.1", "TestAgent", "Chrome on Windows");
            var firstLogin = await loginHandler.HandleAsync(
                new LoginCommand("SHIPPER_WEB", user.CountryCode, user.PhoneNumber, "Pass1234", meta),
                ct);
            Assert.True(firstLogin.IsSuccess);

            // Warm security cache with first access token
            var firstBeforeSecondLogin = await validator.ValidateAsync(
                ParseJwtPrincipal(firstLogin.Value.AccessToken),
                ct);
            Assert.True(firstBeforeSecondLogin.IsValid);

            var secondLogin = await loginHandler.HandleAsync(
                new LoginCommand("SHIPPER_WEB", user.CountryCode, user.PhoneNumber, "Pass1234", meta),
                ct);
            Assert.True(secondLogin.IsSuccess);

            var allTokens = await db.Set<IdentityRefreshToken>()
                .AsNoTracking()
                .Where(x => x.UserId == user.Id && x.PortalAccountId == account.Id && x.TrustedDeviceId == trustedDevice.Id)
                .OrderBy(x => x.CreatedAt)
                .ToListAsync(ct);

            Assert.Equal(2, allTokens.Count);
            Assert.Equal("DEVICE_SESSION_REPLACED", allTokens[0].RevokeReason);
            Assert.NotNull(allTokens[0].RevokedAt);
            Assert.Null(allTokens[1].RevokedAt);

            // First access token must be immediately invalidated (401 SESSION_REVOKED)
            var firstAfterSecondLogin = await validator.ValidateAsync(
                ParseJwtPrincipal(firstLogin.Value.AccessToken),
                ct);
            Assert.False(firstAfterSecondLogin.IsValid);
            Assert.Equal(HamoolaAuthConstants.ErrorCodeSessionRevoked, firstAfterSecondLogin.ErrorCode);

            // Second access token remains valid
            var secondValidation = await validator.ValidateAsync(
                ParseJwtPrincipal(secondLogin.Value.AccessToken),
                ct);
            Assert.True(secondValidation.IsValid);
        }
        finally
        {
            await CleanupUserAsync(db, user.Id, ct);
        }
    }

    private sealed class Stage2TestHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;
        public string ApplicationName { get; set; } = "Hamoola.IntegrationTests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class NoOpRealtimeEventPublisher : IRealtimeEventPublisher
    {
        public Task PublishToAdminStaffAsync(Guid staffId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task PublishToAdminGroupAsync(string groupName, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task PublishToAdminPermissionAsync(string permissionCode, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task PublishToPortalUserAsync(Guid userId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task PublishToPortalAccountAsync(Guid accountId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task PublishToPortalDeviceAsync(Guid trustedDeviceId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task PublishToPortalFamilyAsync(Guid tokenFamilyId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task PublishToPortalGroupAsync(string groupName, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task SignalOutboxWakeupAsync(string moduleName, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class SpyRealtimeEventPublisher : IRealtimeEventPublisher
    {
        public List<(string Permission, SystemEventEnvelope Envelope)> AdminPermissionEvents { get; } = [];
        public Task PublishToAdminStaffAsync(Guid staffId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task PublishToAdminGroupAsync(string groupName, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task PublishToAdminPermissionAsync(string permissionCode, SystemEventEnvelope envelope, CancellationToken cancellationToken = default)
        {
            AdminPermissionEvents.Add((permissionCode, envelope));
            return Task.CompletedTask;
        }
        public Task PublishToPortalUserAsync(Guid userId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task PublishToPortalAccountAsync(Guid accountId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task PublishToPortalDeviceAsync(Guid trustedDeviceId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task PublishToPortalFamilyAsync(Guid tokenFamilyId, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task PublishToPortalGroupAsync(string groupName, SystemEventEnvelope envelope, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task SignalOutboxWakeupAsync(string moduleName, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }
}
