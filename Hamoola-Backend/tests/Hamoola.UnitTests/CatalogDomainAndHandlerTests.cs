using Hamoola.Modules.Catalog.Application.Abstractions;
using Hamoola.Modules.Catalog.Application.Features.LicenseCompatibilities;
using Hamoola.Modules.Catalog.Application.Features.Nationalities;
using Hamoola.Modules.Catalog.Application.Features.VehicleBodyTypes;
using Hamoola.Modules.Catalog.Application.Features.VehicleUnitTypes;
using Hamoola.Modules.Catalog.Domain;
using Hamoola.Modules.Catalog.Domain.Enums;
using Xunit;

namespace Hamoola.UnitTests;

public sealed class CatalogDomainAndHandlerTests
{
    [Theory]
    [InlineData("HEAVY_TRANSPORT", LicenseCategory.HeavyTransport)]
    [InlineData(" medium_transport ", LicenseCategory.MediumTransport)]
    [InlineData("Public_Works", LicenseCategory.PublicWorks)]
    public void LicenseCategoryCodec_ValidCodes_ParsesAndRoundTrips(string raw, LicenseCategory expected)
    {
        var parsedOk = LicenseCategoryCodec.TryParse(raw, out var actual);

        Assert.True(parsedOk);
        Assert.Equal(expected, actual);
        Assert.Equal(raw.Trim().ToUpperInvariant(), LicenseCategoryCodec.ToDatabaseValue(actual));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("LIGHT_CAR")]
    public void LicenseCategoryCodec_InvalidCode_ReturnsFalse(string? raw)
    {
        var parsedOk = LicenseCategoryCodec.TryParse(raw, out _);

        Assert.False(parsedOk);
    }

    [Fact]
    public async Task GetNationalitiesHandler_EmptyCode_ReturnsNotFoundError()
    {
        var handler = new GetNationalitiesHandler(new FakeCatalogQueries());

        var result = await handler.GetByCodeAsync("   ", TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(CatalogErrors.NationalityGetByCodeNotFound, result.Error.Code);
    }

    [Fact]
    public async Task GetLicenseCompatibilitiesHandler_InvalidCategory_ReturnsValidationError()
    {
        var handler = new GetLicenseCompatibilitiesHandler(new FakeCatalogQueries());

        var result = await handler.HandleAsync("UNKNOWN_CATEGORY", false, TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(CatalogErrors.LicenseCompatibilitiesListInvalidCategory, result.Error.Code);
    }

    [Fact]
    public async Task GetLicenseCompatibilitiesHandler_CheckWithMissingUnitType_ReturnsValidationError()
    {
        var handler = new GetLicenseCompatibilitiesHandler(new FakeCatalogQueries());

        var result = await handler.CheckAsync("HEAVY_TRANSPORT", " ", TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(CatalogErrors.LicenseCompatibilitiesCheckInvalidInput, result.Error.Code);
    }

    [Fact]
    public async Task GetLicenseCompatibilitiesHandler_ValidCheck_ReturnsNormalizedResponse()
    {
        var handler = new GetLicenseCompatibilitiesHandler(new FakeCatalogQueries(isCompatible: true));

        var result = await handler.CheckAsync("heavy_transport", " tractor_with_trailer ", TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal("HEAVY_TRANSPORT", result.Value.LicenseCategory);
        Assert.Equal("TRACTOR_WITH_TRAILER", result.Value.TransportUnitType);
        Assert.True(result.Value.IsCompatible);
    }

    private sealed class FakeCatalogQueries(bool isCompatible = false) : ICatalogQueries
    {
        public Task<IReadOnlyList<NationalityDto>> GetNationalitiesAsync(bool includeInactive, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<NationalityDto>>([]);

        public Task<NationalityDto?> GetNationalityByCodeAsync(string code, CancellationToken cancellationToken)
            => Task.FromResult<NationalityDto?>(null);

        public Task<IReadOnlyList<VehicleUnitTypeDto>> GetVehicleUnitTypesAsync(bool includeInactive, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<VehicleUnitTypeDto>>([]);

        public Task<IReadOnlyList<VehicleBodyTypeDto>> GetVehicleBodyTypesAsync(bool includeInactive, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<VehicleBodyTypeDto>>([]);

        public Task<IReadOnlyList<LicenseCompatibilityDto>> GetLicenseCompatibilitiesAsync(
            LicenseCategory? licenseCategory,
            bool includeInactive,
            CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<LicenseCompatibilityDto>>([]);

        public Task<bool> CheckLicenseCompatibilityAsync(
            LicenseCategory licenseCategory,
            string transportUnitTypeCode,
            CancellationToken cancellationToken)
            => Task.FromResult(isCompatible);
    }
}
