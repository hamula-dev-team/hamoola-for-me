using Hamoola.BuildingBlocks;
using Hamoola.Modules.Catalog.APIs;
using Hamoola.Modules.Catalog.Application.Contracts;
using Hamoola.Modules.Catalog.Application.Features.LicenseCompatibilities;
using Hamoola.Modules.Catalog.Application.Features.Nationalities;
using Hamoola.Modules.Catalog.Application.Features.VehicleBodyTypes;
using Hamoola.Modules.Catalog.Application.Features.VehicleUnitTypes;
using Hamoola.Modules.Catalog.Infrastructure.Health;
using Hamoola.Modules.Catalog.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class CatalogDatabaseIntegrationTests
{
    private static ServiceProvider BuildServiceProvider()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Issuer"] = "hamoola-api",
                ["Jwt:Audience"] = "hamoola-clients"
            })
            .AddUserSecrets<CatalogDatabaseIntegrationTests>()
            .AddEnvironmentVariables()
            .Build();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddBuildingBlocks(configuration);
        services.AddCatalogModule();

        return services.BuildServiceProvider();
    }

    [Fact]
    public async Task CatalogDbContext_LiveDatabase_HasZeroPendingMigrations()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();

        var pending = await dbContext.Database.GetPendingMigrationsAsync(TestContext.Current.CancellationToken);

        Assert.Empty(pending);
    }

    [Fact]
    public async Task GetNationalitiesHandler_LiveDatabase_ReturnsAll22ArabNationalities()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var handler = scope.ServiceProvider.GetRequiredService<GetNationalitiesHandler>();

        var listResult = await handler.HandleAsync(includeInactive: false, TestContext.Current.CancellationToken);
        var yemenResult = await handler.GetByCodeAsync("ye", TestContext.Current.CancellationToken);

        Assert.True(listResult.IsSuccess);
        Assert.Equal(22, listResult.Value.Count);
        Assert.True(yemenResult.IsSuccess);
        Assert.Equal("YE", yemenResult.Value.Code);
    }

    [Fact]
    public async Task VehicleCatalogHandlers_LiveDatabase_ReturnSeededUnitAndBodyTypes()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var unitHandler = scope.ServiceProvider.GetRequiredService<GetVehicleUnitTypesHandler>();
        var bodyHandler = scope.ServiceProvider.GetRequiredService<GetVehicleBodyTypesHandler>();

        var units = await unitHandler.HandleAsync(false, TestContext.Current.CancellationToken);
        var bodies = await bodyHandler.HandleAsync(false, TestContext.Current.CancellationToken);

        Assert.True(units.IsSuccess);
        Assert.Equal(8, units.Value.Count);
        Assert.True(bodies.IsSuccess);
        Assert.Equal(9, bodies.Value.Count);
    }

    [Fact]
    public async Task GetLicenseCompatibilitiesHandler_LiveDatabase_EnforcesCompatibilityMatrix()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var handler = scope.ServiceProvider.GetRequiredService<GetLicenseCompatibilitiesHandler>();

        var mediumList = await handler.HandleAsync("MEDIUM_TRANSPORT", false, TestContext.Current.CancellationToken);
        var heavyList = await handler.HandleAsync("HEAVY_TRANSPORT", false, TestContext.Current.CancellationToken);
        var publicWorksList = await handler.HandleAsync("PUBLIC_WORKS", false, TestContext.Current.CancellationToken);

        Assert.True(mediumList.IsSuccess);
        Assert.Single(mediumList.Value);
        Assert.Equal("DYNA", mediumList.Value[0].TransportUnitType);

        Assert.True(heavyList.IsSuccess);
        Assert.Equal(8, heavyList.Value.Count);

        Assert.True(publicWorksList.IsSuccess);
        Assert.Equal(2, publicWorksList.Value.Count);
    }

    [Fact]
    public async Task CatalogReader_LiveDatabase_ValidatesCrossModuleCodesAndCompatibility()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var reader = scope.ServiceProvider.GetRequiredService<ICatalogReader>();
        var ct = TestContext.Current.CancellationToken;

        Assert.True(await reader.IsActiveNationalityAsync("ye", ct));
        Assert.False(await reader.IsActiveNationalityAsync("XX", ct));
        Assert.True(await reader.IsActiveVehicleUnitTypeAsync("tractor_with_trailer", ct));
        Assert.True(await reader.IsActiveVehicleBodyTypeAsync("flatbed", ct));
        Assert.True(await reader.IsLicenseCompatibleWithUnitTypeAsync("HEAVY_TRANSPORT", "TRACTOR_WITH_TRAILER", ct));
        Assert.False(await reader.IsLicenseCompatibleWithUnitTypeAsync("MEDIUM_TRANSPORT", "TRACTOR_WITH_TRAILER", ct));
    }

    [Fact]
    public async Task CatalogDatabaseHealthCheck_LiveDatabase_ReturnsHealthy()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var dataSource = scope.ServiceProvider.GetRequiredService<Npgsql.NpgsqlDataSource>();
        var check = new CatalogDatabaseHealthCheck(dataSource);

        var result = await check.CheckHealthAsync(new HealthCheckContext(), TestContext.Current.CancellationToken);

        Assert.Equal(HealthStatus.Healthy, result.Status);
    }
}
