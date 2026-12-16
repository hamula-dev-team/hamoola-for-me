using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.APIs;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Identity.Application.Features.Auth;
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
        services.AddAdministrationModule();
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
            Assert.Equal("ANDROID_SMS_GATEWAY", startResult.Value.DeliveryProvider);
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
            Assert.NotNull(setResult.Value.User.LastLoginAt);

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

            // Cross-channel Shipper login from SHIPPER_WEB succeeds
            var webLogin = await loginHandler.HandleAsync(
                new LoginCommand("SHIPPER_WEB", "+967", testPhone, "Hamoola2026"),
                ct);
            Assert.True(webLogin.IsSuccess);
            Assert.Equal("SHIPPER_APP", webLogin.Value.User.PortalCode);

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

            // Even with the right password while locked, login remains blocked
            var lockedRightPassword = await loginHandler.HandleAsync(
                new LoginCommand("SHIPPER_WEB", "+967", testPhone, "Hamoola2026"),
                ct);
            Assert.True(lockedRightPassword.IsFailure);
            Assert.Equal(IdentityErrors.AuthLoginAccountLocked, lockedRightPassword.Error.Code);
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
