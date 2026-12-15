using System.Reflection;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.Modules.Catalog.APIs;
using Hamoola.Modules.Catalog.Domain;
using Xunit;

namespace Hamoola.UnitTests;

public sealed class LocalizationParityTests
{
    private static JsonLocalizationCatalog CreateCatalog()
        => new([new LocalizationResourceSource(typeof(CatalogModuleExtensions).Assembly)]);

    [Theory]
    [InlineData("Common.Success")]
    [InlineData("Common.ValidationFailed")]
    [InlineData("Common.Unauthorized")]
    [InlineData("Common.Forbidden")]
    [InlineData("Common.NotFound")]
    [InlineData("Common.Conflict")]
    [InlineData("Common.UnexpectedError")]
    public void LocalizationCatalog_CommonKeys_ExistInArabicAndEnglish(string key)
    {
        var catalog = CreateCatalog();

        var ar = catalog.ResolveForCulture(key, "ar");
        var en = catalog.ResolveForCulture(key, "en");

        Assert.False(string.IsNullOrWhiteSpace(ar));
        Assert.False(string.IsNullOrWhiteSpace(en));
        Assert.NotEqual(key, ar);
        Assert.NotEqual(key, en);
    }

    [Fact]
    public void LocalizationCatalog_AllCatalogErrorKeys_ExistInArabicAndEnglish()
    {
        var catalog = CreateCatalog();
        var keys = typeof(CatalogErrors)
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
