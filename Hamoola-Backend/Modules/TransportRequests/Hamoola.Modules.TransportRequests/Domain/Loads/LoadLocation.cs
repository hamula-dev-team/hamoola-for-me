namespace Hamoola.Modules.TransportRequests.Domain.Loads;

/// <summary>Pickup or Dropoff location linked to an active City/District and/or Logistics Hub.</summary>
public sealed class LoadLocation
{
    private LoadLocation() { }

    public Guid LoadLocationId { get; private set; }
    public Guid LoadId { get; private set; }
    public string LocationType { get; private set; } = "Pickup";
    public int SequenceOrder { get; private set; }

    public Guid? RegionId { get; private set; }
    public Guid? CityId { get; private set; }
    public Guid? LogisticsHubId { get; private set; }
    public Guid? LogisticsHubAccessPointId { get; private set; }
    public string? CustomCityName { get; private set; }
    public Guid? DistrictId { get; private set; }
    public string? CustomDistrictName { get; private set; }

    public decimal? Latitude { get; private set; }
    public decimal? Longitude { get; private set; }
    public string? CoordinatePrecision { get; private set; }

    public string? FacilityName { get; private set; }
    public string? AddressLine { get; private set; }
    public string? LocationLandmarkNotes { get; private set; }

    public DateTimeOffset? WindowStartUtc { get; private set; }
    public DateTimeOffset? WindowEndUtc { get; private set; }
    public string? ContactName { get; private set; }
    public string? ContactPhone { get; private set; }

    public bool SuggestPublicLocation { get; private set; }
    public string? PublicSuggestionLandmark { get; private set; }
    public decimal? PublicSuggestionLatitude { get; private set; }
    public decimal? PublicSuggestionLongitude { get; private set; }

    public string? CitySuggestionLandmark { get; private set; }
    public decimal? CitySuggestionLatitude { get; private set; }
    public decimal? CitySuggestionLongitude { get; private set; }
    public Guid? CitySuggestionRequestId { get; private set; }
    public bool CitySuggestionSent { get; private set; }

    public string? DistrictSuggestionLandmark { get; private set; }
    public decimal? DistrictSuggestionLatitude { get; private set; }
    public decimal? DistrictSuggestionLongitude { get; private set; }
    public Guid? DistrictSuggestionRequestId { get; private set; }
    public bool DistrictSuggestionSent { get; private set; }

    public static LoadLocation Create(
        Guid loadId,
        string locationType,
        int sequenceOrder,
        Guid? regionId,
        Guid? cityId,
        Guid? logisticsHubId,
        string? customCityName,
        Guid? districtId,
        string? customDistrictName,
        decimal? latitude,
        decimal? longitude,
        string? coordinatePrecision,
        string? facilityName,
        string? addressLine,
        string? locationLandmarkNotes,
        DateTimeOffset? windowStartUtc,
        DateTimeOffset? windowEndUtc,
        string? contactName,
        string? contactPhone,
        Guid? logisticsHubAccessPointId = null,
        bool suggestPublicLocation = false,
        string? publicSuggestionLandmark = null,
        decimal? publicSuggestionLatitude = null,
        decimal? publicSuggestionLongitude = null,
        string? citySuggestionLandmark = null,
        decimal? citySuggestionLatitude = null,
        decimal? citySuggestionLongitude = null,
        Guid? citySuggestionRequestId = null,
        bool citySuggestionSent = false,
        string? districtSuggestionLandmark = null,
        decimal? districtSuggestionLatitude = null,
        decimal? districtSuggestionLongitude = null,
        Guid? districtSuggestionRequestId = null,
        bool districtSuggestionSent = false)
    {
        var hasPublicCoords = suggestPublicLocation
            && publicSuggestionLatitude.HasValue
            && publicSuggestionLongitude.HasValue;
        var hasCitySuggestionCoords = citySuggestionLatitude.HasValue && citySuggestionLongitude.HasValue;
        var hasDistrictSuggestionCoords = districtSuggestionLatitude.HasValue && districtSuggestionLongitude.HasValue;

        return new LoadLocation
        {
            LoadLocationId = Guid.CreateVersion7(),
            LoadId = loadId,
            LocationType = locationType.Trim(),
            SequenceOrder = sequenceOrder,
            RegionId = regionId,
            CityId = cityId,
            LogisticsHubId = logisticsHubId,
            LogisticsHubAccessPointId = logisticsHubAccessPointId,
            CustomCityName = TrimOrNull(customCityName),
            DistrictId = districtId,
            CustomDistrictName = TrimOrNull(customDistrictName),
            Latitude = latitude.HasValue ? decimal.Round(latitude.Value, 6, MidpointRounding.AwayFromZero) : null,
            Longitude = longitude.HasValue ? decimal.Round(longitude.Value, 6, MidpointRounding.AwayFromZero) : null,
            CoordinatePrecision = latitude.HasValue && longitude.HasValue
                ? (TrimOrNull(coordinatePrecision) ?? "CityCenterApprox")
                : null,
            FacilityName = TrimOrNull(facilityName),
            AddressLine = TrimOrNull(addressLine),
            LocationLandmarkNotes = TrimOrNull(locationLandmarkNotes),
            WindowStartUtc = windowStartUtc,
            WindowEndUtc = windowEndUtc,
            ContactName = TrimOrNull(contactName),
            ContactPhone = TrimOrNull(contactPhone),
            SuggestPublicLocation = suggestPublicLocation,
            PublicSuggestionLandmark = suggestPublicLocation ? TrimOrNull(publicSuggestionLandmark) : null,
            PublicSuggestionLatitude = hasPublicCoords
                ? decimal.Round(publicSuggestionLatitude!.Value, 6, MidpointRounding.AwayFromZero)
                : null,
            PublicSuggestionLongitude = hasPublicCoords
                ? decimal.Round(publicSuggestionLongitude!.Value, 6, MidpointRounding.AwayFromZero)
                : null,
            CitySuggestionLandmark = TrimOrNull(citySuggestionLandmark),
            CitySuggestionLatitude = hasCitySuggestionCoords
                ? decimal.Round(citySuggestionLatitude!.Value, 6, MidpointRounding.AwayFromZero)
                : null,
            CitySuggestionLongitude = hasCitySuggestionCoords
                ? decimal.Round(citySuggestionLongitude!.Value, 6, MidpointRounding.AwayFromZero)
                : null,
            CitySuggestionRequestId = citySuggestionRequestId.HasValue && citySuggestionRequestId.Value != Guid.Empty
                ? citySuggestionRequestId
                : null,
            CitySuggestionSent = citySuggestionSent,
            DistrictSuggestionLandmark = TrimOrNull(districtSuggestionLandmark),
            DistrictSuggestionLatitude = hasDistrictSuggestionCoords
                ? decimal.Round(districtSuggestionLatitude!.Value, 6, MidpointRounding.AwayFromZero)
                : null,
            DistrictSuggestionLongitude = hasDistrictSuggestionCoords
                ? decimal.Round(districtSuggestionLongitude!.Value, 6, MidpointRounding.AwayFromZero)
                : null,
            DistrictSuggestionRequestId = districtSuggestionRequestId.HasValue && districtSuggestionRequestId.Value != Guid.Empty
                ? districtSuggestionRequestId
                : null,
            DistrictSuggestionSent = districtSuggestionSent,
        };
    }

    private static string? TrimOrNull(string? v) =>
        string.IsNullOrWhiteSpace(v) ? null : v.Trim();
}
