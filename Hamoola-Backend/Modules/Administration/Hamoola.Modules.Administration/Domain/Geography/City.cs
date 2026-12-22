using Hamoola.Modules.Administration.Domain.Common;

namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>Populated settlement (City or Town/Village) belonging to an administrative region with mandatory GIS coordinates.</summary>
public sealed class City
{
    private City() { }

    public Guid CityId { get; private set; }
    public Guid RegionId { get; private set; }
    public string SettlementKind { get; private set; } = "City";
    public string? TimeZoneId { get; private set; }
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string NormalizedSearchText { get; private set; } = string.Empty;
    public decimal CenterLatitude { get; private set; }
    public decimal CenterLongitude { get; private set; }
    public decimal GeofenceRadiusKm { get; private set; }
    public bool IsOtherOption { get; private set; }
    public string DataSource { get; private set; } = "Manual";
    public string VerificationStatus { get; private set; } = "NeedsReview";
    public string? VerificationNotes { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    /// <summary>Creates a standard platform city/settlement entry using sequential UUIDv7 and normalized search text.</summary>
    public static City Create(
        Guid regionId,
        string nameAr,
        string nameEn,
        decimal centerLatitude,
        decimal centerLongitude,
        decimal geofenceRadiusKm,
        int sortOrder,
        DateTimeOffset nowUtc,
        string settlementKind = "City",
        string dataSource = "Manual",
        string verificationStatus = "NeedsReview",
        string? verificationNotes = null,
        string? timeZoneId = null)
    {
        var cleanAr = nameAr.Trim();
        var cleanEn = nameEn.Trim();

        return new City
        {
            CityId = Guid.CreateVersion7(),
            RegionId = regionId,
            SettlementKind = settlementKind.Trim(),
            TimeZoneId = NormalizeTimeZoneId(timeZoneId),
            NameAr = cleanAr,
            NameEn = cleanEn,
            NormalizedSearchText = SearchTextNormalizer.Normalize(cleanAr, cleanEn),
            CenterLatitude = decimal.Round(centerLatitude, 6, MidpointRounding.AwayFromZero),
            CenterLongitude = decimal.Round(centerLongitude, 6, MidpointRounding.AwayFromZero),
            GeofenceRadiusKm = decimal.Round(geofenceRadiusKm, 2, MidpointRounding.AwayFromZero),
            IsOtherOption = false,
            DataSource = dataSource.Trim(),
            VerificationStatus = verificationStatus.Trim(),
            VerificationNotes = string.IsNullOrWhiteSpace(verificationNotes) ? null : verificationNotes.Trim(),
            SortOrder = sortOrder,
            IsActive = true,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void Update(
        Guid regionId,
        string nameAr,
        string nameEn,
        decimal centerLatitude,
        decimal centerLongitude,
        decimal geofenceRadiusKm,
        int sortOrder,
        DateTimeOffset nowUtc,
        string? settlementKind = null,
        string? dataSource = null,
        string? verificationStatus = null,
        string? verificationNotes = null,
        string? timeZoneId = null)
    {
        var cleanAr = nameAr.Trim();
        var cleanEn = nameEn.Trim();

        RegionId = regionId;
        if (!string.IsNullOrWhiteSpace(settlementKind))
        {
            SettlementKind = settlementKind.Trim();
        TimeZoneId = NormalizeTimeZoneId(timeZoneId);
        }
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
