using Dapper;
using Hamoola.BuildingBlocks;
using Hamoola.Modules.Administration.APIs;
using Hamoola.Modules.Administration.Application.Contracts;
using Hamoola.Modules.Administration.Application.Features.SystemSettings;
using Hamoola.Modules.Administration.Domain;
using Hamoola.Modules.Administration.Infrastructure.Health;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class AdministrationDatabaseIntegrationTests
{
    private static readonly Guid SuperAdminStaffId = Guid.Parse("d7afeed3-116c-4b27-81fb-ab887b6cf645");

    private static ServiceProvider BuildServiceProvider()
    {
        var configuration = new ConfigurationBuilder()
            .AddUserSecrets<AdministrationDatabaseIntegrationTests>()
            .AddEnvironmentVariables()
            .Build();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddBuildingBlocks(configuration);
        services.AddAdministrationModule();

        return services.BuildServiceProvider();
    }

    [Fact]
    public async Task AdministrationDbContext_LiveDatabase_HasZeroPendingMigrations()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();

        var pending = await dbContext.Database.GetPendingMigrationsAsync(TestContext.Current.CancellationToken);

        Assert.Empty(pending);
    }

    [Fact]
    public async Task GetSystemSettingsHandler_LiveDatabase_ReturnsSeededOtpPolicySettings()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var handler = scope.ServiceProvider.GetRequiredService<GetSystemSettingsHandler>();

        var result = await handler.HandleAsync("IDENTITY_OTP", TestContext.Current.CancellationToken);
        var gwResult = await handler.HandleAsync("SMS_GATEWAY", TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal(12, result.Value.Count);
        Assert.Contains(result.Value, s => s.Key == "identity.otp.code_length" && s.ValueText == "6");
        Assert.Contains(result.Value, s => s.Key == "identity.otp.max_requests_per_hour" && s.ValueText == "5");
        Assert.Contains(result.Value, s => s.Key == "identity.otp.delivery_provider" && s.ValueText == "ANDROID_SMS_GATEWAY");
        Assert.Contains(result.Value, s => s.Key == "identity.otp.sms_brand_ar" && s.ValueText == "حمولة");

        Assert.True(gwResult.IsSuccess);
        Assert.Equal(2, gwResult.Value.Count);
        Assert.Contains(gwResult.Value, s => s.Key == "identity.sms_gateway.base_url" && s.ValueText.StartsWith("http", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task SystemSettingsReader_LiveDatabase_ReadsConfiguredOtpIntegers()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var reader = scope.ServiceProvider.GetRequiredService<ISystemSettingsReader>();
        var ct = TestContext.Current.CancellationToken;

        Assert.Equal(6, await reader.GetInt32Async("identity.otp.code_length", 0, ct));
        Assert.Equal(300, await reader.GetInt32Async("identity.otp.expiry_seconds", 0, ct));
        Assert.Equal(5, await reader.GetInt32Async("identity.otp.max_attempts", 0, ct));
        Assert.Equal(60, await reader.GetInt32Async("identity.otp.resend_cooldown_seconds", 0, ct));
        Assert.Equal(5, await reader.GetInt32Async("identity.otp.max_requests_per_hour", 0, ct));
        Assert.Equal(15, await reader.GetInt32Async("identity.otp.setup_token_minutes", 0, ct));
        Assert.Equal(10, await reader.GetInt32Async("identity.sms_gateway.timeout_seconds", 0, ct));
        Assert.Equal("ANDROID_SMS_GATEWAY", await reader.GetRawValueAsync("identity.otp.delivery_provider", ct));
        Assert.Equal(60, await reader.GetInt32Async("identity.auth.access_token_minutes", 0, ct));
        Assert.Equal(5, await reader.GetInt32Async("identity.auth.max_failed_login_attempts", 0, ct));
        Assert.Equal(15, await reader.GetInt32Async("identity.auth.lockout_minutes", 0, ct));
        Assert.Equal(8, await reader.GetInt32Async("identity.auth.password_min_length", 0, ct));
    }

    [Fact]
    public async Task UpdateSystemSettingHandler_InsideRolledBackTx_ValidatesBoundsLogsAuditAndInvalidatesCache()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var updateHandler = scope.ServiceProvider.GetRequiredService<UpdateSystemSettingHandler>();
        var getHandler = scope.ServiceProvider.GetRequiredService<GetSystemSettingsHandler>();
        var reader = scope.ServiceProvider.GetRequiredService<ISystemSettingsReader>();
        var ct = TestContext.Current.CancellationToken;

        await using var tx = await dbContext.Database.BeginTransactionAsync(ct);
        try
        {
            // Warm cache first
            Assert.Equal(6, await reader.GetInt32Async("identity.otp.code_length", 0, ct));

            var current = await getHandler.GetByKeyAsync("identity.otp.code_length", ct);
            Assert.True(current.IsSuccess);

            // Out-of-bounds fails cleanly
            var tooHigh = await updateHandler.HandleAsync(
                new UpdateSystemSettingCommand("identity.otp.code_length", "12", current.Value.Version, SuperAdminStaffId, "test"),
                ct);
            Assert.True(tooHigh.IsFailure);
            Assert.Equal(AdministrationErrors.SystemSettingsUpdateOutOfBounds, tooHigh.Error.Code);

            // Valid update succeeds, writes audit log, bumps version, and invalidates cache
            var updated = await updateHandler.HandleAsync(
                new UpdateSystemSettingCommand("identity.otp.code_length", "8", current.Value.Version, SuperAdminStaffId, "Integration verification"),
                ct);
            Assert.True(updated.IsSuccess);
            Assert.Equal("8", updated.Value.ValueText);
            Assert.Equal(current.Value.Version + 1, updated.Value.Version);
            Assert.Equal(8, await reader.GetInt32Async("identity.otp.code_length", 0, ct));

            var auditCount = await dbContext.Database.GetDbConnection().ExecuteScalarAsync<int>(
                new CommandDefinition(
                    "SELECT count(*)::int FROM administration.admin_audit_logs WHERE action_code = 'SYSTEM_SETTING_UPDATED';",
                    transaction: tx.GetDbTransaction(),
                    cancellationToken: ct));
            Assert.Equal(1, auditCount);

            // Stale version triggers optimistic concurrency conflict
            var staleUpdate = await updateHandler.HandleAsync(
                new UpdateSystemSettingCommand("identity.otp.code_length", "6", current.Value.Version, SuperAdminStaffId, "stale"),
                ct);
            Assert.True(staleUpdate.IsFailure);
            Assert.Equal(AdministrationErrors.SystemSettingsUpdateConcurrencyConflict, staleUpdate.Error.Code);
        }
        finally
        {
            await tx.RollbackAsync(ct);
        }
    }

    [Fact]
    public async Task AdministrationDatabaseHealthCheck_LiveDatabase_ReturnsHealthy()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var dataSource = scope.ServiceProvider.GetRequiredService<Npgsql.NpgsqlDataSource>();
        var check = new AdministrationDatabaseHealthCheck(dataSource);

        var result = await check.CheckHealthAsync(new HealthCheckContext(), TestContext.Current.CancellationToken);

        Assert.Equal(HealthStatus.Healthy, result.Status);
    }
}
