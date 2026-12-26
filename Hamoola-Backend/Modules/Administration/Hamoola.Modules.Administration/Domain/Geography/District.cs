using Hamoola.Modules.Administration.Domain.Common;

namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>Local subdivision (Neighborhood or Uzlah/Sector) under a city with optional GIS coordinates.</summary>
public sealed class District
{
    private District() { }

    public Guid DistrictId { get; private set; }
    public Guid CityId { get; private set; }
    public string LocalUnitKind { get; private set; } = "Neighborhood";
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string NormalizedSearchText { get; private set; } = string.Empty;
    public decimal? CenterLatitude { get; private set; }
    public decimal? CenterLongitude { get; private set; }
    public decimal? GeofenceRadiusKm { get; private set; }
    public bool IsOtherOption { get; private set; }
    public string DataSource { get; private set; } = "Manual";
    public string VerificationStatus { get; private set; } = "NeedsReview";
    public string? VerificationNotes { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    /// <summary>Creates a district catalog entry under an existing city.</summary>
    public static District Create(
        Guid cityId,
        string nameAr,
        string nameEn,
        decimal? centerLatitude,
        decimal? centerLongitude,
        decimal? geofenceRadiusKm,
        int sortOrder,
        DateTimeOffset nowUtc,
        string localUnitKind = "Neighborhood",
        string dataSource = "Manual",
        string verificationStatus = "NeedsReview",
        string? verificationNotes = null)
    {
        var cleanAr = nameAr.Trim();
        var cleanEn = nameEn.Trim();

        return new District
        {
            DistrictId = Guid.CreateVersion7(),
            CityId = cityId,
            LocalUnitKind = localUnitKind.Trim(),
            NameAr = cleanAr,
            NameEn = cleanEn,
            NormalizedSearchText = SearchTextNormalizer.Normalize(cleanAr, cleanEn),
            CenterLatitude = centerLatitude.HasValue ? decimal.Round(centerLatitude.Value, 6, MidpointRounding.AwayFromZero) : null,
            CenterLongitude = centerLongitude.HasValue ? decimal.Round(centerLongitude.Value, 6, MidpointRounding.AwayFromZero) : null,
            GeofenceRadiusKm = geofenceRadiusKm.HasValue ? decimal.Round(geofenceRadiusKm.Value, 2, MidpointRounding.AwayFromZero) : null,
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
        Guid cityId,
        string nameAr,
        string nameEn,
        decimal? centerLatitude,
        decimal? centerLongitude,
        decimal? geofenceRadiusKm,
        int sortOrder,
        DateTimeOffset nowUtc,
        string? localUnitKind = null,
        string? dataSource = null,
        string? verificationStatus = null,
        string? verificationNotes = null)
    {
        var cleanAr = nameAr.Trim();
        var cleanEn = nameEn.Trim();

        CityId = cityId;
        if (!string.IsNullOrWhiteSpace(localUnitKind))
        {
            LocalUnitKind = localUnitKind.Trim();
        }
        NameAr = cleanAr;
        NameEn = cleanEn;
        NormalizedSearchText = SearchTextNormalizer.Normalize(cleanAr, cleanEn);
        CenterLatitude = centerLatitude.HasValue ? decimal.Round(centerLatitude.Value, 6, MidpointRounding.AwayFromZero) : null;
        CenterLongitude = centerLongitude.HasValue ? decimal.Round(centerLongitude.Value, 6, MidpointRounding.AwayFromZero) : null;
        GeofenceRadiusKm = geofenceRadiusKm.HasValue ? decimal.Round(geofenceRadiusKm.Value, 2, MidpointRounding.AwayFromZero) : null;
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
