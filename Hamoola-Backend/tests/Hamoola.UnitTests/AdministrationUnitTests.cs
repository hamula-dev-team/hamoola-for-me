using System.Reflection;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.Modules.Administration.APIs;
using Hamoola.Modules.Administration.Domain;
using Hamoola.Modules.Administration.Domain.Enums;
using Xunit;

namespace Hamoola.UnitTests;

public sealed class AdministrationUnitTests
{
    [Theory]
    [InlineData("integer", SettingValueType.Integer, "INTEGER")]
    [InlineData("DECIMAL", SettingValueType.Decimal, "DECIMAL")]
    [InlineData("boolean", SettingValueType.Boolean, "BOOLEAN")]
    [InlineData("string", SettingValueType.String, "STRING")]
    public void SettingValueTypeCodec_ValidTypes_RoundTripCleanly(string raw, SettingValueType expected, string canonical)
    {
        Assert.True(SettingValueTypeCodec.TryParse(raw, out var actual));
        Assert.Equal(expected, actual);
        Assert.Equal(canonical, SettingValueTypeCodec.ToDatabaseValue(actual));
    }

    [Fact]
    public void LocalizationCatalog_AllAdministrationErrorKeys_ExistInArabicAndEnglish()
    {
        var catalog = new JsonLocalizationCatalog([new LocalizationResourceSource(typeof(AdministrationModuleExtensions).Assembly)]);
        var keys = typeof(AdministrationErrors)
            .GetFields(BindingFlags.Public | BindingFlags.Static | BindingFlags.FlattenHierarchy)
            .Where(f => f.IsLiteral && !f.IsInitOnly && f.FieldType == typeof(string))
            .Select(f => (string)f.GetRawConstantValue()!)
            .ToList();

        Assert.NotEmpty(keys);

        foreach (var key in keys)
        {
            var ar = catalog.ResolveForCulture(key, "ar");
            var en = catalog.ResolveForCulture(key, "en");

            Assert.NotEqual(key, ar);
            Assert.NotEqual(key, en);
        }
    }
}
