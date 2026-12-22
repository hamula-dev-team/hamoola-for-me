using Hamoola.Modules.Administration.Domain.Common;

namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>
/// Public shared logistics facility (Port, Border Crossing, or Industrial Zone)
/// independent of private account warehouses.
/// </summary>
public sealed class LogisticsHub
{
    private LogisticsHub() { }

    public Guid HubId { get; private set; }
    public Guid RegionId { get; private set; }
    public Guid? CityId { get; private set; }
    public string? TimeZoneId { get; private set; }
    public string HubKind { get; private set; } = "Port";
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string NormalizedSearchText { get; private set; } = string.Empty;
    public decimal CenterLatitude { get; private set; }
    public decimal CenterLongitude { get; private set; }
    public decimal GeofenceRadiusKm { get; private set; } = 5.00m;
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public string DataSource { get; private set; } = "Manual";
    public string VerificationStatus { get; private set; } = "NeedsReview";
    public string? VerificationNotes { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static LogisticsHub Create(
        Guid regionId,
        Guid? cityId,
        string hubKind,
        string nameAr,
        string nameEn,
        decimal centerLatitude,
        decimal centerLongitude,
        decimal geofenceRadiusKm,
        int sortOrder,
        DateTimeOffset nowUtc,
        string dataSource = "Manual",
        string verificationStatus = "NeedsReview",
        string? verificationNotes = null,
        string? timeZoneId = null)
    {
        var cleanAr = nameAr.Trim();
        var cleanEn = nameEn.Trim();

        return new LogisticsHub
        {
            HubId = Guid.CreateVersion7(),
            RegionId = regionId,
            CityId = cityId,
            TimeZoneId = NormalizeTimeZoneId(timeZoneId),
            HubKind = hubKind.Trim(),
            NameAr = cleanAr,
            NameEn = cleanEn,
            NormalizedSearchText = SearchTextNormalizer.Normalize(cleanAr, cleanEn),
            CenterLatitude = decimal.Round(centerLatitude, 6, MidpointRounding.AwayFromZero),
            CenterLongitude = decimal.Round(centerLongitude, 6, MidpointRounding.AwayFromZero),
            GeofenceRadiusKm = decimal.Round(geofenceRadiusKm, 2, MidpointRounding.AwayFromZero),
            SortOrder = sortOrder,
            IsActive = true,
            DataSource = dataSource.Trim(),
            VerificationStatus = verificationStatus.Trim(),
            VerificationNotes = string.IsNullOrWhiteSpace(verificationNotes) ? null : verificationNotes.Trim(),
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void Update(
        Guid regionId,
        Guid? cityId,
        string hubKind,
        string nameAr,
        string nameEn,
        decimal centerLatitude,
        decimal centerLongitude,
        decimal geofenceRadiusKm,
        int sortOrder,
        DateTimeOffset nowUtc,
        string? dataSource = null,
        string? verificationStatus = null,
        string? verificationNotes = null,
        string? timeZoneId = null)
    {
        var cleanAr = nameAr.Trim();
        var cleanEn = nameEn.Trim();

        RegionId = regionId;
        CityId = cityId;
        TimeZoneId = NormalizeTimeZoneId(timeZoneId);
        HubKind = hubKind.Trim();
        NameAr = cleanAr;
        NameEn = cleanEn;
        NormalizedSearchText = SearchTextNormalizer.Normalize(cleanAr, cleanEn);
        CenterLatitude = decimal.Round(centerLatitude, 6, MidpointRounding.AwayFromZero);
        CenterLongitude = decimal.Round(centerLongitude, 6, MidpointRounding.AwayFromZero);
        GeofenceRadiusKm = decimal.Round(geofenceRadiusKm, 2, MidpointRounding.AwayFromZero);
        if (!string.IsNullOrWhiteSpace(dataSource))
        {
            DataSource = dataSource.Trim();
        }
        if (!string.IsNullOrWhiteSpace(verificationStatus))
        {
            VerificationStatus = verificationStatus.Trim();
        }
        VerificationNotes = string.IsNullOrWhiteSpace(verificationNotes) ? null : verificationNotes.Trim();
        SortOrder = sortOrder;
        UpdatedAtUtc = nowUtc;
    }

    private static string? NormalizeTimeZoneId(string? timeZoneId)
        => string.IsNullOrWhiteSpace(timeZoneId) ? null : timeZoneId.Trim();

    public void SetVerification(string verificationStatus, string? verificationNotes, DateTimeOffset nowUtc)
    {
        VerificationStatus = verificationStatus.Trim();
        VerificationNotes = string.IsNullOrWhiteSpace(verificationNotes) ? null : verificationNotes.Trim();
        UpdatedAtUtc = nowUtc;
    }

    public void SetActive(bool isActive, DateTimeOffset nowUtc)
    {
        IsActive = isActive;
        UpdatedAtUtc = nowUtc;
    }

    public void SetSortOrder(int sortOrder, DateTimeOffset nowUtc)
    {
        SortOrder = sortOrder;
        UpdatedAtUtc = nowUtc;
    }
}
