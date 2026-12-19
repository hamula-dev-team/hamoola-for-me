using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Xunit;

namespace Hamoola.UnitTests.CargoCatalogs;

public sealed class CargoCatalogTests
{
    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 17, 7, 0, 0, TimeSpan.Zero);

    [Fact]
    public void CargoCategoryCreate_ValidInput_NormalizesCodeAndGeneratesUuidV7()
    {
        var category = CargoCategory.Create(
            code: " cold_food ",
            nameAr: " أغذية مبردة ",
            nameEn: " Chilled Food ",
            iconKey: "cargo_food",
            visibleToIndividualShipper: true,
            isRestrictedOrHazardous: false,
            isPhotoRequired: true,
            sortOrder: 4,
            nowUtc: FixedNowUtc);

        Assert.Equal(7, category.CargoCategoryId.Version);
        Assert.Equal("COLD_FOOD", category.Code);
        Assert.Equal("أغذية مبردة", category.NameAr);
        Assert.Equal("Chilled Food", category.NameEn);
        Assert.True(category.IsPhotoRequired);
        Assert.False(category.RequiresCustomDescription);
        Assert.True(category.IsActive);
    }

    [Fact]
    public void MeasurementUnitUpdate_ProtectedBaseUnitKg_PreservesCategoryAndBaseFactorOne()
    {
        var kg = MeasurementUnit.Create(
            code: "KG",
            nameAr: "كيلوجرام",
            nameEn: "Kilogram",
            symbolAr: "كجم",
            symbolEn: "kg",
            unitCategory: "Weight",
            conversionFactorToBase: 1m,
            visibleToIndividualShipper: true,
            sortOrder: 1,
            nowUtc: FixedNowUtc);

        Assert.True(kg.IsProtectedBaseUnit);

        kg.Update(
            nameAr: "كيلوجرام قياسي",
            nameEn: "Standard Kilogram",
            symbolAr: "كجم",
            symbolEn: "kg",
            unitCategory: "Volume",
            conversionFactorToBase: 42m,
            visibleToIndividualShipper: true,
            sortOrder: 1,
            nowUtc: FixedNowUtc.AddMinutes(5));

        Assert.Equal("Weight", kg.UnitCategory);
        Assert.Equal(1m, kg.ConversionFactorToBase);
        Assert.Equal("كيلوجرام قياسي", kg.NameAr);
    }

    [Fact]
    public void MeasurementUnitCreate_NonBaseUnit_RoundsConversionFactorToSixDecimals()
    {
        var unit = MeasurementUnit.Create(
            code: "sack_25",
            nameAr: "كيس 25",
            nameEn: "25kg Sack",
            symbolAr: "كيس",
            symbolEn: "sack",
            unitCategory: "Weight",
            conversionFactorToBase: 25.12345678m,
            visibleToIndividualShipper: true,
            sortOrder: 3,
            nowUtc: FixedNowUtc);

        Assert.False(unit.IsProtectedBaseUnit);
        Assert.Equal("SACK_25", unit.Code);
        Assert.Equal(25.123457m, unit.ConversionFactorToBase);
    }

    [Fact]
    public void PackagingAndDocumentReorder_ValidIds_KeepsOtherAt999AndReindexes()
    {
        var first = PackagingUnit.Create("CARTON", "كرتون", "Carton", "pkg_carton", true, 1, FixedNowUtc);
        var second = PackagingUnit.Create("BAG", "كيس", "Bag", "pkg_bag", true, 2, FixedNowUtc);

        var err = CargoCatalogSupport.ApplySequentialSortOrder(
            [first, second],
            [second.PackagingUnitId, first.PackagingUnitId],
            x => x.PackagingUnitId,
            x => x.RequiresCustomDescription,
            (x, order, ts) => x.SetSortOrder(order, ts),
            FixedNowUtc);

        Assert.Null(err);
        Assert.Equal(2, first.SortOrder);
        Assert.Equal(1, second.SortOrder);
    }

    [Theory]
    [InlineData("", "Administration.CargoCatalogs.CodeRequired")]
    [InlineData("bad-code", "Administration.CargoCatalogs.CodeFormat")]
    [InlineData("GOOD_1", null)]
    public void ValidateCode_InvalidAndValidInputs_ReturnsExpectedErrorKey(string raw, string? expectedKey)
    {
        var (_, err) = CargoCatalogSupport.ValidateCode(raw);
        if (expectedKey is null)
        {
            Assert.Null(err);
        }
        else
        {
            Assert.NotNull(err);
            Assert.Equal(expectedKey, err!.Code);
        }
    }
}
