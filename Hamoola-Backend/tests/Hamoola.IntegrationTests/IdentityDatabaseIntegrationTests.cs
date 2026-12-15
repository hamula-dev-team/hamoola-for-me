using Hamoola.BuildingBlocks;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Identity.Application.Features.Portals;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Infrastructure.Health;
using Hamoola.Modules.Identity.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class IdentityDatabaseIntegrationTests
{
    private static ServiceProvider BuildServiceProvider()
    {
        var configuration = new ConfigurationBuilder()
            .AddUserSecrets<IdentityDatabaseIntegrationTests>()
            .AddEnvironmentVariables()
            .Build();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddBuildingBlocks(configuration);
        services.AddIdentityModule();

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
        Assert.Contains(result.Value, p => p.Code == "DRIVER_APP" && p.AllowedAuthMethod == "PHONE");
        Assert.Contains(result.Value, p => p.Code == "SHIPPER_WEB" && p.AllowedAuthMethod == "PHONE");
        Assert.Contains(result.Value, p => p.Code == "PARTNER_WEB" && p.AllowedAuthMethod == "PHONE");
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
        Assert.False(string.IsNullOrWhiteSpace(result.Value.ContentAr));
        Assert.False(string.IsNullOrWhiteSpace(result.Value.ContentEn));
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
    public async Task IdentityDatabaseHealthCheck_LiveDatabase_ReturnsHealthy()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var dataSource = scope.ServiceProvider.GetRequiredService<Npgsql.NpgsqlDataSource>();
        var check = new IdentityDatabaseHealthCheck(dataSource);

        var result = await check.CheckHealthAsync(new HealthCheckContext(), TestContext.Current.CancellationToken);

        Assert.Equal(HealthStatus.Healthy, result.Status);
    }
}
