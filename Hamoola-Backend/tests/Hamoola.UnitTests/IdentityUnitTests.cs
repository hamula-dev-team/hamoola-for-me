using System.Reflection;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Features.Portals;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Enums;
using Xunit;

namespace Hamoola.UnitTests;

public sealed class IdentityUnitTests
{
    [Theory]
    [InlineData("shipper", UserRole.Shipper, "SHIPPER")]
    [InlineData("DRIVER", UserRole.Driver, "DRIVER")]
    [InlineData(" partner ", UserRole.Partner, "PARTNER")]
    public void IdentityEnumCodec_UserRole_RoundTripsCleanly(string raw, UserRole expected, string canonical)
    {
        Assert.True(IdentityEnumCodec.TryParse<UserRole>(raw, out var actual));
        Assert.Equal(expected, actual);
        Assert.Equal(canonical, IdentityEnumCodec.ToDatabaseValue(actual));
    }

    [Theory]
    [InlineData("SHIPPER_INDIVIDUAL", PortalAccountType.ShipperIndividual)]
    [InlineData("DRIVER_INDEPENDENT", PortalAccountType.DriverIndependent)]
    [InlineData("TRANSPORT_PARTNER", PortalAccountType.TransportPartner)]
    public void IdentityEnumCodec_PortalAccountType_ParsesCanonicalCodes(string raw, PortalAccountType expected)
    {
        Assert.True(IdentityEnumCodec.TryParse<PortalAccountType>(raw, out var actual));
        Assert.Equal(expected, actual);
    }

    [Fact]
    public void LocalizationCatalog_AllIdentityErrorKeys_ExistInArabicAndEnglish()
    {
        var catalog = new JsonLocalizationCatalog([new LocalizationResourceSource(typeof(IdentityModuleExtensions).Assembly)]);
        var keys = typeof(IdentityErrors)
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

    [Fact]
    public async Task GetActiveTermsHandler_InvalidRole_ReturnsValidationError()
    {
        var handler = new GetActiveTermsHandler(new FakeIdentityQueries(null));

        var result = await handler.HandleAsync("ADMIN", TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.TermsGetActiveInvalidRole, result.Error.Code);
    }

    [Fact]
    public async Task GetActiveTermsHandler_MissingTerms_ReturnsNotFoundError()
    {
        var handler = new GetActiveTermsHandler(new FakeIdentityQueries(null));

        var result = await handler.HandleAsync("DRIVER", TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.TermsGetActiveNotFound, result.Error.Code);
    }

    [Fact]
    public async Task GetActiveTermsHandler_ValidRole_ReturnsActiveTerms()
    {
        var expected = new ActiveTermsDto(
            Guid.NewGuid(),
            "SHIPPER",
            "v1.0",
            "الشروط والأحكام",
            "Terms",
            "محتوى عربي",
            "English content",
            DateTimeOffset.UtcNow);

        var handler = new GetActiveTermsHandler(new FakeIdentityQueries(expected));

        var result = await handler.HandleAsync("shipper", TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal(expected.Id, result.Value.Id);
        Assert.Equal("v1.0", result.Value.VersionCode);
    }

    private sealed class FakeIdentityQueries(ActiveTermsDto? terms) : IIdentityQueries
    {
        public Task<IReadOnlyList<PortalDto>> GetPortalsAsync(bool includeInactive, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<PortalDto>>([]);

        public Task<ActiveTermsDto?> GetActiveTermsByRoleAsync(UserRole targetRole, CancellationToken cancellationToken)
            => Task.FromResult(terms);
    }
}
