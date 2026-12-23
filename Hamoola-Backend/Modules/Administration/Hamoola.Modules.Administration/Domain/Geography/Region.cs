using Hamoola.Modules.Administration.Domain.Common;

namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>Administrative Level-1 or Level-2 unit belonging to a Country under the Hybrid 2-Level Hierarchy.</summary>
public sealed class Region
{
    private Region() { }

    public Guid RegionId { get; private set; }
    public Guid CountryId { get; private set; }
    public Guid? ParentRegionId { get; private set; }
    public short AdminLevel { get; private set; } = 1;
    public short? ParentAdminLevel { get; private set; }
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string NormalizedSearchText { get; private set; } = string.Empty;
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

    public static Region Create(
        Guid countryId,
        string nameAr,
        string nameEn,
        int sortOrder,
        DateTimeOffset nowUtc,
        Guid? parentRegionId = null,
        string dataSource = "Manual",
        string verificationStatus = "NeedsReview",
        string? verificationNotes = null)
    {
        var cleanAr = nameAr.Trim();
        var cleanEn = nameEn.Trim();
        var isLevel2 = parentRegionId.HasValue;

        return new Region
        {
            RegionId = Guid.CreateVersion7(),
            CountryId = countryId,
            ParentRegionId = parentRegionId,
            AdminLevel = isLevel2 ? (short)2 : (short)1,
            ParentAdminLevel = isLevel2 ? (short)1 : null,
            NameAr = cleanAr,
            NameEn = cleanEn,
            NormalizedSearchText = SearchTextNormalizer.Normalize(cleanAr, cleanEn),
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
        Guid countryId,
        string nameAr,
        string nameEn,
        int sortOrder,
        DateTimeOffset nowUtc,
        Guid? parentRegionId = null,
        string? dataSource = null,
        string? verificationStatus = null,
        string? verificationNotes = null)
    {
        var cleanAr = nameAr.Trim();
        var cleanEn = nameEn.Trim();
        var isLevel2 = parentRegionId.HasValue;

        CountryId = countryId;
        ParentRegionId = parentRegionId;
        AdminLevel = isLevel2 ? (short)2 : (short)1;
        ParentAdminLevel = isLevel2 ? (short)1 : null;
        NameAr = cleanAr;
        NameEn = cleanEn;
        NormalizedSearchText = SearchTextNormalizer.Normalize(cleanAr, cleanEn);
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
