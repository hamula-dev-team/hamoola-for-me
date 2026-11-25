using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportResources.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Coordinators;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Api.IntegrationTests.Phase4;

[Collection("PostgreSqlIntegration")]
public sealed class Phase4DiAndDriverGuardIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public Phase4DiAndDriverGuardIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task CompositionRoot_ResolvesDriverVerificationCoordinatorAndPlaceholderVehicleReader_WithoutCircularReferences()
    {
        using var scope = _factory.Services.CreateScope();

        var driverCoordinator = scope.ServiceProvider.GetRequiredService<IFinalDriverVerificationCoordinator>();
        var licenseReader = scope.ServiceProvider.GetRequiredService<IDriverLicenseVerificationStatusReader>();
        var vehicleReader = scope.ServiceProvider.GetRequiredService<IDriverVehicleVerificationStatusReader>();
        var promotionCoordinator = scope.ServiceProvider.GetRequiredService<IVerificationPromotionCoordinator>();

        Assert.IsType<FinalDriverVerificationCoordinator>(driverCoordinator);
        Assert.IsType<DriverLicenseVerificationStatusReader>(licenseReader);
        Assert.IsType<DriverVehicleVerificationStatusReader>(vehicleReader);
        Assert.IsType<VerificationPromotionCoordinator>(promotionCoordinator);

        var licenseStatus = await licenseReader.GetDriverLicenseVerificationStatusAsync(Guid.NewGuid(), Guid.NewGuid());
        Assert.True(licenseStatus.IsAvailable);
        Assert.False(licenseStatus.IsDriverLicenseApproved);

        var status = await vehicleReader.GetDriverVehicleVerificationStatusAsync(Guid.NewGuid(), Guid.NewGuid());
        Assert.True(status.IsAvailable);
        Assert.False(status.IsVehicleApproved);
    }
}

