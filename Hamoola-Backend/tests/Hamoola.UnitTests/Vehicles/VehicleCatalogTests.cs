using Hamoola.Modules.Administration.Application.Features.Vehicles.Shared;
using Hamoola.Modules.Administration.Domain.Vehicles;
using Xunit;

namespace Hamoola.UnitTests.Vehicles;

public sealed class VehicleCatalogTests
{
    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 17, 16, 30, 0, TimeSpan.Zero);

    [Fact]
    public void TruckTypeCreate_ValidInput_NormalizesCodeRoundsPayloadsAndGeneratesUuidV7()
    {
        var truck = TruckType.Create(
            code: " heavy_six ",
            nameAr: " سكس ثقيل ",
            nameEn: " Heavy Six-Wheeler ",
            structuralCategory: "Rigid",
            defaultMinPayloadTons: 8.125m,
            defaultMaxPayloadTons: 18.756m,
            axleCount: 3,
            iconKey: "truck_six_wheeler",
            imageUrl: " https://cdn.hamoola.app/vehicles/six.webp ",
            sortOrder: 4,
            nowUtc: FixedNowUtc);

        Assert.Equal(7, truck.TruckTypeId.Version);
        Assert.Equal("HEAVY_SIX", truck.Code);
        Assert.Equal(8.13m, truck.DefaultMinPayloadTons);
        Assert.Equal(18.76m, truck.DefaultMaxPayloadTons);
        Assert.Equal("https://cdn.hamoola.app/vehicles/six.webp", truck.ImageUrl);
        Assert.False(truck.IsProtectedOther);
        Assert.True(truck.IsActive);
    }

    [Fact]
    public void BodyAndTrailerCreate_ValidDimensions_RoundsLengthAndPayloadAndGeneratesUuidV7()
    {
        var body = BodyType.Create(
            code: "reefer_pro",
            nameAr: "صندوق مبرد",
            nameEn: "Reefer Box",
            requiresTemperatureControl: true,
            iconKey: "body_reefer",
            imageUrl: "/assets/vehicles/reefer.webp",
            sortOrder: 2,
            nowUtc: FixedNowUtc);

        var trailer = TrailerType.Create(
            code: "semi_lowbed",
            nameAr: "لوبد منخفضة",
            nameEn: "Lowbed Semi-Trailer",
            equivalentBodyTypeId: body.BodyTypeId,
            standardLengthFeet: 45.333m,
            maxPayloadTons: 60.456m,
            iconKey: "trailer_lowbed",
            imageUrl: null,
            sortOrder: 3,
            nowUtc: FixedNowUtc);

        Assert.Equal(7, body.BodyTypeId.Version);
        Assert.True(body.RequiresTemperatureControl);
        Assert.Equal(7, trailer.TrailerTypeId.Version);
        Assert.Equal(body.BodyTypeId, trailer.EquivalentBodyTypeId);
        Assert.Equal(45.33m, trailer.StandardLengthFeet);
        Assert.Equal(60.46m, trailer.MaxPayloadTons);
        Assert.Null(trailer.ImageUrl);
    }

    [Fact]
    public void HandlingAndPresetCreate_ValidPairing_GeneratesUuidV7AndBodyLinks()
    {
        var truckId = Guid.CreateVersion7();
        var bodyId = Guid.CreateVersion7();

        var preset = VehiclePreset.Create(
            displayNameAr: "دينا مسطحة",
            displayNameEn: "Flatbed Dyna",
            truckTypeId: truckId,
            bodyTypeId: bodyId,
            trailerTypeId: null,
            visibleToIndividualShipper: true,
            sortOrder: 1,
            nowUtc: FixedNowUtc);

        var handling = HandlingRequirement.Create(
            code: "tarping",
            nameAr: "تغطية طربال",
            nameEn: "Tarping Cover",
            appliesToAllVehicles: false,
            visibleToIndividualShipper: true,
            iconKey: "req_tarpaulin",
            sortOrder: 1,
            nowUtc: FixedNowUtc);

        var link = HandlingRequirementBodyType.Create(handling.RequirementId, bodyId, FixedNowUtc);

        Assert.Equal(7, preset.PresetId.Version);
        Assert.Equal(bodyId, preset.BodyTypeId);
        Assert.Null(preset.TrailerTypeId);
        Assert.Equal("TARPING", handling.Code);
        Assert.Equal(handling.RequirementId, link.RequirementId);
        Assert.Equal(bodyId, link.BodyTypeId);
    }

    [Theory]
    [InlineData(null, null)]
    [InlineData("", null)]
    [InlineData("/assets/vehicles/dyna.webp", null)]
    [InlineData("https://cdn.hamoola.app/vehicles/dyna.webp", null)]
    [InlineData("ftp://invalid-scheme/file.webp", "Administration.Vehicles.InvalidImageUrl")]
    [InlineData("not a url", "Administration.Vehicles.InvalidImageUrl")]
    public void ValidateOptionalAssetUrl_ReturnsExpectedError(string? url, string? expectedError)
    {
        var err = VehicleCatalogSupport.ValidateOptionalAssetUrl(url);
        if (expectedError is null)
        {
            Assert.Null(err);
        }
        else
        {
            Assert.NotNull(err);
            Assert.Equal(expectedError, err!.Code);
        }
    }
}
