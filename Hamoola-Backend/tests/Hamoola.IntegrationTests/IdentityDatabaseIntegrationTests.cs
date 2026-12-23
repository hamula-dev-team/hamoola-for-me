using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.APIs;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Identity.Application.Features.Auth;
using Hamoola.Modules.Identity.Application.Features.Nationalities;
using Hamoola.Modules.Identity.Application.Features.Portals;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Infrastructure.Health;
using Hamoola.Modules.Identity.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class IdentityDatabaseIntegrationTests
{
    private static ServiceProvider BuildServiceProvider()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Issuer"] = "hamoola-api",
                ["Jwt:Audience"] = "hamoola-clients"
            })
            .AddUserSecrets<IdentityDatabaseIntegrationTests>()
            .AddEnvironmentVariables()
            .Build();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton<IHostEnvironment>(new TestHostEnvironment(Environments.Development));
        services.AddBuildingBlocks(configuration);
        services.AddStaffModule();
        services.AddIdentityModule(configuration);
        // Prevent automated test runs from firing real SIM SMS messages to random test numbers
        services.AddScoped<IOtpDeliverySender, NonSendingTestOtpDeliverySender>();

        return services.BuildServiceProvider();
    }

    [Fact]
    public async Task IdentityDbContext_LiveDatabase_HasZeroPendingMigrations()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();

        var pending = await dbContext.Database.GetPendingMigrationsAsync(TestContext.Current.CancellationToken);

        Assert.Empty(pending);
    }

    [Fact]
    public async Task GetPortalsHandler_LiveDatabase_ReturnsAll6ConfiguredPortals()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var handler = scope.ServiceProvider.GetRequiredService<GetPortalsHandler>();

        var result = await handler.HandleAsync(includeInactive: false, TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal(6, result.Value.Count);
    }

    [Theory]
    [InlineData("SHIPPER")]
    [InlineData("DRIVER")]
    [InlineData("PARTNER")]
    public async Task GetActiveTermsHandler_LiveDatabase_ReturnsActiveV1TermsForEachRole(string role)
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var handler = scope.ServiceProvider.GetRequiredService<GetActiveTermsHandler>();

        var result = await handler.HandleAsync(role, TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal(role, result.Value.TargetRole);
        Assert.Equal("v1.0", result.Value.VersionCode);
    }

    [Fact]
    public async Task IdentityReader_LiveDatabase_ValidatesTransactionalPortalsAndMissingUser()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var reader = scope.ServiceProvider.GetRequiredService<IIdentityReader>();
        var ct = TestContext.Current.CancellationToken;

        Assert.True(await reader.IsActiveTransactionalPortalAsync("shipper_web", ct));
        Assert.True(await reader.IsActiveTransactionalPortalAsync("PARTNER_WEB", ct));
        Assert.True(await reader.IsActiveTransactionalPortalAsync("DRIVER_APP", ct));
        Assert.False(await reader.IsActiveTransactionalPortalAsync("MAIN_WEB", ct));
        Assert.False(await reader.IsActiveTransactionalPortalAsync("ADMIN_WEB", ct));
        Assert.Null(await reader.GetUserSummaryAsync(Guid.NewGuid(), ct));

        var nationalitiesHandler = scope.ServiceProvider.GetRequiredService<GetNationalitiesHandler>();
        var nationalities = await nationalitiesHandler.HandleAsync(includeInactive: false, ct);
        Assert.True(nationalities.IsSuccess);
        Assert.Equal(22, nationalities.Value.Count);
        Assert.True(await reader.IsActiveNationalityAsync("ye", ct));
        Assert.False(await reader.IsActiveNationalityAsync("XX", ct));
    }

    [Fact]
    public async Task RegistrationAndVerifyOtpFlow_LiveDatabaseRolledBack_CompletesAndEnforcesCooldownAndAttempts()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var ct = TestContext.Current.CancellationToken;

        var dbContext = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var termsHandler = scope.ServiceProvider.GetRequiredService<GetActiveTermsHandler>();
        var registerHandler = scope.ServiceProvider.GetRequiredService<StartRegistrationHandler>();
        var resendHandler = scope.ServiceProvider.GetRequiredService<ResendOtpHandler>();
        var verifyHandler = scope.ServiceProvider.GetRequiredService<VerifyOtpHandler>();

        var driverTerms = await termsHandler.HandleAsync("DRIVER", ct);
        Assert.True(driverTerms.IsSuccess);

        var testPhone = $"77{Random.Shared.Next(1000000, 9999999)}";

        await using var tx = await dbContext.Database.BeginTransactionAsync(ct);
        try
        {
            var startResult = await registerHandler.HandleAsync(
                new StartRegistrationCommand(
                    "DRIVER_APP",
                    "محمد",
                    "أحمد",
                    "علي",
                    "المقطري",
                    "+967",
                    testPhone,
                    driverTerms.Value.Id,
                    "ar"),
                ct);

            Assert.True(startResult.IsSuccess);
            Assert.Equal("DRIVER", startResult.Value.Role);
            Assert.Equal(6, startResult.Value.OtpLength);
            var settingsReader = scope.ServiceProvider.GetRequiredService<ISystemSettingsReader>();
            var configuredProvider = await settingsReader.GetRawValueAsync("identity.otp.delivery_provider", ct);
            Assert.Contains(configuredProvider, new[] { "ANDROID_SMS_GATEWAY", "DEV_PREVIEW" });
            Assert.Equal(configuredProvider, startResult.Value.DeliveryProvider);
            Assert.False(string.IsNullOrWhiteSpace(startResult.Value.DevPreviewCode));

            // Cooldown blocks immediate resend
            var immediateResend = await resendHandler.HandleAsync(
                new ResendOtpCommand("DRIVER_APP", "+967", testPhone, "REGISTRATION"),
                ct);
            Assert.True(immediateResend.IsFailure);
            Assert.Equal(IdentityErrors.OtpResendCooldownActive, immediateResend.Error.Code);

            // Wrong OTP code increments attempt_count
            var wrongCode = startResult.Value.DevPreviewCode == "000000" ? "111111" : "000000";
            var wrongVerify = await verifyHandler.HandleAsync(
                new VerifyOtpCommand("DRIVER_APP", "+967", testPhone, wrongCode, "REGISTRATION"),
                ct);
            Assert.True(wrongVerify.IsFailure);
            Assert.Equal(IdentityErrors.OtpVerifyInvalidCode, wrongVerify.Error.Code);

            // Correct OTP succeeds and returns SetupToken
            var goodVerify = await verifyHandler.HandleAsync(
                new VerifyOtpCommand("DRIVER_APP", "+967", testPhone, startResult.Value.DevPreviewCode!, "REGISTRATION"),
                ct);
            Assert.True(goodVerify.IsSuccess);
            Assert.Equal(startResult.Value.UserId, goodVerify.Value.UserId);
            Assert.Equal(startResult.Value.PortalAccountId, goodVerify.Value.PortalAccountId);
            Assert.False(string.IsNullOrWhiteSpace(goodVerify.Value.SetupToken));
        }
        finally
        {
            await tx.RollbackAsync(ct);
        }
    }

    [Fact]
    public async Task SetPasswordLoginLockoutAndMeFlow_LiveDatabaseRolledBack_EnforcesAllAuthRules()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var ct = TestContext.Current.CancellationToken;

        var dbContext = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var termsHandler = scope.ServiceProvider.GetRequiredService<GetActiveTermsHandler>();
        var registerHandler = scope.ServiceProvider.GetRequiredService<StartRegistrationHandler>();
        var verifyHandler = scope.ServiceProvider.GetRequiredService<VerifyOtpHandler>();
        var setPasswordHandler = scope.ServiceProvider.GetRequiredService<SetPasswordHandler>();
        var loginHandler = scope.ServiceProvider.GetRequiredService<LoginHandler>();
        var meHandler = scope.ServiceProvider.GetRequiredService<GetCurrentUserHandler>();

        var shipperTerms = await termsHandler.HandleAsync("SHIPPER", ct);
        Assert.True(shipperTerms.IsSuccess);

        var testPhone = $"77{Random.Shared.Next(1000000, 9999999)}";

        await using var tx = await dbContext.Database.BeginTransactionAsync(ct);
        try
        {
            var startResult = await registerHandler.HandleAsync(
                new StartRegistrationCommand(
                    "SHIPPER_APP",
                    "سعيد",
                    "علي",
                    "حسن",
                    "اليافعي",
                    "+967",
                    testPhone,
                    shipperTerms.Value.Id,
                    "ar"),
                ct);
            Assert.True(startResult.IsSuccess);

            var verifyResult = await verifyHandler.HandleAsync(
                new VerifyOtpCommand("SHIPPER_APP", "+967", testPhone, startResult.Value.DevPreviewCode!, "REGISTRATION"),
                ct);
            Assert.True(verifyResult.IsSuccess);

            // Set password succeeds, consumes OTP, and issues access token immediately
            var setResult = await setPasswordHandler.HandleAsync(
                new SetPasswordCommand(verifyResult.Value.SetupToken, "Hamoola2026", "Hamoola2026"),
                ct);
            Assert.True(setResult.IsSuccess);
            Assert.False(string.IsNullOrWhiteSpace(setResult.Value.AccessToken));
            Assert.Equal("Bearer", setResult.Value.TokenType);
            Assert.Equal("SHIPPER_APP", setResult.Value.User.PortalCode);
            Assert.Equal("SHIPPER", setResult.Value.User.Role);
            Assert.Matches("^HML-CUS-[0-9]{5,}$", setResult.Value.User.CustomerCode);
            Assert.NotNull(setResult.Value.User.LastLoginAt);

            var jwt = new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler().ReadJwtToken(setResult.Value.AccessToken);
            Assert.Equal(setResult.Value.User.CustomerCode, jwt.Claims.FirstOrDefault(c => c.Type == "customer_code")?.Value);

            var reader = scope.ServiceProvider.GetRequiredService<IIdentityReader>();
            var committedUser = await dbContext.Set<Hamoola.Modules.Identity.Domain.Entities.User>()
                .AsNoTracking()
                .Select(u => new { u.Id, u.CustomerCode })
                .FirstOrDefaultAsync(u => u.Id != setResult.Value.User.UserId, ct);
            if (committedUser is not null)
            {
                var summary = await reader.GetUserSummaryAsync(committedUser.Id, ct);
                Assert.NotNull(summary);
                Assert.Equal(committedUser.CustomerCode, summary.CustomerCode);
            }

            // Reusing the same setup token is blocked via consumed_at
            var replaySetResult = await setPasswordHandler.HandleAsync(
                new SetPasswordCommand(verifyResult.Value.SetupToken, "Hamoola2026", "Hamoola2026"),
                ct);
            Assert.True(replaySetResult.IsFailure);
            Assert.Equal(IdentityErrors.AuthSetPasswordTokenAlreadyUsed, replaySetResult.Error.Code);

            // /me reads live account state
            var meResult = await meHandler.HandleAsync(setResult.Value.User.UserId, ct);
            Assert.True(meResult.IsSuccess);
            Assert.Equal(setResult.Value.User.FullName, meResult.Value.FullName);

            // Cross-channel Shipper login from SHIPPER_WEB succeeds and issues a Web refresh token
            var webLogin = await loginHandler.HandleAsync(
                new LoginCommand("SHIPPER_WEB", "+967", testPhone, "Hamoola2026"),
                ct);
            Assert.True(webLogin.IsSuccess);
            Assert.Equal("SHIPPER_APP", webLogin.Value.User.PortalCode);
            var webRefresh1 = webLogin.Value.RefreshToken!;
            Assert.False(string.IsNullOrWhiteSpace(webRefresh1));

            // Independent Mobile session has its own device token family
            var mobileLogin = await loginHandler.HandleAsync(
                new LoginCommand(
                    "SHIPPER_WEB",
                    "+967",
                    testPhone,
                    "Hamoola2026",
                    new IdentityRefreshMetadata("MOBILE_ANDROID", "dev-01", "127.0.0.1", "Flutter")),
                ct);
            Assert.True(mobileLogin.IsSuccess);
            var mobileRefresh1 = mobileLogin.Value.RefreshToken!;
            Assert.NotEqual(webRefresh1, mobileRefresh1);

            // Rotate Web refresh token and verify replay kills only the Web family, keeping Mobile intact
            var refreshHandler = scope.ServiceProvider.GetRequiredService<RefreshTokenHandler>();
            var rotatedWeb = await refreshHandler.HandleAsync(
                new RefreshTokenCommand(webRefresh1, new IdentityRefreshMetadata("WEB", null, "127.0.0.1", "Browser")),
                ct);
            Assert.True(rotatedWeb.IsSuccess);
            Assert.NotEqual(webRefresh1, rotatedWeb.Value.RefreshToken);

            var replayWeb = await refreshHandler.HandleAsync(
                new RefreshTokenCommand(webRefresh1, new IdentityRefreshMetadata("WEB", null, "127.0.0.1", "Browser")),
                ct);
            Assert.True(replayWeb.IsFailure);
            Assert.Equal(IdentityErrors.AuthRefreshInvalidToken, replayWeb.Error.Code);

            var mobileStillWorks = await refreshHandler.HandleAsync(
                new RefreshTokenCommand(mobileRefresh1, new IdentityRefreshMetadata("MOBILE_ANDROID", "dev-01", "127.0.0.1", "Flutter")),
                ct);
            Assert.True(mobileStillWorks.IsSuccess);

            // Strict portal isolation rejects PARTNER_WEB for a SHIPPER account
            var partnerLogin = await loginHandler.HandleAsync(
                new LoginCommand("PARTNER_WEB", "+967", testPhone, "Hamoola2026"),
                ct);
            Assert.True(partnerLogin.IsFailure);
            Assert.Equal(IdentityErrors.AuthLoginWrongPortal, partnerLogin.Error.Code);

            // 5 consecutive wrong password attempts lock the account temporarily
            for (var attempt = 1; attempt <= 4; attempt++)
            {
                var wrongAttempt = await loginHandler.HandleAsync(
                    new LoginCommand("SHIPPER_WEB", "+967", testPhone, "WrongPass123"),
                    ct);
                Assert.True(wrongAttempt.IsFailure);
                Assert.Equal(IdentityErrors.AuthLoginInvalidCredentials, wrongAttempt.Error.Code);
            }

            var lockingAttempt = await loginHandler.HandleAsync(
                new LoginCommand("SHIPPER_WEB", "+967", testPhone, "WrongPass123"),
                ct);
            Assert.True(lockingAttempt.IsFailure);
            Assert.Equal(IdentityErrors.AuthLoginAccountLocked, lockingAttempt.Error.Code);

            // Even with the right password while locked, login and refresh remain blocked
            var lockedRightPassword = await loginHandler.HandleAsync(
                new LoginCommand("SHIPPER_WEB", "+967", testPhone, "Hamoola2026"),
                ct);
            Assert.True(lockedRightPassword.IsFailure);
            Assert.Equal(IdentityErrors.AuthLoginAccountLocked, lockedRightPassword.Error.Code);

            var refreshWhileLocked = await refreshHandler.HandleAsync(
                new RefreshTokenCommand(mobileStillWorks.Value.RefreshToken, new IdentityRefreshMetadata("MOBILE_ANDROID", "dev-01", "127.0.0.1", "Flutter")),
                ct);
            Assert.True(refreshWhileLocked.IsFailure);
            Assert.Equal(IdentityErrors.AuthRefreshAccountLocked, refreshWhileLocked.Error.Code);
        }
        finally
        {
            await tx.RollbackAsync(ct);
        }
    }

    [Fact]
    public async Task PublicAuthPolicy_And_ForgotPasswordFlow_LiveDatabaseRolledBack_ResetsPasswordAndRevokesSessions()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var ct = TestContext.Current.CancellationToken;

        var dbContext = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var policyHandler = scope.ServiceProvider.GetRequiredService<GetPublicAuthPolicyHandler>();
        var termsHandler = scope.ServiceProvider.GetRequiredService<GetActiveTermsHandler>();
        var registerHandler = scope.ServiceProvider.GetRequiredService<StartRegistrationHandler>();
        var verifyHandler = scope.ServiceProvider.GetRequiredService<VerifyOtpHandler>();
        var setPasswordHandler = scope.ServiceProvider.GetRequiredService<SetPasswordHandler>();
        var forgotStartHandler = scope.ServiceProvider.GetRequiredService<ForgotPasswordStartHandler>();
        var forgotResetHandler = scope.ServiceProvider.GetRequiredService<ForgotPasswordResetHandler>();
        var loginHandler = scope.ServiceProvider.GetRequiredService<LoginHandler>();
        var refreshHandler = scope.ServiceProvider.GetRequiredService<RefreshTokenHandler>();

        var policyResult = await policyHandler.HandleAsync(ct);
        Assert.True(policyResult.IsSuccess);
        Assert.InRange(policyResult.Value.OtpLength, 4, 8);
        Assert.True(policyResult.Value.PasswordMinLength >= 6);

        var shipperTerms = await termsHandler.HandleAsync("SHIPPER", ct);
        Assert.True(shipperTerms.IsSuccess);

        var testPhone = $"77{Random.Shared.Next(1000000, 9999999)}";
        await using var tx = await dbContext.Database.BeginTransactionAsync(ct);
        try
        {
            var startReg = await registerHandler.HandleAsync(
                new StartRegistrationCommand("SHIPPER_APP", "رامي", "سالم", "ناصر", "البريكي", "+967", testPhone, shipperTerms.Value.Id, "ar"),
                ct);
            Assert.True(startReg.IsSuccess);

            var verifyReg = await verifyHandler.HandleAsync(
                new VerifyOtpCommand("SHIPPER_APP", "+967", testPhone, startReg.Value.DevPreviewCode!, "REGISTRATION"),
                ct);
            Assert.True(verifyReg.IsSuccess);
            Assert.Equal(policyResult.Value.PasswordMinLength, verifyReg.Value.PasswordMinLength);

            var session1 = await setPasswordHandler.HandleAsync(
                new SetPasswordCommand(
                    verifyReg.Value.SetupToken,
                    "Hamoola2026",
                    "Hamoola2026",
                    new IdentityRefreshMetadata("MOBILE_ANDROID", "qa-reset-dev", "127.0.0.1", "Flutter")),
                ct);
            Assert.True(session1.IsSuccess);
            var existingRefresh = session1.Value.RefreshToken!;

            var forgotStart = await forgotStartHandler.HandleAsync(
                new ForgotPasswordStartCommand("SHIPPER_APP", "+967", testPhone),
                ct);
            Assert.True(forgotStart.IsSuccess);
            Assert.Equal(policyResult.Value.OtpLength, forgotStart.Value.OtpLength);

            var forgotVerify = await verifyHandler.HandleAsync(
                new VerifyOtpCommand("SHIPPER_APP", "+967", testPhone, forgotStart.Value.DevPreviewCode!, "PASSWORD_RESET"),
                ct);
            Assert.True(forgotVerify.IsSuccess);

            var resetResult = await forgotResetHandler.HandleAsync(
                new ForgotPasswordResetCommand(forgotVerify.Value.SetupToken, "HamoolaNew2026", "HamoolaNew2026"),
                ct);
            Assert.True(resetResult.IsSuccess);

            var replayReset = await forgotResetHandler.HandleAsync(
                new ForgotPasswordResetCommand(forgotVerify.Value.SetupToken, "HamoolaNew2026", "HamoolaNew2026"),
                ct);
            Assert.True(replayReset.IsFailure);
            Assert.Equal(IdentityErrors.PasswordResetResetTokenAlreadyUsed, replayReset.Error.Code);

            var revokedRefreshAttempt = await refreshHandler.HandleAsync(
                new RefreshTokenCommand(existingRefresh, new IdentityRefreshMetadata("MOBILE_ANDROID", "qa-reset-dev", "127.0.0.1", "Flutter")),
                ct);
            Assert.True(revokedRefreshAttempt.IsFailure);
            Assert.Equal(IdentityErrors.AuthRefreshInvalidToken, revokedRefreshAttempt.Error.Code);

            var oldPasswordLogin = await loginHandler.HandleAsync(
                new LoginCommand("SHIPPER_APP", "+967", testPhone, "Hamoola2026"),
                ct);
            Assert.True(oldPasswordLogin.IsFailure);
            Assert.Equal(IdentityErrors.AuthLoginInvalidCredentials, oldPasswordLogin.Error.Code);

            var newPasswordLogin = await loginHandler.HandleAsync(
                new LoginCommand(
                    "SHIPPER_APP",
                    "+967",
                    testPhone,
                    "HamoolaNew2026",
                    new IdentityRefreshMetadata("MOBILE_ANDROID", "qa-reset-dev", "127.0.0.1", "Flutter")),
                ct);
            Assert.True(newPasswordLogin.IsSuccess);
            Assert.Equal(session1.Value.User.CustomerCode, newPasswordLogin.Value.User.CustomerCode);
        }
        finally
        {
            await tx.RollbackAsync(ct);
        }
    }

    [Fact]
    public async Task IdentityDatabaseHealthCheck_LiveDatabase_ReturnsHealthy()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var dataSource = scope.ServiceProvider.GetRequiredService<Npgsql.NpgsqlDataSource>();
        var check = new IdentityDatabaseHealthCheck(dataSource);

        var result = await check.CheckHealthAsync(new HealthCheckContext(), TestContext.Current.CancellationToken);

        Assert.Equal(HealthStatus.Healthy, result.Status);
    }

    private sealed class TestHostEnvironment(string envName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = envName;
        public string ApplicationName { get; set; } = "Hamoola.IntegrationTests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class NonSendingTestOtpDeliverySender : IOtpDeliverySender
    {
        public Task<Result<OtpDeliveryResult>> SendAsync(OtpDeliveryMessage message, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success(new OtpDeliveryResult(message.Code)));
    }
}
