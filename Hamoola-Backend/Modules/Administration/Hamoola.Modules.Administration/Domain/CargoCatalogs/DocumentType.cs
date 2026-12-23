namespace Hamoola.Modules.Administration.Domain.CargoCatalogs;

/// <summary>Operational and customs attachment document type attached to freight loads.</summary>
public sealed class DocumentType
{
    private DocumentType() { }

    public Guid DocumentTypeId { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public bool RequiresCustomDescription { get; private set; }
    public bool VisibleToIndividualShipper { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static DocumentType Create(
        string code,
        string nameAr,
        string nameEn,
        bool visibleToIndividualShipper,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        return new DocumentType
        {
            DocumentTypeId = Guid.CreateVersion7(),
            Code = code.Trim().ToUpperInvariant(),
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            RequiresCustomDescription = false,
            VisibleToIndividualShipper = visibleToIndividualShipper,
            SortOrder = sortOrder,
            IsActive = true,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void Update(
        string nameAr,
        string nameEn,
        bool visibleToIndividualShipper,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        VisibleToIndividualShipper = RequiresCustomDescription || visibleToIndividualShipper;
        SortOrder = sortOrder;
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
