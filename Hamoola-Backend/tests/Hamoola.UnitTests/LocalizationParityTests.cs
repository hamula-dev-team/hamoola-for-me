using System.Globalization;
using System.Reflection;
using System.Resources;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Staff.Domain;
using Hamoola.Modules.Staff.Resources;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Resources;
using Hamoola.Modules.Profiles.Domain;
using Hamoola.Modules.Profiles.Resources;
using Hamoola.Modules.Verification.Domain;
using Hamoola.Modules.Verification.Resources;
using Xunit;

namespace Hamoola.UnitTests;

public sealed class LocalizationParityTests
{
    [Theory]
    [InlineData("Common.Success")]
    [InlineData("Common.ValidationFailed")]
    [InlineData("Common.Unauthorized")]
    [InlineData("Common.Auth.Unauthorized")]
    [InlineData("Common.Forbidden")]
    [InlineData("Common.Auth.Forbidden")]
    [InlineData("Common.NotFound")]
    [InlineData("Common.Conflict")]
    [InlineData("Common.Concurrency.Conflict")]
    [InlineData("Common.Concurrency.InvalidToken")]
    [InlineData("Common.UnexpectedError")]
    public void SharedResource_CommonKeys_ExistInEnglishAndArabic(string key)
    {
        var manager = new ResourceManager(typeof(SharedResource));

        var en = manager.GetString(key, CultureInfo.GetCultureInfo("en"));
        var ar = manager.GetString(key, CultureInfo.GetCultureInfo("ar"));

        Assert.False(string.IsNullOrWhiteSpace(en));
        Assert.False(string.IsNullOrWhiteSpace(ar));
        Assert.NotEqual(key, en);
        Assert.NotEqual(key, ar);
    }

    [Theory]
    [InlineData(typeof(StaffErrors), typeof(StaffResource))]
    [InlineData(typeof(IdentityErrors), typeof(IdentityResource))]
    [InlineData(typeof(ProfilesErrors), typeof(ProfilesResource))]
    [InlineData(typeof(VerificationErrors), typeof(VerificationResource))]
    public void ModuleResources_AllErrorAndSuccessKeys_ExistInEnglishAndArabic(
        Type errorConstantsType,
        Type resourceMarkerType)
    {
        var manager = new ResourceManager(resourceMarkerType);
        var keys = errorConstantsType
            .GetFields(BindingFlags.Public | BindingFlags.Static | BindingFlags.FlattenHierarchy)
            .Where(f => f.IsLiteral && !f.IsInitOnly && f.FieldType == typeof(string))
            .Select(f => (string)f.GetRawConstantValue()!)
            .ToList();

        Assert.NotEmpty(keys);

        var enCulture = CultureInfo.GetCultureInfo("en");
        var arCulture = CultureInfo.GetCultureInfo("ar");

        foreach (var key in keys)
        {
            var en = manager.GetString(key, enCulture);
            var ar = manager.GetString(key, arCulture);

            Assert.False(string.IsNullOrWhiteSpace(en), $"Missing EN key: {key}");
            Assert.False(string.IsNullOrWhiteSpace(ar), $"Missing AR key: {key}");
        }
    }
}
