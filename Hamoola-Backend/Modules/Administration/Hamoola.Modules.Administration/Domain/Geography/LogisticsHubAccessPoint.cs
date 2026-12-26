using Hamoola.Modules.Administration.Domain.Common;

namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>
/// Specific physical gate, dock, or customs entry point (1:N) belonging to a shared public Logistics Hub.
/// Starts as <c>NeedsReview</c> and allows at most one active primary point per hub.
/// </summary>
public sealed class LogisticsHubAccessPoint
{
    private LogisticsHubAccessPoint() { }

    public Guid AccessPointId { get; private set; }
    public Guid HubId { get; private set; }
    public string AccessPointKind { get; private set; } = "MainGate";
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string NormalizedSearchText { get; private set; } = string.Empty;
    public decimal Latitude { get; private set; }
    public decimal Longitude { get; private set; }
    public bool IsPrimary { get; private set; }
    public string? TruckAccessNotes { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public string VerificationStatus { get; private set; } = "NeedsReview";
    public string? VerificationNotes { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static LogisticsHubAccessPoint Create(
        Guid hubId,
        string accessPointKind,
        string nameAr,
        string nameEn,
        decimal latitude,
        decimal longitude,
        bool isPrimary,
        string? truckAccessNotes,
        int sortOrder,
        DateTimeOffset nowUtc,
        string verificationStatus = "NeedsReview",
        string? verificationNotes = null)
    {
        var cleanAr = nameAr.Trim();
        var cleanEn = nameEn.Trim();

        return new LogisticsHubAccessPoint
        {
            AccessPointId = Guid.CreateVersion7(),
            HubId = hubId,
            AccessPointKind = accessPointKind.Trim(),
            NameAr = cleanAr,
            NameEn = cleanEn,
            NormalizedSearchText = SearchTextNormalizer.Normalize(cleanAr, cleanEn),
            Latitude = decimal.Round(latitude, 6, MidpointRounding.AwayFromZero),
            Longitude = decimal.Round(longitude, 6, MidpointRounding.AwayFromZero),
            IsPrimary = isPrimary,
            TruckAccessNotes = NormalizeOptional(truckAccessNotes),
            SortOrder = sortOrder,
            IsActive = true,
            VerificationStatus = string.IsNullOrWhiteSpace(verificationStatus)
                ? "NeedsReview"
                : verificationStatus.Trim(),
            VerificationNotes = NormalizeOptional(verificationNotes),
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void Update(
        string accessPointKind,
        string nameAr,
        string nameEn,
        decimal latitude,
        decimal longitude,
        bool isPrimary,
        string? truckAccessNotes,
        int sortOrder,
        DateTimeOffset nowUtc,
        string? verificationStatus = null,
        string? verificationNotes = null)
    {
        var cleanAr = nameAr.Trim();
        var cleanEn = nameEn.Trim();

        AccessPointKind = accessPointKind.Trim();
        NameAr = cleanAr;
        NameEn = cleanEn;
        NormalizedSearchText = SearchTextNormalizer.Normalize(cleanAr, cleanEn);
        Latitude = decimal.Round(latitude, 6, MidpointRounding.AwayFromZero);
        Longitude = decimal.Round(longitude, 6, MidpointRounding.AwayFromZero);
        IsPrimary = isPrimary;
        TruckAccessNotes = NormalizeOptional(truckAccessNotes);
        SortOrder = sortOrder;
        if (!string.IsNullOrWhiteSpace(verificationStatus))
        {
            VerificationStatus = verificationStatus.Trim();
        }
        VerificationNotes = NormalizeOptional(verificationNotes);
        UpdatedAtUtc = nowUtc;
    }

    public void SetPrimary(bool isPrimary, DateTimeOffset nowUtc)
    {
        IsPrimary = isPrimary;
        UpdatedAtUtc = nowUtc;
    }

    public void SetActive(bool isActive, DateTimeOffset nowUtc)
    {
        IsActive = isActive;
        if (!isActive)
        {
            IsPrimary = false;
        }
        UpdatedAtUtc = nowUtc;
    }

    public void SetVerification(string verificationStatus, string? verificationNotes, DateTimeOffset nowUtc)
    {
        VerificationStatus = verificationStatus.Trim();
        VerificationNotes = NormalizeOptional(verificationNotes);
        UpdatedAtUtc = nowUtc;
    }

    private static string? NormalizeOptional(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
