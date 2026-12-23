using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Common;
using Hamoola.Modules.Administration.Domain.Geography;
using Xunit;

namespace Hamoola.UnitTests.Geography;

public sealed class CountryAndRegionTests
{
    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 17, 1, 0, 0, TimeSpan.Zero);

    [Fact]
    public void CountryCreate_ValidInput_NormalizesIsoCodesAndGeneratesUuidV7()
    {
        var country = Country.Create(
            isoAlpha2: " ye ",
            isoAlpha3: " yem ",
            dialCode: " +967 ",
            nameAr: " اليمن ",
            nameEn: " Yemen ",
            sortOrder: 1,
            nowUtc: FixedNowUtc);

        Assert.Equal(7, country.CountryId.Version);
        Assert.Equal("YE", country.IsoAlpha2);
        Assert.Equal("YEM", country.IsoAlpha3);
        Assert.Equal("+967", country.DialCode);
        Assert.Equal("اليمن", country.NameAr);
        Assert.Equal("Yemen", country.NameEn);
        Assert.True(country.IsActive);
        Assert.Equal(FixedNowUtc, country.CreatedAtUtc);
        Assert.Equal(FixedNowUtc, country.UpdatedAtUtc);
    }

    [Fact]
    public void CountryUpdate_ModifiedDetails_UpdatesFieldsAndTimestamp()
    {
        var country = Country.Create("ye", "yem", "+967", "اليمن", "Yemen", 1, FixedNowUtc);
        var updatedAt = FixedNowUtc.AddHours(2);

        country.Update("sa", "sau", "+966", " السعودية ", " Saudi Arabia ", 2, updatedAt);

        Assert.Equal("SA", country.IsoAlpha2);
        Assert.Equal("SAU", country.IsoAlpha3);
        Assert.Equal("+966", country.DialCode);
        Assert.Equal("السعودية", country.NameAr);
        Assert.Equal("Saudi Arabia", country.NameEn);
        Assert.Equal(2, country.SortOrder);
        Assert.Equal(FixedNowUtc, country.CreatedAtUtc);
        Assert.Equal(updatedAt, country.UpdatedAtUtc);
    }

    [Fact]
    public void RegionCreate_ValidArabicAndEnglishNames_NormalizesSearchText()
    {
        var countryId = Guid.CreateVersion7();
        var region = Region.Create(countryId, " أَمَانَةُ الْعَاصِمَة ", " Amanat Al Asimah ", 1, FixedNowUtc);

        Assert.Equal(7, region.RegionId.Version);
        Assert.Equal(countryId, region.CountryId);
        Assert.Equal("أَمَانَةُ الْعَاصِمَة", region.NameAr);
        Assert.Equal("Amanat Al Asimah", region.NameEn);
        Assert.Equal("امانه العاصمه amanat al asimah", region.NormalizedSearchText);
        Assert.True(region.IsActive);
    }

    [Fact]
    public void SearchTextNormalizer_ArabicDiacriticsAndHamzas_ProducesNormalizedSearchableText()
    {
        var normalized = SearchTextNormalizer.Normalize("إبْ - حَضْرَمَوْت الكبرى", "  Ibb  Hadramaut ");

        Assert.Equal("اب - حضرموت الكبري ibb hadramaut", normalized);
    }

    [Fact]
    public void GeographyAccessGuard_UnauthenticatedActor_ReturnsUnauthorizedErrorKey()
    {
        var guard = new GeographyAccessGuard(new FakeActorContext(false, null, string.Empty));

        var error = guard.EnsureAuthorized();

        Assert.NotNull(error);
        Assert.Equal("Common.Auth.Unauthorized", error!.Code);
        Assert.Equal(ErrorKind.Unauthorized, error.Kind);
    }

    [Fact]
    public void GeographyAccessGuard_FinanceAdminRole_ReturnsForbiddenErrorKey()
    {
        var guard = new GeographyAccessGuard(new FakeActorContext(true, Guid.CreateVersion7(), HamoolaActorRoles.FinanceAdmin));

        var error = guard.EnsureAuthorized();

        Assert.NotNull(error);
        Assert.Equal("Common.Auth.Forbidden", error!.Code);
        Assert.Equal(ErrorKind.Forbidden, error.Kind);
    }

    [Theory]
    [InlineData(HamoolaActorRoles.SuperAdmin)]
    [InlineData(HamoolaActorRoles.Admin)]
    public void GeographyAccessGuard_AuthorizedAdminRoles_AllowsAccess(string role)
    {
        var guard = new GeographyAccessGuard(new FakeActorContext(true, Guid.CreateVersion7(), role));

        var error = guard.EnsureAuthorized();

        Assert.Null(error);
    }

    private sealed class FakeActorContext(bool isAuthenticated, Guid? actorUserId, string actorRole) : ICurrentActorContext
    {
        public bool IsAuthenticated => isAuthenticated;
        public Guid? ActorUserId => actorUserId;
        public Guid? AccountId => null;
        public string ActorRole => actorRole;
        public bool IsInAnyRole(params string[] allowedRoles)
            => allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }
}
