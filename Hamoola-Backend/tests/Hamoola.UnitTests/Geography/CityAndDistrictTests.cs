using Hamoola.Modules.Administration.Domain.Geography;
using Xunit;

namespace Hamoola.UnitTests.Geography;

public sealed class CityAndDistrictTests
{
    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 17, 2, 0, 0, TimeSpan.Zero);

    [Fact]
    public void CityCreate_ValidCoordinatesAndRadius_RoundsPrecisionAndGeneratesUuidV7()
    {
        var regionId = Guid.CreateVersion7();

        var city = City.Create(
            regionId: regionId,
            nameAr: " صَنْعَاءُ ",
            nameEn: " Sana'a ",
            centerLatitude: 15.36944567m,
            centerLongitude: 44.19100642m,
            geofenceRadiusKm: 20.129m,
            sortOrder: 1,
            nowUtc: FixedNowUtc);

        Assert.Equal(7, city.CityId.Version);
        Assert.Equal(regionId, city.RegionId);
        Assert.Equal("صَنْعَاءُ", city.NameAr);
        Assert.Equal("Sana'a", city.NameEn);
        Assert.Equal("صنعاء sana'a", city.NormalizedSearchText);
        Assert.Equal(15.369446m, city.CenterLatitude);
        Assert.Equal(44.191006m, city.CenterLongitude);
        Assert.Equal(20.13m, city.GeofenceRadiusKm);
        Assert.False(city.IsOtherOption);
        Assert.True(city.IsActive);
    }

    [Fact]
    public void DistrictCreate_NullOptionalCoordinates_PreservesNullGisFields()
    {
        var cityId = Guid.CreateVersion7();

        var district = District.Create(
            cityId: cityId,
            nameAr: " السبعين ",
            nameEn: " Al Sabeen ",
            centerLatitude: null,
            centerLongitude: null,
            geofenceRadiusKm: null,
            sortOrder: 1,
            nowUtc: FixedNowUtc);

        Assert.Equal(7, district.DistrictId.Version);
        Assert.Equal(cityId, district.CityId);
        Assert.Null(district.CenterLatitude);
        Assert.Null(district.CenterLongitude);
        Assert.Null(district.GeofenceRadiusKm);
        Assert.Equal("السبعين al sabeen", district.NormalizedSearchText);
        Assert.False(district.IsOtherOption);
    }

    [Fact]
    public void DistrictUpdate_WithOptionalCoordinates_UpdatesRoundedGisFields()
    {
        var cityId = Guid.CreateVersion7();
        var district = District.Create(cityId, "خور مكسر", "Khormaksar", null, null, null, 1, FixedNowUtc);
        var updatedAt = FixedNowUtc.AddMinutes(30);

        district.Update(cityId, "خور مكسر", "Khormaksar", 12.8123456m, 45.0312344m, 6.5m, 2, updatedAt);

        Assert.Equal(12.812346m, district.CenterLatitude);
        Assert.Equal(45.031234m, district.CenterLongitude);
        Assert.Equal(6.50m, district.GeofenceRadiusKm);
        Assert.Equal(2, district.SortOrder);
        Assert.Equal(updatedAt, district.UpdatedAtUtc);
    }
}
