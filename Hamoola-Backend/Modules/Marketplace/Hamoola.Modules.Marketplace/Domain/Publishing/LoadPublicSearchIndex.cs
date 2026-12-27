using NetTopologySuite.Geometries;

namespace Hamoola.Modules.Marketplace.Domain.Publishing;

/// <summary>
/// Derived 1:1 public search index (<c>marketplace.load_public_search_index</c>) physically separated
/// from the immutable <see cref="LoadPublishingSnapshot"/> so private coordinates and distances never
/// leak into public queries, radius filters, counts, or projections.
/// </summary>
public sealed class LoadPublicSearchIndex
{
    public const string AnchorNone = "None";
    public const string AnchorVerifiedLogisticsHub = "VerifiedLogisticsHub";
    public const string AnchorVerifiedCity = "VerifiedCity";

    private LoadPublicSearchIndex() { }

    public Guid PublishingCycleId { get; private set; }
    public Point? PublicOriginSearchPoint { get; private set; }
    public string PublicOriginAnchorSource { get; private set; } = AnchorNone;
    public string PublicDestinationAnchorSource { get; private set; } = AnchorNone;
    public decimal? PublicEstimatedDistanceKm { get; private set; }
    public int? PublicEstimatedDurationMinutes { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static LoadPublicSearchIndex Create(
        Guid publishingCycleId,
        string originAnchorSource,
        decimal? originAnchorLatitude,
        decimal? originAnchorLongitude,
        string destinationAnchorSource,
        decimal? destinationAnchorLatitude,
        decimal? destinationAnchorLongitude,
        DateTimeOffset nowUtc)
    {
        var normalizedOrigin = NormalizeAnchor(originAnchorSource, originAnchorLatitude, originAnchorLongitude);
        var normalizedDest = NormalizeAnchor(destinationAnchorSource, destinationAnchorLatitude, destinationAnchorLongitude);

        Point? originPoint = normalizedOrigin.Source != AnchorNone
            ? new Point((double)normalizedOrigin.Longitude!.Value, (double)normalizedOrigin.Latitude!.Value) { SRID = 4326 }
            : null;

        decimal? publicDistanceKm = null;
        if (normalizedOrigin.Source != AnchorNone && normalizedDest.Source != AnchorNone)
        {
            publicDistanceKm = ComputeHaversineKm(
                (double)normalizedOrigin.Latitude!.Value,
                (double)normalizedOrigin.Longitude!.Value,
                (double)normalizedDest.Latitude!.Value,
                (double)normalizedDest.Longitude!.Value);
        }

        return new LoadPublicSearchIndex
        {
            PublishingCycleId = publishingCycleId,
            PublicOriginSearchPoint = originPoint,
            PublicOriginAnchorSource = normalizedOrigin.Source,
            PublicDestinationAnchorSource = normalizedDest.Source,
            PublicEstimatedDistanceKm = publicDistanceKm,
            PublicEstimatedDurationMinutes = null,
            CreatedAtUtc = nowUtc,
        };
    }

    private static (string Source, decimal? Latitude, decimal? Longitude) NormalizeAnchor(
        string? source,
        decimal? latitude,
        decimal? longitude)
    {
        if (source is not (AnchorVerifiedLogisticsHub or AnchorVerifiedCity)
            || !latitude.HasValue
            || !longitude.HasValue
            || latitude.Value is < -90m or > 90m
            || longitude.Value is < -180m or > 180m)
        {
            return (AnchorNone, null, null);
        }

        return (source, latitude, longitude);
    }

    private static decimal ComputeHaversineKm(double lat1, double lon1, double lat2, double lon2)
    {
        const double earthRadiusKm = 6371.0;
        var dLat = (lat2 - lat1) * Math.PI / 180.0;
        var dLon = (lon2 - lon1) * Math.PI / 180.0;
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
              + Math.Cos(lat1 * Math.PI / 180.0) * Math.Cos(lat2 * Math.PI / 180.0)
              * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        var km = earthRadiusKm * 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
        return decimal.Round((decimal)km, 2, MidpointRounding.AwayFromZero);
    }
}
