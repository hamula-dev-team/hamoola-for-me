using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.TransportRequests.Domain.Loads;

namespace Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;

internal sealed record ResolvedStopBundle(
    LoadLocation Entity,
    PublishedStopSnapshot Snapshot,
    Guid? CountryId,
    bool IsOtherCity = false);

/// <summary>
/// Validates and enriches load pickup/dropoff stops against active, verified Administration catalogs
/// (Country -> L1/L2 Region -> City/Town or Logistics Hub -> District), building both persistence entities
/// and immutable marketplace snapshot payloads.
/// </summary>
internal sealed class LoadLocationResolver(IGeographyReferenceReader geoReader)
{
    public async Task<Result<IReadOnlyList<ResolvedStopBundle>>> ResolveStopsAsync(
        Guid loadId,
        IReadOnlyList<UpsertLoadLocationItem> items,
        CancellationToken ct,
        bool isPublish = true)
    {
        if (isPublish && items.Count < 2)
        {
            return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                new DomainError("TransportRequests.Locations.MinimumTwoRequired", ErrorKind.Unprocessable));
        }

        if (isPublish)
        {
            var hasPickup = items.Any(x => string.Equals(x.LocationType?.Trim(), "Pickup", StringComparison.Ordinal));
            var hasDropoff = items.Any(x => string.Equals(x.LocationType?.Trim(), "Dropoff", StringComparison.Ordinal));
            if (!hasPickup || !hasDropoff)
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                    new DomainError("TransportRequests.Locations.PickupAndDropoffRequired", ErrorKind.Unprocessable));
            }
        }

        var ordered = items.OrderBy(x => x.SequenceOrder).ToList();
        var seenSeq = new HashSet<int>();
        var bundles = new List<ResolvedStopBundle>(ordered.Count);

        foreach (var item in ordered)
        {
            if (item.SequenceOrder < 1 || !seenSeq.Add(item.SequenceOrder))
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                    new DomainError("TransportRequests.Locations.InvalidSequence", ErrorKind.Unprocessable));
            }

            var type = item.LocationType?.Trim() ?? string.Empty;
            if (type != "Pickup" && type != "Dropoff")
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                    new DomainError("TransportRequests.Locations.InvalidType", ErrorKind.Validation));
            }

            var hasExactPin = item.Latitude.HasValue
                && item.Longitude.HasValue
                && (string.IsNullOrWhiteSpace(item.CoordinatePrecision)
                    || string.Equals(item.CoordinatePrecision.Trim(), "ExactPin", StringComparison.Ordinal));

            var hasDraftLocationHint = item.RegionId.HasValue
                || !string.IsNullOrWhiteSpace(item.CustomCityName)
                || !string.IsNullOrWhiteSpace(item.CustomDistrictName);

            if (isPublish && item.CityId is null && item.LogisticsHubId is null && !hasExactPin)
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                    new DomainError("TransportRequests.Locations.CityOrHubRequired", ErrorKind.Unprocessable));
            }

            if (!isPublish && item.CityId is null && item.LogisticsHubId is null && !hasExactPin && !hasDraftLocationHint)
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                    new DomainError("TransportRequests.Locations.CityOrHubRequired", ErrorKind.Unprocessable));
            }

            if (item.LogisticsHubAccessPointId.HasValue && !item.LogisticsHubId.HasValue)
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                    new DomainError("TransportRequests.Locations.AccessPointRequiresHub", ErrorKind.Unprocessable));
            }

            GeoRegionSummary? region = null;
            if (item.RegionId.HasValue && item.RegionId.Value != Guid.Empty)
            {
                region = await geoReader.GetVerifiedRegionAsync(item.RegionId.Value, ct);
                if (region is null)
                {
                    return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                        new DomainError("TransportRequests.Locations.RegionNotVerified", ErrorKind.Unprocessable));
                }
            }
            else if (!hasExactPin || item.CityId.HasValue || item.LogisticsHubId.HasValue || item.DistrictId.HasValue)
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                    new DomainError("TransportRequests.Locations.RegionNotVerified", ErrorKind.Unprocessable));
            }

            GeoLogisticsHubSummary? hub = null;
            if (item.LogisticsHubId.HasValue)
            {
                hub = await geoReader.GetVerifiedLogisticsHubAsync(item.LogisticsHubId.Value, ct);
                if (hub is null || region is null || hub.RegionId != region.RegionId)
                {
                    return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                        new DomainError("TransportRequests.Locations.HubNotVerifiedOrMismatch", ErrorKind.Unprocessable));
                }
            }

            GeoLogisticsHubAccessPointSummary? accessPoint = null;
            if (item.LogisticsHubAccessPointId.HasValue)
            {
                accessPoint = await geoReader.GetVerifiedLogisticsHubAccessPointAsync(item.LogisticsHubAccessPointId.Value, ct);
                if (accessPoint is null || hub is null || accessPoint.HubId != hub.HubId)
                {
                    return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                        new DomainError("TransportRequests.Locations.AccessPointNotVerifiedOrMismatch", ErrorKind.Unprocessable));
                }
            }

            var effectiveCityId = item.CityId ?? hub?.CityId;
            GeoCitySummary? city = null;
            if (effectiveCityId.HasValue)
            {
                city = await geoReader.GetVerifiedCityAsync(effectiveCityId.Value, ct);
                if (city is null || region is null || city.RegionId != region.RegionId)
                {
                    return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                        new DomainError("TransportRequests.Locations.CityNotVerifiedOrMismatch", ErrorKind.Unprocessable));
                }
            }

            if (city is not null && !city.IsOtherOption && !string.IsNullOrWhiteSpace(item.CustomCityName))
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                    new DomainError("TransportRequests.Locations.CustomCityRequiresOther", ErrorKind.Unprocessable));
            }

            GeoDistrictSummary? district = null;
            if (item.DistrictId.HasValue)
            {
                if (city is null)
                {
                    return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                        new DomainError("TransportRequests.Locations.DistrictRequiresCity", ErrorKind.Unprocessable));
                }

                district = await geoReader.GetVerifiedDistrictAsync(item.DistrictId.Value, ct);
                if (district is null || district.CityId != city.CityId)
                {
                    return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                        new DomainError("TransportRequests.Locations.DistrictNotVerifiedOrMismatch", ErrorKind.Unprocessable));
                }
            }

            if (district is not null && !district.IsOtherOption && !string.IsNullOrWhiteSpace(item.CustomDistrictName))
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                    new DomainError("TransportRequests.Locations.CustomDistrictRequiresOther", ErrorKind.Unprocessable));
            }

            decimal? lat = item.Latitude;
            decimal? lng = item.Longitude;
            string? precision = item.CoordinatePrecision;

            if (lat.HasValue ^ lng.HasValue)
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                    new DomainError("TransportRequests.Locations.CoordinatePairRequired", ErrorKind.Unprocessable));
            }

            if (lat.HasValue && lng.HasValue)
            {
                if (lat.Value is < -90m or > 90m || lng.Value is < -180m or > 180m)
                {
                    return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                        new DomainError("TransportRequests.Locations.InvalidCoordinates", ErrorKind.Unprocessable));
                }
                precision = string.IsNullOrWhiteSpace(precision) ? "ExactPin" : precision.Trim();
                if (precision is not ("ExactPin" or "HubCenter" or "CityCenterApprox"))
                {
                    return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                        new DomainError("TransportRequests.Locations.InvalidCoordinatePrecision", ErrorKind.Unprocessable));
                }
            }
            else if (accessPoint is not null)
            {
                lat = accessPoint.Latitude;
                lng = accessPoint.Longitude;
                precision = "ExactPin";
            }
            else if (hub is not null)
            {
                lat = hub.CenterLatitude;
                lng = hub.CenterLongitude;
                precision = "HubCenter";
            }
            else if (district?.CenterLatitude is not null && district.CenterLongitude is not null)
            {
                lat = district.CenterLatitude;
                lng = district.CenterLongitude;
                precision = "CityCenterApprox";
            }
            else if (city is not null)
            {
                lat = city.CenterLatitude;
                lng = city.CenterLongitude;
                precision = "CityCenterApprox";
            }

            if (isPublish && (!lat.HasValue || !lng.HasValue))
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(
                    new DomainError("TransportRequests.Locations.CoordinatesMissing", ErrorKind.Unprocessable));
            }

            if (ValidateSuggestionCoords(item.PublicSuggestionLatitude, item.PublicSuggestionLongitude) is { } pubCoordErr)
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(pubCoordErr);
            }

            if (ValidateSuggestionCoords(item.CitySuggestionLatitude, item.CitySuggestionLongitude) is { } cityCoordErr)
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(cityCoordErr);
            }

            if (ValidateSuggestionCoords(item.DistrictSuggestionLatitude, item.DistrictSuggestionLongitude) is { } distCoordErr)
            {
                return Result<IReadOnlyList<ResolvedStopBundle>>.Failure(distCoordErr);
            }

            var entity = LoadLocation.Create(
                loadId,
                type,
                item.SequenceOrder,
                region?.RegionId,
                city?.CityId,
                hub?.HubId,
                item.CustomCityName,
                district?.DistrictId,
                item.CustomDistrictName,
                lat,
                lng,
                precision,
                item.FacilityName,
                item.AddressLine,
                item.LocationLandmarkNotes,
                item.WindowStartUtc,
                item.WindowEndUtc,
                item.ContactName,
                item.ContactPhone,
                accessPoint?.AccessPointId,
                item.SuggestPublicLocation,
                item.PublicSuggestionLandmark,
                item.PublicSuggestionLatitude,
                item.PublicSuggestionLongitude,
                item.CitySuggestionLandmark,
                item.CitySuggestionLatitude,
                item.CitySuggestionLongitude,
                item.CitySuggestionRequestId,
                item.CitySuggestionSent,
                item.DistrictSuggestionLandmark,
                item.DistrictSuggestionLatitude,
                item.DistrictSuggestionLongitude,
                item.DistrictSuggestionRequestId,
                item.DistrictSuggestionSent);

            var snapshot = new PublishedStopSnapshot(
                LocationType: entity.LocationType,
                SequenceOrder: entity.SequenceOrder,
                CountryId: region?.CountryId,
                CountryNameAr: region?.CountryNameAr,
                CountryNameEn: region?.CountryNameEn,
                RegionId: region?.RegionId,
                RegionNameAr: region?.NameAr,
                RegionNameEn: region?.NameEn,
                ParentRegionId: region?.ParentRegionId,
                ParentRegionNameAr: region?.ParentNameAr,
                ParentRegionNameEn: region?.ParentNameEn,
                CityId: city?.CityId,
                CityNameAr: city?.NameAr,
                CityNameEn: city?.NameEn,
                LogisticsHubId: hub?.HubId,
                HubKind: hub?.HubKind,
                HubNameAr: hub?.NameAr,
                HubNameEn: hub?.NameEn,
                DistrictId: district?.DistrictId,
                DistrictNameAr: district?.NameAr,
                DistrictNameEn: district?.NameEn,
                CustomCityName: entity.CustomCityName,
                CustomDistrictName: entity.CustomDistrictName,
                Latitude: lat ?? 0m,
                Longitude: lng ?? 0m,
                FacilityName: entity.FacilityName,
                AddressLine: entity.AddressLine,
                LogisticsHubAccessPointId: accessPoint?.AccessPointId,
                AccessPointKind: accessPoint?.AccessPointKind,
                AccessPointNameAr: accessPoint?.NameAr,
                AccessPointNameEn: accessPoint?.NameEn,
                CoordinatePrecision: entity.CoordinatePrecision);

            bundles.Add(new ResolvedStopBundle(entity, snapshot, region?.CountryId, city?.IsOtherOption == true));
        }

        return Result<IReadOnlyList<ResolvedStopBundle>>.Success(bundles);
    }

    public static decimal? ComputeApproximateDistanceKm(IReadOnlyList<LoadLocation> locations)
    {
        if (locations.Count < 2) return null;
        var ordered = locations
            .Where(l => l.Latitude.HasValue && l.Longitude.HasValue)
            .OrderBy(l => l.SequenceOrder)
            .ToList();
        if (ordered.Count < 2) return null;

        double totalKm = 0;
        for (var i = 1; i < ordered.Count; i++)
        {
            totalKm += HaversineKm(
                (double)ordered[i - 1].Latitude!.Value,
                (double)ordered[i - 1].Longitude!.Value,
                (double)ordered[i].Latitude!.Value,
                (double)ordered[i].Longitude!.Value);
        }
        return decimal.Round((decimal)totalKm, 2, MidpointRounding.AwayFromZero);
    }

    private static DomainError? ValidateSuggestionCoords(decimal? lat, decimal? lng)
    {
        if (lat.HasValue ^ lng.HasValue)
        {
            return new DomainError("TransportRequests.Locations.CoordinatePairRequired", ErrorKind.Unprocessable);
        }

        if (lat.HasValue && (lat.Value is < -90m or > 90m || lng!.Value is < -180m or > 180m))
        {
            return new DomainError("TransportRequests.Locations.InvalidCoordinates", ErrorKind.Unprocessable);
        }

        return null;
    }

    private static double HaversineKm(double lat1, double lon1, double lat2, double lon2)
    {
        const double r = 6371.0;
        var dLat = (lat2 - lat1) * Math.PI / 180.0;
        var dLon = (lon2 - lon1) * Math.PI / 180.0;
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
              + Math.Cos(lat1 * Math.PI / 180.0) * Math.Cos(lat2 * Math.PI / 180.0)
              * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        return r * 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
    }
}
