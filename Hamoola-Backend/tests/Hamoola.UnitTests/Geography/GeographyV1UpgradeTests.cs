using Hamoola.BuildingBlocks.Geography;
using Hamoola.Modules.Administration.Domain.Geography;
using Xunit;

namespace Hamoola.UnitTests.Geography;

public sealed class GeographyV1UpgradeTests
{
    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 17, 19, 30, 0, TimeSpan.Zero);

    [Fact]
    public void CountryCreate_WithHierarchyLabels_SetsPrimaryAndSecondaryLabels()
    {
        var country = Country.Create(
            "ye", "yem", "+967", "اليمن", "Yemen", 1, FixedNowUtc,
            primaryRegionLabelAr: "المحافظة",
            primaryRegionLabelEn: "Governorate",
            secondaryRegionLabelAr: "المديرية",
            secondaryRegionLabelEn: "District",
            dataSource: "OCHA_HDX",
            verificationStatus: "Verified");

        Assert.Equal("المحافظة", country.PrimaryRegionLabelAr);
        Assert.Equal("Governorate", country.PrimaryRegionLabelEn);
        Assert.Equal("المديرية", country.SecondaryRegionLabelAr);
        Assert.Equal("District", country.SecondaryRegionLabelEn);
        Assert.Equal("OCHA_HDX", country.DataSource);
        Assert.Equal("Verified", country.VerificationStatus);
        Assert.Equal("None", country.BoundaryQuality);
    }

    [Fact]
    public void RegionCreate_WithParentRegionId_SetsAdminLevel2AndParentAdminLevel1()
    {
        var countryId = Guid.CreateVersion7();
        var parentId = Guid.CreateVersion7();

        var l1 = Region.Create(countryId, "أمانة العاصمة", "Amanat Al Asimah", 1, FixedNowUtc);
        var l2 = Region.Create(countryId, "مديرية السبعين", "Al Sabeen", 2, FixedNowUtc, parentRegionId: parentId);

        Assert.Equal((short)1, l1.AdminLevel);
        Assert.Null(l1.ParentAdminLevel);
        Assert.Null(l1.ParentRegionId);

        Assert.Equal((short)2, l2.AdminLevel);
        Assert.Equal((short)1, l2.ParentAdminLevel);
        Assert.Equal(parentId, l2.ParentRegionId);
    }

    [Fact]
    public void LogisticsHubCreate_ValidPort_RoundsCoordinatesAndNormalizesSearchText()
    {
        var regionId = Guid.CreateVersion7();
        var cityId = Guid.CreateVersion7();

        var hub = LogisticsHub.Create(
            regionId,
            cityId,
            hubKind: "Port",
            nameAr: " ميناء عدن للحاويات ",
            nameEn: " Aden Container Terminal ",
            centerLatitude: 12.7891234m,
            centerLongitude: 44.9965432m,
            geofenceRadiusKm: 5.556m,
            sortOrder: 1,
            FixedNowUtc,
            dataSource: "Manual",
            verificationStatus: "Verified");

        Assert.Equal(7, hub.HubId.Version);
        Assert.Equal("Port", hub.HubKind);
        Assert.Equal(12.789123m, hub.CenterLatitude);
        Assert.Equal(44.996543m, hub.CenterLongitude);
        Assert.Equal(5.56m, hub.GeofenceRadiusKm);
        Assert.Equal("ميناء عدن للحاويات aden container terminal", hub.NormalizedSearchText);
        Assert.True(hub.IsActive);
    }

    [Fact]
    public void CustomLocationSuggestion_RecordOccurrenceAndResolution_TracksMixedCoordsAndExclusiveTarget()
    {
        var countryId = Guid.CreateVersion7();
        var regionId = Guid.CreateVersion7();
        var actorId = Guid.CreateVersion7();

        var sug = CustomLocationSuggestion.CreatePending(
            countryId,
            regionId,
            parentCityId: null,
            targetLevel: "City",
            enteredName: "  مدينة مأرب الجديدة ",
            sampleLatitude: 15.462000m,
            sampleLongitude: 45.325000m,
            FixedNowUtc);

        Assert.Equal("GEO", sug.CoordBucket);
        Assert.Equal("Pending", sug.Status);
        Assert.Equal(1, sug.OccurrenceCount);
        Assert.False(sug.HasMixedCoordAvailability);

        // Occurrence without coordinates flags mixed availability
        sug.RecordOccurrence(null, null, FixedNowUtc.AddMinutes(5));
        Assert.Equal(2, sug.OccurrenceCount);
        Assert.True(sug.HasMixedCoordAvailability);

        var promotedCityId = Guid.CreateVersion7();
        sug.MarkResolved("Promoted", promotedCityId, null, null, "Verified city", actorId, FixedNowUtc.AddMinutes(10));

        Assert.Equal("Promoted", sug.Status);
        Assert.Equal(promotedCityId, sug.ResolvedCityId);
        Assert.Null(sug.ResolvedDistrictId);
        Assert.Null(sug.ResolvedHubId);
        Assert.NotNull(sug.ResolvedAtUtc);
    }

    [Fact]
    public void CustomLocationSuggestionIngestionContract_RecordPropertiesPreserveFields()
    {
        var srcId = Guid.CreateVersion7();
        var evt = new CustomLocationSuggestedEvent(
            srcId, Guid.NewGuid(), Guid.NewGuid(), null, "LogisticsHub", "ميناء المخا", 13.318m, 43.249m, FixedNowUtc);

        Assert.Equal(srcId, evt.SourceLoadLocationId);
        Assert.Equal("LogisticsHub", evt.TargetLevel);
        Assert.Equal("ميناء المخا", evt.EnteredName);
    }
}
