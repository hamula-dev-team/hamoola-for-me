namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>Platform country reference entry with regional hierarchy labels and boundary/verification metadata.</summary>
public sealed class Country
{
    private Country() { }

    public Guid CountryId { get; private set; }
    public string IsoAlpha2 { get; private set; } = string.Empty;
    public string IsoAlpha3 { get; private set; } = string.Empty;
    public string DialCode { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string PrimaryRegionLabelAr { get; private set; } = string.Empty;
    public string PrimaryRegionLabelEn { get; private set; } = string.Empty;
    public string? SecondaryRegionLabelAr { get; private set; }
    public string? SecondaryRegionLabelEn { get; private set; }
    public string BoundaryQuality { get; private set; } = "None";
    public Guid? BoundaryImportBatchId { get; private set; }
    public DateTimeOffset? BoundaryUpdatedAtUtc { get; private set; }
    public string DataSource { get; private set; } = "Manual";
    public string VerificationStatus { get; private set; } = "NeedsReview";
    public string? VerificationNotes { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static Country Create(
        string isoAlpha2,
        string isoAlpha3,
        string dialCode,
        string nameAr,
        string nameEn,
        int sortOrder,
        DateTimeOffset nowUtc,
        string primaryRegionLabelAr = "المنطقة الإدارية",
        string primaryRegionLabelEn = "Administrative Region",
        string? secondaryRegionLabelAr = null,
        string? secondaryRegionLabelEn = null,
        string dataSource = "Manual",
        string verificationStatus = "NeedsReview",
        string? verificationNotes = null)
    {
        return new Country
        {
            CountryId = Guid.CreateVersion7(),
            IsoAlpha2 = isoAlpha2.Trim().ToUpperInvariant(),
            IsoAlpha3 = isoAlpha3.Trim().ToUpperInvariant(),
            DialCode = dialCode.Trim(),
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            PrimaryRegionLabelAr = primaryRegionLabelAr.Trim(),
            PrimaryRegionLabelEn = primaryRegionLabelEn.Trim(),
            SecondaryRegionLabelAr = string.IsNullOrWhiteSpace(secondaryRegionLabelAr) ? null : secondaryRegionLabelAr.Trim(),
            SecondaryRegionLabelEn = string.IsNullOrWhiteSpace(secondaryRegionLabelEn) ? null : secondaryRegionLabelEn.Trim(),
            BoundaryQuality = "None",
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
        string isoAlpha2,
        string isoAlpha3,
        string dialCode,
        string nameAr,
        string nameEn,
        int sortOrder,
        DateTimeOffset nowUtc,
        string? primaryRegionLabelAr = null,
        string? primaryRegionLabelEn = null,
        string? secondaryRegionLabelAr = null,
        string? secondaryRegionLabelEn = null,
        string? dataSource = null,
        string? verificationStatus = null,
        string? verificationNotes = null)
    {
        IsoAlpha2 = isoAlpha2.Trim().ToUpperInvariant();
        IsoAlpha3 = isoAlpha3.Trim().ToUpperInvariant();
        DialCode = dialCode.Trim();
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        if (!string.IsNullOrWhiteSpace(primaryRegionLabelAr))
        {
            PrimaryRegionLabelAr = primaryRegionLabelAr.Trim();
        }
        if (!string.IsNullOrWhiteSpace(primaryRegionLabelEn))
        {
            PrimaryRegionLabelEn = primaryRegionLabelEn.Trim();
        }
        SecondaryRegionLabelAr = string.IsNullOrWhiteSpace(secondaryRegionLabelAr) ? null : secondaryRegionLabelAr.Trim();
        SecondaryRegionLabelEn = string.IsNullOrWhiteSpace(secondaryRegionLabelEn) ? null : secondaryRegionLabelEn.Trim();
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

    public void SetBoundaryMetadata(string boundaryQuality, Guid? batchId, DateTimeOffset nowUtc)
    {
        BoundaryQuality = boundaryQuality;
        BoundaryImportBatchId = batchId;
        BoundaryUpdatedAtUtc = nowUtc;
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
